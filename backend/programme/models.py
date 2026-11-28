"""Baseline's tables. See the database plan for what each one is for.

Anything the spreadsheet calculates (variance, flags, roll-ups, quarters,
weeks, colours) is not stored here: it lives in rules.py.
"""

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator
from django.db import models

from . import rules


class User(AbstractUser):
    """A person who can sign in. Admins are users with is_staff ticked.
    On Azure, sign-in comes from Entra ID and fills this table."""


class AppSettings(models.Model):
    """The Settings tab. Only ever one row: use AppSettings.get()."""

    default_gantt_from = models.DateField()
    default_gantt_to = models.DateField()
    data_date = models.DateField(null=True, blank=True, help_text="Blank means today.")
    fy_start_month = models.PositiveSmallIntegerField(default=1)
    colours = models.JSONField(default=dict, blank=True)
    item_word = models.CharField(max_length=10, choices=[("Product", "Product"), ("Project", "Project")],
                                 default="Product", help_text="What the app calls the things in a portfolio.")

    class Meta:
        verbose_name_plural = "app settings"

    @classmethod
    def get(cls):
        obj = cls.objects.first()
        if obj is None:
            from datetime import date
            obj = cls.objects.create(default_gantt_from=date(2026, 10, 5),
                                     default_gantt_to=date(2028, 3, 31))
        return obj

    @property
    def timeline_start(self):
        return rules.monday_of(self.default_gantt_from)

    def today(self):
        from django.utils import timezone
        return self.data_date or timezone.localdate()

    def all_colours(self):
        return {**rules.DEFAULT_COLOURS, **(self.colours or {})}


class Portfolio(models.Model):
    """A group of products. Sharing a portfolio shares every product in it."""

    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                              related_name="portfolios")
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return self.name


class PortfolioShare(models.Model):
    """Someone a portfolio is shared with: they can view it, or view and edit it."""

    portfolio = models.ForeignKey(Portfolio, on_delete=models.CASCADE, related_name="shares")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="shared_portfolios")
    can_edit = models.BooleanField(default=False)
    shared_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
                                  related_name="+")
    shared_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["portfolio", "user"], name="one_portfolio_share_per_person")]


