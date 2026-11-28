from rest_framework import serializers

from . import access
from .models import (Activity, ActivityHistory, ActivityLink, AppSettings, Feedback, Portfolio, PortfolioShare,
                     Product, Profile, ProfileShare, User, Workstream)


class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "name", "email", "is_staff"]

    def get_name(self, u):
        return u.get_full_name() or u.username


class AppSettingsSerializer(serializers.ModelSerializer):
    timeline_start = serializers.DateField(read_only=True)
    today = serializers.SerializerMethodField()
    colours = serializers.SerializerMethodField()

    class Meta:
        model = AppSettings
        fields = ["default_gantt_from", "default_gantt_to", "data_date", "fy_start_month",
                  "timeline_start", "today", "colours", "item_word"]

    def get_today(self, obj):
        return obj.today()

    def get_colours(self, s):
        return s.all_colours()


class PortfolioShareSerializer(serializers.ModelSerializer):
    user = serializers.PrimaryKeyRelatedField(queryset=User.objects.all())

    class Meta:
        model = PortfolioShare
        fields = ["id", "user", "can_edit", "shared_at"]


class PortfolioSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    shares = PortfolioShareSerializer(many=True, read_only=True)
    my_access = serializers.SerializerMethodField()

    class Meta:
        model = Portfolio
        fields = ["id", "name", "description", "owner", "sort_order", "shares", "my_access"]

    def get_my_access(self, p):
        return access.access(self.context["request"].user, p)


class ProductSerializer(serializers.ModelSerializer):
    portfolio_name = serializers.CharField(source="portfolio.name", read_only=True, default="")
    my_access = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ["id", "portfolio", "portfolio_name", "code", "name", "description", "gantt_from", "gantt_to",
                  "sort_order", "archived", "my_access"]

    def get_my_access(self, p):
        return access.access(self.context["request"].user, p.portfolio)


class WorkstreamSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workstream
        fields = ["id", "name", "sort_order"]


class LinkSerializer(serializers.ModelSerializer):
    predecessor_code = serializers.CharField(source="predecessor.code", read_only=True)
    successor_code = serializers.CharField(source="successor.code", read_only=True)

    class Meta:
        model = ActivityLink
        fields = ["id", "predecessor", "predecessor_code", "successor", "successor_code", "type", "lag_days"]
        validators = []  # duplicates and loops are checked in save_link, with plain-English messages


class ActivitySerializer(serializers.ModelSerializer):
    variance_days = serializers.SerializerMethodField()
    predecessors = serializers.SerializerMethodField()
    flag = serializers.SerializerMethodField()
    workstream_name = serializers.CharField(source="workstream.name", read_only=True, default="")

    class Meta:
        model = Activity
        fields = ["id", "product", "workstream", "workstream_name", "code", "name", "owner", "type",
                  "status", "start", "end", "baseline_end", "percent_complete", "on_roadmap", "comments", "sort_order",
                  "version", "variance_days", "flag", "predecessors"]
        read_only_fields = ["version"]
        extra_kwargs = {"code": {"required": False}}
        validators = []  # the code clash check happens in save_activity

    def get_predecessors(self, a):
        """What this activity waits on, such as [{"id": 3, "code": "P1-02", "type": "FS", "lag_days": 0}]."""
        return [{"link": l.pk, "id": l.predecessor_id, "code": l.predecessor.code, "type": l.type, "lag_days": l.lag_days}
                for l in a.predecessor_links.all()]

    def get_variance_days(self, a):
        return a.variance_days()

    def get_flag(self, a):
        return a.flag(self.context["today"])


class ActivityHistorySerializer(serializers.ModelSerializer):
    changed_by = UserSerializer(read_only=True)

    class Meta:
        model = ActivityHistory
        fields = ["id", "changed_by", "changed_at", "changes"]


class ProfileShareSerializer(serializers.ModelSerializer):
    user = serializers.PrimaryKeyRelatedField(queryset=User.objects.all())

    class Meta:
        model = ProfileShare
        fields = ["id", "user", "can_edit", "shared_at"]


class ProfileSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    shares = ProfileShareSerializer(many=True, read_only=True)
    my_access = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = ["id", "owner", "name", "is_default", "colours", "moving_glass", "custom_themes", "filters",
                  "gantt_from", "gantt_to", "shared_with_everyone", "shares", "my_access", "updated_at"]

    def get_my_access(self, p):
        user = self.context["request"].user
        if p.owner_id == user.pk:
            return "owner"
        if any(s.user_id == user.pk and s.can_edit for s in p.shares.all()):
            return "edit"
        return "use"

    def validate_shared_with_everyone(self, value):
        if value and not self.context["request"].user.is_staff:
            raise serializers.ValidationError("Only admins can share a profile with everyone.")
        return value

    def validate_custom_themes(self, value):
        if not isinstance(value, list) or len(value) > 4:
            raise serializers.ValidationError("Up to 4 custom themes.")
        return value


class FeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feedback
        fields = ["id", "kind", "message", "page", "screenshot", "sent_at"]

    def validate_screenshot(self, value):
        if value and (not value.startswith("data:image/") or len(value) > 3_000_000):
            raise serializers.ValidationError("The screenshot must be a picture under about 2 MB.")
        return value

