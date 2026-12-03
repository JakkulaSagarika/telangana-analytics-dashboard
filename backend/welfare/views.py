from django.db.models import Count, Sum, Avg, Q
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.dateparse import parse_date
from rest_framework import generics
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.filters import BaseFilterBackend
from rest_framework.pagination import PageNumberPagination
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAdminUser

from .models import Scheme, SubScheme, WorkerSchemeRecord
from .serializers import (
    SchemeSerializer,
    SubSchemeSerializer,
    WorkerSchemeRecordSerializer,
)
from .privacy import (
    MIN_PUBLIC_GROUP_SIZE,
    public_count,
    public_groups,
    public_partition_count,
)


class WelfarePagination(PageNumberPagination):
    page_size = 50


class WorkerRecordFilterBackend(BaseFilterBackend):
    """Apply worker-list filters without changing global DRF settings."""

    def filter_queryset(self, request, queryset, view):
        filters = {}
        for field_name in view.filterset_fields:
            value = request.query_params.get(field_name)
            if value is None or value == "":
                continue
            try:
                filters[field_name] = queryset.model._meta.get_field(field_name).to_python(value)
            except DjangoValidationError as error:
                raise DRFValidationError({field_name: error.messages}) from error
        return queryset.filter(**filters)


class SchemeListView(generics.ListAPIView):
    queryset = Scheme.objects.all().order_by("scheme_code")
    serializer_class = SchemeSerializer
    permission_classes = [AllowAny]
    pagination_class = WelfarePagination


class SubSchemeListView(generics.ListAPIView):
    queryset = SubScheme.objects.all().order_by(
        "scheme_code", "subscheme_code"
    )
    serializer_class = SubSchemeSerializer
    permission_classes = [AllowAny]
    pagination_class = WelfarePagination


class WorkerSchemeRecordListView(generics.ListAPIView):
    queryset = WorkerSchemeRecord.objects.all().order_by("id")
    serializer_class = WorkerSchemeRecordSerializer
    permission_classes = [IsAdminUser]
    authentication_classes = [SessionAuthentication]
    pagination_class = WelfarePagination
    filter_backends = [WorkerRecordFilterBackend]

    filterset_fields = [
        "scheme_code",
        "subscheme_code",
        "distcode",
        "benefit_status",
        "reg_year",
    ]

    def get_queryset(self):
        queryset = super().get_queryset()
        search = self.request.query_params.get("search", "").strip()
        if not search:
            return queryset

        # Search only fields already approved for the worker-record API.
        # Identifiers such as worker_id, application_no, and beneficiary_uuid
        # are intentionally excluded from search and response rendering.
        if search.isdecimal() and len(search) <= 18:
            value = int(search)
            query = (
                Q(scheme_code=value)
                | Q(subscheme_code=value)
                | Q(distcode=value)
                | Q(reg_year=value)
                | Q(benefit_status=value)
            )
            if len(search) == 4:
                query |= Q(applied_date__year=value) | Q(approved_date__year=value)
            return queryset.filter(query)

        if len(search) == 7 and search[4] == "-" and search[:4].isdecimal() and search[5:].isdecimal():
            year, month = int(search[:4]), int(search[5:])
            if 1 <= month <= 12:
                return queryset.filter(
                    Q(applied_date__year=year, applied_date__month=month)
                    | Q(approved_date__year=year, approved_date__month=month)
                )

        parsed_date = parse_date(search)
        if parsed_date:
            return queryset.filter(Q(applied_date=parsed_date) | Q(approved_date=parsed_date))

        return queryset.none()

class PublicAggregateAPIView(APIView):
    """Explicitly public endpoint base for safe lookup and aggregate data."""

    permission_classes = [AllowAny]


class DashboardSummaryView(PublicAggregateAPIView):

    def get(self, request):
        total_applications = WorkerSchemeRecord.objects.count()

        total_schemes = Scheme.objects.count()

        total_subschemes = SubScheme.objects.count()

        approved_applications = WorkerSchemeRecord.objects.filter(
            approved_date__isnull=False
        ).count()

        pending_applications = WorkerSchemeRecord.objects.filter(
            approved_date__isnull=True
        ).count()

        approval_rate = (
            round((approved_applications / total_applications) * 100, 2)
            if total_applications > 0 else 0
        )

        status_counts_are_safe = min(approved_applications, pending_applications) >= MIN_PUBLIC_GROUP_SIZE
        data = {
            "total_applications": public_count(total_applications),
            "total_schemes": total_schemes,
            "total_subschemes": total_subschemes,
            # These two statuses partition all applications. Hide both and the
            # rate if either side is small to prevent subtraction disclosure.
            "approved_applications": approved_applications if status_counts_are_safe else None,
            "pending_applications": pending_applications if status_counts_are_safe else None,
            "approval_rate": approval_rate if status_counts_are_safe else None,
        }

        return Response(data)

