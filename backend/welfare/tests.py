from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from django.urls import reverse
from datetime import date, datetime, timezone
from decimal import Decimal

from .models import WorkerSchemeRecord
from .privacy import MIN_PUBLIC_GROUP_SIZE


class LabourWelfareIntegrationAPITests(APITestCase):
    api_root = "/api/labour-welfare/"

    def test_all_welfare_named_routes_are_namespaced(self):
        route_names = [
            "scheme-list",
            "subscheme-list",
            "worker-record-list",
            "dashboard-summary",
            "scheme-distribution",
            "subscheme-distribution",
            "district-distribution",
            "district-ranking",
            "district-scheme-distribution",
            "district-benefit-status",
            "district-amount-distribution",
            "district-insights",
            "benefit-status-distribution",
            "registration-year-distribution",
            "application-trends",
            "date-analytics",
            "approval-trends",
            "verification-trends",
            "payment-trends",
            "amount-summary",
            "scheme-amount-distribution",
            "benefit-status-analysis",
            "processing-time-analytics",
            "filtered-application-analytics",
        ]

        for route_name in route_names:
            with self.subTest(route=route_name):
                self.assertTrue(reverse(f"welfare:{route_name}").startswith(self.api_root))

    def create_record(self, index, scheme_code=701):
        return WorkerSchemeRecord.objects.create(
            worker_id=f"integration-worker-{index}",
            application_no=f"integration-application-{index}",
            scheme_code=scheme_code,
            subscheme_code=1,
            station="test station",
            alocode="test-office",
            reg_year=2020,
            benefit_status=1,
            trno=f"integration-transaction-{index}",
            claim_data_details="test claim details",
            applied_date=date(2020, 1, 1),
            distcode=1,
            created_dt=datetime(2020, 1, 1, tzinfo=timezone.utc),
            bdrn_number=0,
        )

    def test_public_dashboard_summary_uses_namespaced_route(self):
        response = self.client.get(f"{self.api_root}dashboard-summary/")

        self.assertEqual(response.status_code, 200)
        self.assertIn("total_applications", response.json())

    def test_worker_records_require_staff_access(self):
        anonymous_response = self.client.get(f"{self.api_root}worker-records/")
        self.assertEqual(anonymous_response.status_code, 403)

        user = get_user_model().objects.create_user(
            username="welfare-regular-user",
            password="test-password",
        )
        self.client.force_authenticate(user=user)
        regular_response = self.client.get(f"{self.api_root}worker-records/")
        self.assertEqual(regular_response.status_code, 403)

    def test_staff_worker_endpoint_is_paginated_and_omits_sensitive_fields(self):
        record = self.create_record(1)
        staff_user = get_user_model().objects.create_user(
            username="welfare-staff-user",
            password="test-password",
            is_staff=True,
        )
        self.client.force_authenticate(user=staff_user)

        response = self.client.get(f"{self.api_root}worker-records/")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["count"], 1)
        self.assertEqual(payload["results"][0]["id"], record.id)
        self.assertEqual(
            set(payload["results"][0]),
            {
                "id",
                "scheme_code",
                "subscheme_code",
                "station",
                "alocode",
                "reg_year",
                "benefit_status",
                "applied_date",
                "approved_date",
                "distcode",
            },
        )

    def test_worker_list_filters_are_scoped_to_welfare_endpoint(self):
        included = self.create_record(1, scheme_code=810)
        self.create_record(2, scheme_code=811)
        staff_user = get_user_model().objects.create_user(
            username="welfare-filter-user",
            password="test-password",
            is_staff=True,
        )
        self.client.force_authenticate(user=staff_user)

        response = self.client.get(
            f"{self.api_root}worker-records/",
            {"scheme_code": "810", "distcode": "1"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual([row["id"] for row in response.json()["results"]], [included.id])

    def test_worker_list_rejects_invalid_numeric_filter(self):
        staff_user = get_user_model().objects.create_user(
            username="welfare-invalid-filter-user",
            password="test-password",
            is_staff=True,
        )
        self.client.force_authenticate(user=staff_user)

        response = self.client.get(
            f"{self.api_root}worker-records/",
            {"scheme_code": "not-a-number"},
        )

        self.assertEqual(response.status_code, 400)


class Phase14AnalyticsAPITests(APITestCase):

    def test_date_analytics_api(self):
        response = self.client.get("/api/labour-welfare/date-analytics/")

        self.assertEqual(response.status_code, 200)

        data = response.json()

        expected_keys = [
            "total_records",
            "application_dates",
            "verification_dates",
            "approval_dates",
            "payment_dates",
            "date_payment_records",
        ]

        for key in expected_keys:
            self.assertIn(key, data)

    def test_approval_trends_api(self):
        response = self.client.get("/api/labour-welfare/approval-trends/")

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("approval_trends", data)
        self.assertIsInstance(data["approval_trends"], list)

    def test_verification_trends_api(self):
        response = self.client.get("/api/labour-welfare/verification-trends/")

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("verification_trends", data)
        self.assertIsInstance(data["verification_trends"], list)

    def test_payment_trends_api(self):
        response = self.client.get("/api/labour-welfare/payment-trends/")

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("payment_date_trends", data)
        self.assertIn("date_payment_trends", data)

        self.assertIsInstance(data["payment_date_trends"], list)
        self.assertIsInstance(data["date_payment_trends"], list)

    def test_amount_summary_api(self):
        response = self.client.get("/api/labour-welfare/amount-summary/")

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("amount_summary", data)

        summary = data["amount_summary"]

        expected_keys = [
            "records_with_amount",
            "total_recorded_amount",
            "average_recorded_amount",
        ]

        for key in expected_keys:
            self.assertIn(key, summary)

        self.assertNotIn("minimum_recorded_amount", summary)
        self.assertNotIn("maximum_recorded_amount", summary)

    def test_scheme_amount_distribution_api(self):
        response = self.client.get(
            "/api/labour-welfare/scheme-amount-distribution/"
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("scheme_amount_distribution", data)

        distribution = data["scheme_amount_distribution"]

        self.assertIsInstance(distribution, list)

        for item in distribution:
            self.assertIn("scheme_code", item)
            self.assertIn("records_with_amount", item)
            self.assertIn("total_recorded_amount", item)
class Phase15DistrictAnalyticsAPITests(APITestCase):

    def test_district_ranking_api(self):
        response = self.client.get("/api/labour-welfare/district-ranking/")

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("district_ranking", data)
        self.assertIsInstance(data["district_ranking"], list)

    def test_district_scheme_distribution_api(self):
        response = self.client.get(
            "/api/labour-welfare/district-scheme-distribution/"
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("district_scheme_distribution", data)

        distribution = data["district_scheme_distribution"]

        self.assertIsInstance(distribution, list)

        for item in distribution:
            self.assertIn("distcode", item)
            self.assertIn("scheme_code", item)
            self.assertIn("total_applications", item)

    def test_district_benefit_status_api(self):
        response = self.client.get(
            "/api/labour-welfare/district-benefit-status/"
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("district_benefit_status", data)

        distribution = data["district_benefit_status"]

        self.assertIsInstance(distribution, list)

        for item in distribution:
            self.assertIn("distcode", item)
            self.assertIn("benefit_status", item)
            self.assertIn("total_applications", item)

    def test_district_amount_distribution_api(self):
        response = self.client.get(
            "/api/labour-welfare/district-amount-distribution/"
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("district_amount_distribution", data)

        distribution = data["district_amount_distribution"]

        self.assertIsInstance(distribution, list)

        for item in distribution:
            self.assertIn("distcode", item)
            self.assertIn("records_with_amount", item)
            self.assertIn("total_recorded_amount", item)
            self.assertIn("average_recorded_amount", item)

    def test_district_insights_api(self):
        response = self.client.get(
            "/api/labour-welfare/district-insights/"
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertIn("district_insights", data)

        insights = data["district_insights"]

        expected_keys = [
            "districts_included",
            "highest_application_district",
            "lowest_application_district",
            "highest_recorded_amount_district",
        ]

        for key in expected_keys:
            self.assertIn(key, insights)


class PublicAggregatePrivacyTests(APITestCase):
    def create_record(self, index, scheme_code=701, amount=None, approved=False):
        return WorkerSchemeRecord.objects.create(
            worker_id=f"test-worker-{index}",
            application_no=f"test-application-{index}",
            scheme_code=scheme_code,
            subscheme_code=1,
            amount=amount,
            station="test station",
            alocode="test-office",
            reg_year=2020,
            benefit_status=1,
            trno=f"transaction-{index}",
            claim_data_details="test claim details",
            applied_date=date(2020, 1, 1),
            approved_date=datetime(2020, 1, 2, tzinfo=timezone.utc) if approved else None,
            distcode=1,
            created_dt=datetime(2020, 1, 1, tzinfo=timezone.utc),
            bdrn_number=0,
        )

    def test_scheme_distribution_suppresses_group_of_19(self):
        self.assertEqual(MIN_PUBLIC_GROUP_SIZE, 20)
        for index in range(19):
            self.create_record(index, scheme_code=701)

        response = self.client.get("/api/labour-welfare/scheme-distribution/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["scheme_distribution"], [])

    def test_scheme_distribution_includes_group_of_20(self):
        self.assertEqual(MIN_PUBLIC_GROUP_SIZE, 20)
        for index in range(20):
            self.create_record(index, scheme_code=702)

        response = self.client.get("/api/labour-welfare/scheme-distribution/")

        self.assertEqual(response.status_code, 200)
        rows = response.json()["scheme_distribution"]
        self.assertEqual(rows, [{"scheme_code": 702, "total_applications": 20}])

    def test_scheme_distribution_applies_complementary_suppression(self):
        for index in range(19):
            self.create_record(index, scheme_code=707)
        for index in range(20):
            self.create_record(index + 19, scheme_code=708)

        response = self.client.get("/api/labour-welfare/scheme-distribution/")

        self.assertEqual(response.status_code, 200)
        # Releasing the 20 group alongside a known 19-record residual would
        # reveal the suppressed group by subtraction, so both stay hidden.
        self.assertEqual(response.json()["scheme_distribution"], [])

    def test_filtered_cohort_total_is_suppressed_below_20(self):
        for index in range(19):
            self.create_record(index, scheme_code=703)

        filters = {
            "scheme_code": 703,
            "subscheme_code": 1,
            "distcode": 1,
            "reg_year": 2020,
            "benefit_status": 1,
        }
        response = self.client.get("/api/labour-welfare/filtered-application-analytics/", filters)
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json()["total_applications"])
        self.assertEqual(response.json()["scheme_distribution"], [])

        self.create_record(19, scheme_code=703)
        response = self.client.get("/api/labour-welfare/filtered-application-analytics/", filters)
        self.assertEqual(response.json()["total_applications"], MIN_PUBLIC_GROUP_SIZE)
        self.assertEqual(response.json()["scheme_distribution"][0]["total_applications"], MIN_PUBLIC_GROUP_SIZE)

    def test_dashboard_summary_suppresses_small_status_partition(self):
        for index in range(19):
            self.create_record(index, scheme_code=704, approved=True)
        self.create_record(19, scheme_code=704, approved=False)

        response = self.client.get("/api/labour-welfare/dashboard-summary/")
        self.assertEqual(response.status_code, 200)
        summary = response.json()
        self.assertEqual(summary["total_applications"], MIN_PUBLIC_GROUP_SIZE)
        self.assertIsNone(summary["approved_applications"])
        self.assertIsNone(summary["pending_applications"])
        self.assertIsNone(summary["approval_rate"])

    def test_amount_summary_suppresses_19_and_never_returns_extrema(self):
        for index in range(20):
            self.create_record(index + 100, scheme_code=705, amount=None)
        for index in range(19):
            self.create_record(index, scheme_code=705, amount=Decimal("10.00"))

        response = self.client.get("/api/labour-welfare/amount-summary/")
        summary = response.json()["amount_summary"]
        self.assertIsNone(summary["total_recorded_amount"])
        self.assertIsNone(summary["average_recorded_amount"])
        self.assertNotIn("minimum_recorded_amount", summary)
        self.assertNotIn("maximum_recorded_amount", summary)

        self.create_record(19, scheme_code=705, amount=Decimal("10.00"))
        response = self.client.get("/api/labour-welfare/amount-summary/")
        summary = response.json()["amount_summary"]
        # SQLite serializes this aggregate as a JSON number; decimal display
        # scale is a presentation concern, not part of the API value contract.
        self.assertEqual(summary["total_recorded_amount"], 200.0)
        self.assertEqual(Decimal(str(summary["average_recorded_amount"])), Decimal("10"))
        self.assertNotIn("minimum_recorded_amount", summary)
        self.assertNotIn("maximum_recorded_amount", summary)

    def test_date_analytics_suppresses_small_complementary_groups(self):
        for index in range(19):
            self.create_record(index, scheme_code=706)

        response = self.client.get("/api/labour-welfare/date-analytics/")
        data = response.json()
        self.assertIsNone(data["total_records"])
        self.assertIsNone(data["application_dates"])

        self.create_record(19, scheme_code=706)
        response = self.client.get("/api/labour-welfare/date-analytics/")
        data = response.json()
        self.assertEqual(data["total_records"], MIN_PUBLIC_GROUP_SIZE)
        # A 20/0 split is suppressed because the complementary group is small.
        self.assertIsNone(data["application_dates"])
