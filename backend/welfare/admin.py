from django.contrib import admin
from .models import Scheme, SubScheme, WorkerSchemeRecord


admin.site.register(Scheme)
admin.site.register(SubScheme)


@admin.register(WorkerSchemeRecord)
class WorkerSchemeRecordAdmin(admin.ModelAdmin):
    # Worker records contain direct identifiers and financial/banking fields.
    # Keep their full admin view limited to superusers; the staff-facing API
    # exposes only its explicitly approved, non-sensitive serializer fields.
    list_display = (
        "id",
        "scheme_code",
        "subscheme_code",
        "distcode",
        "reg_year",
        "benefit_status",
        "applied_date",
        "approved_date",
    )
    list_filter = ("scheme_code", "distcode", "reg_year", "benefit_status")
    search_fields = ("scheme_code", "subscheme_code", "distcode", "reg_year")
    ordering = ("-applied_date", "id")

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser
