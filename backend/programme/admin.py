from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from . import models

admin.site.register(models.User, UserAdmin)
admin.site.register([models.AppSettings, models.Workstream, models.Feedback, models.ProfileShare, models.ActivityLink])


@admin.register(models.Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "sort_order", "archived"]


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