class Product(models.Model):
    portfolio = models.ForeignKey(Portfolio, on_delete=models.PROTECT, null=True, blank=True,
                                  related_name="products", help_text="Blank means everyone can see it.")
    code = models.CharField(max_length=10, unique=True, help_text="Such as P1")
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    gantt_from = models.DateField(null=True, blank=True)
    gantt_to = models.DateField(null=True, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    archived = models.BooleanField(default=False)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return f"{self.code} {self.name}"

    def next_activity_code(self):
        n = self.activities.count() + 1
        while self.activities.filter(code=f"{self.code}-{n:02d}").exists():
            n += 1
        return f"{self.code}-{n:02d}"


class Workstream(models.Model):
    name = models.CharField(max_length=200, unique=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]

    def __str__(self):
        return self.name


class Activity(models.Model):
    TYPE_CHOICES = [(t, t) for t in rules.TYPES]
    STATUS_CHOICES = [(s, s) for s in rules.STATUSES]
    TRACKED = ["code", "workstream_id", "name", "owner", "type", "status", "start",
               "end", "baseline_end", "percent_complete", "on_roadmap", "comments", "sort_order"]

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="activities")
    workstream = models.ForeignKey(Workstream, on_delete=models.PROTECT, null=True, blank=True,
                                   related_name="activities")
    code = models.CharField(max_length=20)
    name = models.CharField(max_length=300)
    owner = models.CharField(max_length=200, blank=True)
    type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=rules.ACTIVITY)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, blank=True)
    start = models.DateField(null=True, blank=True)
    end = models.DateField(null=True, blank=True)
    baseline_end = models.DateField(null=True, blank=True)
    percent_complete = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MaxValueValidator(100)],
        help_text="How far through it is, 0 to 100. Typed in; not in the spreadsheet.")
    on_roadmap = models.BooleanField(default=False)
    comments = models.TextField(blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    version = models.PositiveIntegerField(default=1, help_text="Goes up on every save.")

    class Meta:
        ordering = ["product__sort_order", "product_id", "sort_order", "id"]
        verbose_name_plural = "activities"
        constraints = [models.UniqueConstraint(fields=["product", "code"], name="unique_code_per_product")]
        indexes = [
            models.Index(fields=["product", "sort_order"]),
            models.Index(fields=["workstream"]),
            models.Index(fields=["status"]),
            models.Index(fields=["start", "end"]),
        ]

    def __str__(self):
        return f"{self.code} {self.name}"

    def snapshot(self):
        return {f: getattr(self, f) for f in self.TRACKED}

    # Calculated values, copied from the spreadsheet formulas.
    def variance_days(self):
        return rules.variance_days(self.end, self.baseline_end)

    def flag(self, data_date):
        return rules.flag(self.name, self.status, self.start, self.end, self.variance_days(), data_date)


class ActivityLink(models.Model):
    """One activity waits on another, as in P6 and MS Project.

    Finish to start (FS) is the usual one: the successor starts after the
    predecessor finishes. Lag is in working days and can be negative (a lead).
    Links can cross products, so a portfolio can show what holds up what.
    """

    FS, SS, FF, SF = "FS", "SS", "FF", "SF"
    TYPE_CHOICES = [(FS, "Finish to start"), (SS, "Start to start"),
                    (FF, "Finish to finish"), (SF, "Start to finish")]

    predecessor = models.ForeignKey(Activity, on_delete=models.CASCADE, related_name="successor_links")
    successor = models.ForeignKey(Activity, on_delete=models.CASCADE, related_name="predecessor_links")
    type = models.CharField(max_length=2, choices=TYPE_CHOICES, default=FS)
    lag_days = models.IntegerField(default=0, help_text="Working days; negative is a lead.")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["predecessor", "successor"], name="one_link_per_pair"),
            models.CheckConstraint(condition=~models.Q(predecessor=models.F("successor")), name="no_self_link"),
        ]

    def __str__(self):
        return f"{self.predecessor.code} {self.type} {self.successor.code}"

    def label(self):
        """How the link reads in history, such as "P1-02 FS +2"."""
        lag = f" {self.lag_days:+d}" if self.lag_days else ""
        return f"{self.predecessor.code} {self.type}{lag}"


class ActivityHistory(models.Model):
    activity = models.ForeignKey(Activity, on_delete=models.CASCADE, related_name="history")
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    changed_at = models.DateTimeField(auto_now_add=True)
    changes = models.JSONField(help_text='{"field": [old, new]}')

    class Meta:
        ordering = ["-changed_at", "-id"]
        verbose_name_plural = "activity history"


class Profile(models.Model):
    """A saved setup of how Baseline looks and what it shows."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profiles")
    name = models.CharField(max_length=100)
    is_default = models.BooleanField(default=False)
    colours = models.JSONField(default=dict, blank=True)
    moving_glass = models.BooleanField(default=True)
    custom_themes = models.JSONField(default=list, blank=True,
                                     help_text="Up to 4 saved colour sets: [{name, colours}] or null for an empty slot")
    filters = models.JSONField(default=dict, blank=True,
                               help_text="include, product, workstream, status, type, flag, from, to")
    gantt_from = models.DateField(null=True, blank=True)
    gantt_to = models.DateField(null=True, blank=True)
    shared_with_everyone = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        indexes = [models.Index(fields=["owner"])]

    def __str__(self):
        return f"{self.name} ({self.owner})"


class ProfileShare(models.Model):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="shares")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="shared_profiles")
    can_edit = models.BooleanField(default=False)
    shared_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True,
                                  related_name="+")
    shared_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["profile", "user"], name="one_share_per_person")]


class Feedback(models.Model):
    KINDS = [("idea", "Idea"), ("problem", "Problem"), ("question", "Question")]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    kind = models.CharField(max_length=10, choices=KINDS)
    message = models.TextField()
    page = models.CharField(max_length=200, blank=True)
    screenshot = models.TextField(blank=True, help_text="A picture of the page as a data URL (JPEG), if the sender included one")
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-sent_at"]
        verbose_name_plural = "feedback"
