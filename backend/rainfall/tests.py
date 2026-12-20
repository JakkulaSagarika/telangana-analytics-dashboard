from unittest.mock import Mock, patch

from django.test import SimpleTestCase

from .views import get_district_records


class RainfallDistrictAliasLookupTests(SimpleTestCase):
    @patch("rainfall.views.RainfallRecord.objects.filter")
    def test_map_alias_queries_all_komaram_bheem_variants(self, filter_records):
        queryset = Mock()
        queryset.values_list.return_value.distinct.return_value.order_by.return_value.first.return_value = (
            "Kumuram Bheem"
        )
        filter_records.return_value = queryset

        records, actual_district = get_district_records("Komaram Bheem")

        self.assertIs(records, queryset)
        self.assertEqual(actual_district, "Kumuram Bheem")
        aliases = {
            value.casefold()
            for lookup, value in filter_records.call_args.args[0].children
            if lookup == "district__iexact"
        }
        self.assertTrue(
            {
                "Komaram Bheem-Asifabad".casefold(),
                "Kumuram Bheem".casefold(),
                "Kumuram Bheem - Asifabad".casefold(),
            }.issubset(aliases)
        )

    @patch("rainfall.views.RainfallRecord.objects.filter")
    def test_map_aliases_query_historic_database_spellings(self, filter_records):
        map_aliases = {
            "Bhadradri": {"Bhadradri Kothagudem"},
            "Hydrabad": {"Hyderabad"},
            "Jayashankar": {"Jayashankar-Bhupalpally", "Jayashankar"},
            "Jogulamba": {"Jogulamba Gadwal", "Jogulamba-Gadwal"},
            "Rajanna Sircilla": {"Rajanna-Siricilla", "Rajanna Sircilla"},
            "Warangal (R)": {"Warangal (R)", "Warangal Rural", "Warangal"},
            "Warangal (U)": {
                "Warangal (U)",
                "Warangal Urban",
                "Hanumakonda",
                "Hanumakkonda",
            },
            "Yadadri Bhongiri": {"Yadadri Bhuvanagiri"},
        }

        for map_name, expected_names in map_aliases.items():
            with self.subTest(district=map_name):
                queryset = Mock()
                queryset.values_list.return_value.distinct.return_value.order_by.return_value.first.return_value = (
                    sorted(expected_names)[0]
                )
                filter_records.return_value = queryset
                filter_records.reset_mock()

                records, _ = get_district_records(map_name)

                self.assertIs(records, queryset)
                aliases = {
                    value.casefold()
                    for lookup, value in filter_records.call_args.args[0].children
                    if lookup == "district__iexact"
                }
                self.assertTrue(
                    {name.casefold() for name in expected_names}.issubset(aliases)
                )
