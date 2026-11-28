from django.utils.html import format_html
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from . import models

admin.site.register(models.User, UserAdmin)
admin.site.register([models.AppSettings, models.Workstream, models.ProfileShare, models.ActivityLink])


class PortfolioShareInline(admin.TabularInline):
    model = models.PortfolioShare
    fk_name = "portfolio"
    fields = ["user", "can_edit"]
    extra = 0


@admin.register(models.Portfolio)
class PortfolioAdmin(admin.ModelAdmin):
    list_display = ["name", "owner", "sort_order"]
    inlines = [PortfolioShareInline]


@admin.register(models.Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "portfolio", "sort_order", "archived"]
    list_filter = ["portfolio", "archived"]


@admin.register(models.Activity)
class ActivityAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "product", "workstream", "status", "start", "end", "baseline_end", "on_roadmap"]
    list_filter = ["product", "status", "type", "on_roadmap"]
    search_fields = ["code", "name", "owner"]


@admin.register(models.ActivityHistory)
class ActivityHistoryAdmin(admin.ModelAdmin):
    list_display = ["activity", "changed_by", "changed_at"]
    readonly_fields = ["activity", "changed_by", "changed_at", "changes"]


@admin.register(models.Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ["name", "owner", "is_default", "shared_with_everyone"]


@admin.register(models.Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ["sent_at", "kind", "user", "page", "message"]
    exclude = ["screenshot"]
    readonly_fields = ["picture"]

    @admin.display(description="Screenshot")
    def picture(self, f):
        # Only pictures are accepted when feedback is sent, so this is always an image.
        return format_html('<img src="{}" style="max-width:900px;border:1px solid #ccc">', f.screenshot) if f.screenshot else "None"