class SchemeDistributionView(PublicAggregateAPIView):

    def get(self, request):
        scheme_distribution = (
            WorkerSchemeRecord.objects
            .values("scheme_code")
            .annotate(total_applications=Count("id"))
            .order_by("scheme_code")
        )

        data = {
            "scheme_distribution": public_groups(
                scheme_distribution, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class SubSchemeDistributionView(PublicAggregateAPIView):

    def get(self, request):
        subscheme_distribution = (
            WorkerSchemeRecord.objects
            .values("scheme_code", "subscheme_code")
            .annotate(total_applications=Count("id"))
            .order_by("scheme_code", "subscheme_code")
        )

        data = {
            "subscheme_distribution": public_groups(
                subscheme_distribution, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class DistrictDistributionView(PublicAggregateAPIView):

    def get(self, request):
        district_distribution = (
            WorkerSchemeRecord.objects
            .values("distcode")
            .annotate(total_applications=Count("id"))
            .order_by("distcode")
        )

        data = {
            "district_distribution": public_groups(
                district_distribution, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class DistrictRankingView(PublicAggregateAPIView):

    def get(self, request):
        district_ranking = (
            WorkerSchemeRecord.objects
            .values("distcode")
            .annotate(
                total_applications=Count("id")
            )
            .order_by("-total_applications")
        )

        data = {
            "district_ranking": public_groups(
                district_ranking, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class DistrictSchemeDistributionView(PublicAggregateAPIView):

    def get(self, request):
        district_scheme_distribution = (
            WorkerSchemeRecord.objects
            .values("distcode", "scheme_code")
            .annotate(
                total_applications=Count("id")
            )
            .order_by("distcode", "scheme_code")
        )

        data = {
            "district_scheme_distribution": public_groups(
                district_scheme_distribution, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class DistrictBenefitStatusView(PublicAggregateAPIView):

    def get(self, request):
        district_benefit_status = (
            WorkerSchemeRecord.objects
            .values("distcode", "benefit_status")
            .annotate(
                total_applications=Count("id")
            )
            .order_by("distcode", "benefit_status")
        )

        data = {
            "district_benefit_status": public_groups(
                district_benefit_status, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class DistrictAmountDistributionView(PublicAggregateAPIView):

    def get(self, request):
        district_amount_distribution = (
            WorkerSchemeRecord.objects
            .values("distcode")
            .annotate(
                records_with_amount=Count("amount"),
                total_recorded_amount=Sum("amount"),
                average_recorded_amount=Avg("amount"),
            )
            .order_by("-total_recorded_amount")
        )

        data = {
            "district_amount_distribution": public_groups(
                district_amount_distribution,
                WorkerSchemeRecord.objects.filter(amount__isnull=False).count(),
                "records_with_amount",
            )
        }

        return Response(data)

class DistrictInsightsView(PublicAggregateAPIView):

    def get(self, request):

        # District ranking
        district_ranking = list(
            WorkerSchemeRecord.objects
            .values("distcode")
            .annotate(
                total_applications=Count("id")
            )
            .order_by("-total_applications")
        )
        district_ranking = public_groups(
            district_ranking, WorkerSchemeRecord.objects.count()
        )

        # District recorded amounts
        district_amounts = list(
            WorkerSchemeRecord.objects
            .values("distcode")
            .annotate(
                records_with_amount=Count("amount"),
                total_recorded_amount=Sum("amount"),
            )
            .order_by("-total_recorded_amount")
        )
        district_amounts = public_groups(
            district_amounts,
            WorkerSchemeRecord.objects.filter(amount__isnull=False).count(),
            "records_with_amount",
        )

        insights = {
            "districts_included": len(district_ranking),
            "highest_application_district": (
                district_ranking[0]
                if district_ranking else None
            ),
            "lowest_application_district": (
                district_ranking[-1]
                if district_ranking else None
            ),
            "highest_recorded_amount_district": (
                district_amounts[0]
                if district_amounts else None
            ),
        }

        return Response({
            "district_insights": insights
        })

class BenefitStatusDistributionView(PublicAggregateAPIView):

    def get(self, request):
        status_distribution = (
            WorkerSchemeRecord.objects
            .values("benefit_status")
            .annotate(total_applications=Count("id"))
            .order_by("benefit_status")
        )

        data = {
            "status_distribution": public_groups(
                status_distribution, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class RegistrationYearDistributionView(PublicAggregateAPIView):

    def get(self, request):
        year_distribution = (
            WorkerSchemeRecord.objects
            .values("reg_year")
            .annotate(total_applications=Count("id"))
            .order_by("reg_year")
        )

        data = {
            "year_distribution": public_groups(
                year_distribution, WorkerSchemeRecord.objects.count()
            )
        }

        return Response(data)

class ApplicationTrendsView(PublicAggregateAPIView):

    def get(self, request):
        application_trends = (
            WorkerSchemeRecord.objects
            .filter(applied_date__isnull=False)
            .values("applied_date__year", "applied_date__month")
            .annotate(total_applications=Count("id"))
            .order_by(
                "applied_date__year",
                "applied_date__month"
            )
        )

        data = {
            "application_trends": public_groups(
                application_trends,
                WorkerSchemeRecord.objects.filter(applied_date__isnull=False).count(),
            )
        }

        return Response(data)

class DateAnalyticsView(PublicAggregateAPIView):

    def get(self, request):
        total_records = WorkerSchemeRecord.objects.count()
        date_counts = {
            "application_dates": WorkerSchemeRecord.objects.filter(applied_date__isnull=False).count(),
            "verification_dates": WorkerSchemeRecord.objects.filter(verified_date__isnull=False).count(),
            "approval_dates": WorkerSchemeRecord.objects.filter(approved_date__isnull=False).count(),
            "payment_dates": WorkerSchemeRecord.objects.filter(payment_date__isnull=False).count(),
            "date_payment_records": WorkerSchemeRecord.objects.filter(date_payment__isnull=False).count(),
        }

        date_analytics = {
            "total_records": public_count(total_records),
        }
        date_analytics.update({
            field: public_partition_count(total_records, count)
            for field, count in date_counts.items()
        })

        return Response(date_analytics)

class ApprovalTrendsView(PublicAggregateAPIView):

    def get(self, request):
        approval_trends = (
            WorkerSchemeRecord.objects
            .filter(approved_date__isnull=False)
            .values(
                "approved_date__year",
                "approved_date__month"
            )
            .annotate(total_approvals=Count("id"))
            .order_by(
                "approved_date__year",
                "approved_date__month"
            )
        )

        data = {
            "approval_trends": public_groups(
                approval_trends,
                WorkerSchemeRecord.objects.filter(approved_date__isnull=False).count(),
                "total_approvals",
            )
        }

        return Response(data)

class VerificationTrendsView(PublicAggregateAPIView):

    def get(self, request):
        verification_trends = (
            WorkerSchemeRecord.objects
            .filter(verified_date__isnull=False)
            .values(
                "verified_date__year",
                "verified_date__month"
            )
            .annotate(total_verifications=Count("id"))
            .order_by(
                "verified_date__year",
                "verified_date__month"
            )
        )

        data = {
            "verification_trends": public_groups(
                verification_trends,
                WorkerSchemeRecord.objects.filter(verified_date__isnull=False).count(),
                "total_verifications",
            )
        }

        return Response(data)

class PaymentTrendsView(PublicAggregateAPIView):

    def get(self, request):

        payment_date_trends = (
            WorkerSchemeRecord.objects
            .filter(payment_date__isnull=False)
            .values(
                "payment_date__year",
                "payment_date__month"
            )
            .annotate(total_records=Count("id"))
            .order_by(
                "payment_date__year",
                "payment_date__month"
            )
        )

        date_payment_trends = (
            WorkerSchemeRecord.objects
            .filter(date_payment__isnull=False)
            .values(
                "date_payment__year",
                "date_payment__month"
            )
            .annotate(total_records=Count("id"))
            .order_by(
                "date_payment__year",
                "date_payment__month"
            )
        )

        data = {
            "payment_date_trends": public_groups(
                payment_date_trends,
                WorkerSchemeRecord.objects.filter(payment_date__isnull=False).count(),
                "total_records",
            ),
            "date_payment_trends": public_groups(
                date_payment_trends,
                WorkerSchemeRecord.objects.filter(date_payment__isnull=False).count(),
                "total_records",
            ),
        }

        return Response(data)

class AmountSummaryView(PublicAggregateAPIView):

    def get(self, request):
        record_count = WorkerSchemeRecord.objects.count()
        amount_summary = WorkerSchemeRecord.objects.aggregate(
            records_with_amount=Count("amount"),
            total_recorded_amount=Sum("amount"),
            average_recorded_amount=Avg("amount"),
        )

        amount_count = amount_summary["records_with_amount"] or 0
        amount_partition_count = public_partition_count(record_count, amount_count)
        amount_summary["records_with_amount"] = amount_partition_count
        if amount_partition_count is None:
            amount_summary["total_recorded_amount"] = None
            amount_summary["average_recorded_amount"] = None

        data = {
            "amount_summary": amount_summary
        }

        return Response(data)

class SchemeAmountDistributionView(PublicAggregateAPIView):

    def get(self, request):
        scheme_amount_distribution = (
            WorkerSchemeRecord.objects
            .values("scheme_code")
            .annotate(
                records_with_amount=Count("amount"),
                total_recorded_amount=Sum("amount"),
            )
            .order_by("-total_recorded_amount")
        )

        data = {
            "scheme_amount_distribution": public_groups(
                scheme_amount_distribution,
                WorkerSchemeRecord.objects.filter(amount__isnull=False).count(),
                "records_with_amount",
            )
        }

        return Response(data)

class FilteredApplicationAnalyticsView(PublicAggregateAPIView):

    def get(self, request):
        queryset = WorkerSchemeRecord.objects.all()

        scheme_code = request.query_params.get("scheme_code")
        subscheme_code = request.query_params.get("subscheme_code")
        distcode = request.query_params.get("distcode")
        reg_year = request.query_params.get("reg_year")
        benefit_status = request.query_params.get("benefit_status")

        if scheme_code:
            queryset = queryset.filter(scheme_code=scheme_code)

        if subscheme_code:
            queryset = queryset.filter(subscheme_code=subscheme_code)

        if distcode:
            queryset = queryset.filter(distcode=distcode)

        if reg_year:
            queryset = queryset.filter(reg_year=reg_year)

        if benefit_status:
            queryset = queryset.filter(benefit_status=benefit_status)

        total_applications = queryset.count()

        scheme_distribution = (
            queryset.values("scheme_code")
            .annotate(total_applications=Count("id"))
            .order_by("scheme_code")
        )

        district_distribution = (
            queryset.values("distcode")
            .annotate(total_applications=Count("id"))
            .order_by("distcode")
        )

        registration_year_distribution = (
            queryset.values("reg_year")
            .annotate(total_applications=Count("id"))
            .order_by("reg_year")
        )

        benefit_status_distribution = (
            queryset.values("benefit_status")
            .annotate(total_applications=Count("id"))
            .order_by("benefit_status")
        )

        data = {
            # Suppress filtered cohorts below the minimum. The grouped arrays
            # also apply the same minimum independently to every released cell.
            "total_applications": public_count(total_applications),
            "scheme_distribution": public_groups(scheme_distribution, total_applications),
            "district_distribution": public_groups(district_distribution, total_applications),
            "registration_year_distribution": public_groups(registration_year_distribution, total_applications),
            "benefit_status_distribution": public_groups(benefit_status_distribution, total_applications),
        }

        return Response(data)

# ==========================================
# PHASE 18: BENEFIT STATUS ANALYSIS
# ==========================================

class BenefitStatusAnalysisView(PublicAggregateAPIView):

    def get(self, request):
        queryset = WorkerSchemeRecord.objects.all()

        scheme_code = request.query_params.get("scheme_code")
        reg_year = request.query_params.get("reg_year")
        benefit_status = request.query_params.get("benefit_status")

        if scheme_code:
            queryset = queryset.filter(scheme_code=scheme_code)

        if reg_year:
            queryset = queryset.filter(reg_year=reg_year)

        if benefit_status:
            queryset = queryset.filter(benefit_status=benefit_status)

        total_applications = queryset.count()

        status_distribution = (
            queryset.values("benefit_status")
            .annotate(total_applications=Count("id"))
            .order_by("benefit_status")
        )

        scheme_status_distribution = (
            queryset.values("scheme_code", "benefit_status")
            .annotate(total_applications=Count("id"))
            .order_by("scheme_code", "benefit_status")
        )
        year_application_distribution = (
             queryset.values("reg_year")
            .annotate(total_applications=Count("id"))
            .order_by("reg_year")
        )

        year_status_distribution = (
            queryset.values("reg_year", "benefit_status")
            .annotate(total_applications=Count("id"))
            .order_by("reg_year", "benefit_status")
        )

        status_distribution = public_groups(status_distribution, total_applications)
        scheme_status_distribution = public_groups(scheme_status_distribution, total_applications)
        year_application_distribution = public_groups(year_application_distribution, total_applications)
        year_status_distribution = public_groups(year_status_distribution, total_applications)

        highest_status = max(
            status_distribution,
            key=lambda item: item["total_applications"],
            default=None,
        )

        data = {
    "total_applications": public_count(total_applications),
    "status_categories": len(status_distribution),
    "highest_volume_status": highest_status,
    "status_distribution": status_distribution,
    "scheme_status_distribution": scheme_status_distribution,
    "year_application_distribution": year_application_distribution,
    "year_status_distribution": year_status_distribution,
}

        return Response(data)

# ==========================================
# PHASE 19: APPLICATION PROCESSING TIME ANALYSIS
# ==========================================

class ProcessingTimeAnalyticsView(PublicAggregateAPIView):

    def get(self, request):
        from statistics import median

        total_records = WorkerSchemeRecord.objects.count()

        records = WorkerSchemeRecord.objects.filter(
            applied_date__isnull=False,
            approved_date__isnull=False
        ).values_list(
            "applied_date",
            "approved_date",
            "reg_year"
        )

        records_with_both_dates = len(records)

        durations = []
        year_durations = {}

        invalid_chronology_records = 0

        for applied_date, approved_date, reg_year in records:

            # Convert datetime to date when necessary
            if hasattr(approved_date, "date"):
                approved_date = approved_date.date()

            duration = (approved_date - applied_date).days

            # Exclude invalid date sequences
            if duration < 0:
                invalid_chronology_records += 1
                continue

            durations.append(duration)

            if reg_year is not None:
                year_durations.setdefault(reg_year, []).append(duration)

        valid_records = len(durations)
        valid_metrics_are_safe = public_partition_count(total_records, valid_records) is not None

        # Missing application or approval dates
        missing_date_records = (
            total_records - records_with_both_dates
        )
        processing_partition_is_safe = min(
            valid_records,
            invalid_chronology_records,
            missing_date_records,
        ) >= MIN_PUBLIC_GROUP_SIZE

        # Processing duration categories
        duration_ranges = [
            ("0-7 days", 0, 7),
            ("8-30 days", 8, 30),
            ("31-90 days", 31, 90),
            ("91-180 days", 91, 180),
            ("181-365 days", 181, 365),
            ("Above 365 days", 366, None),
        ]

        duration_distribution = []

        for label, lower, upper in duration_ranges:

            if upper is None:
                count = sum(
                    duration >= lower
                    for duration in durations
                )
            else:
                count = sum(
                    lower <= duration <= upper
                    for duration in durations
                )

            if count >= MIN_PUBLIC_GROUP_SIZE:
                duration_distribution.append({
                    "duration_range": label,
                    "total_records": count,
                })

        # Registration-year-wise processing analysis
        year_wise_processing = []

        for year, year_values in sorted(year_durations.items()):

            if len(year_values) < MIN_PUBLIC_GROUP_SIZE:
                continue

            year_wise_processing.append({
                "reg_year": year,
                "total_records": len(year_values),
                "average_days": round(
                    sum(year_values) / len(year_values), 2
                ),
                "median_days": median(year_values),
            })

        duration_distribution = public_groups(
            duration_distribution, valid_records, "total_records"
        )
        year_wise_processing = public_groups(
            year_wise_processing, valid_records, "total_records"
        )

        # Final API response
        data = {
            "total_records": public_count(total_records),

            "records_with_both_dates": records_with_both_dates if processing_partition_is_safe else None,

            "valid_records": valid_records if processing_partition_is_safe else None,

            "missing_date_records": missing_date_records if processing_partition_is_safe else None,

            "invalid_chronology_records": invalid_chronology_records if processing_partition_is_safe else None,

            "average_days": round(sum(durations) / valid_records, 2)
            if valid_records >= MIN_PUBLIC_GROUP_SIZE and valid_metrics_are_safe else None,

            "median_days": median(durations)
            if valid_records >= MIN_PUBLIC_GROUP_SIZE and valid_metrics_are_safe else None,

            "duration_distribution": duration_distribution,

            "year_wise_processing": year_wise_processing,
        }

        return Response(data)
