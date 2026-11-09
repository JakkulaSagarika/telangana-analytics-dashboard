import csv
import tempfile
import unittest
from contextlib import nullcontext
from decimal import Decimal
from io import StringIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.core.management.base import OutputWrapper
from django.core.management.base import CommandError

from crops.import_utils import (
    CROP_CSV_HEADERS,
    TREND_CSV_HEADERS,
    CsvValidationError,
    parse_crop_csv,
    parse_crop_trends_csv,
    upsert_records,
)
from crops.management.commands.import_crop_data import Command as ImportCropCommand
from crops.management.commands.import_crop_trends import (
    Command as ImportCropTrendsCommand,
)
from crops.models import Crop, CropTrend


DATA_DIR = Path(__file__).resolve().parent.parent / "data"


class CropCsvParserTests(unittest.TestCase):
    def test_source_dataset_validates_and_reports_rounding(self):
        parsed = parse_crop_csv(DATA_DIR / "crop_data.csv")

        self.assertEqual(len(parsed.records), 31)
        self.assertEqual(len(parsed.rounding_adjustments), 1)
        self.assertEqual(parsed.rounding_adjustments[0]["district"], "SIDDIPET")
        self.assertEqual(parsed.rounding_adjustments[0]["column"], "Horticulture")
        self.assertEqual(parsed.rounding_adjustments[0]["original"], "27625.042")
        self.assertEqual(parsed.rounding_adjustments[0]["rounded"], "27625.04")
        siddipet = next(row for row in parsed.records if row["district"] == "SIDDIPET")
        self.assertEqual(siddipet["horticulture"], Decimal("27625.04"))
        self.assertEqual(parsed.missing_values, 0)

    def test_duplicate_normalized_district_is_rejected(self):
        row = ["District A", *(["1"] * (len(CROP_CSV_HEADERS) - 1))]
        duplicate = [" district a ", *(["1"] * (len(CROP_CSV_HEADERS) - 1))]
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            path = Path(directory) / "crop.csv"
            with path.open("w", encoding="utf-8", newline="") as file_obj:
                writer = csv.writer(file_obj)
                writer.writerow(CROP_CSV_HEADERS)
                writer.writerow(row)
                writer.writerow(duplicate)

            with self.assertRaises(CsvValidationError) as raised:
                parse_crop_csv(path)

        self.assertEqual(raised.exception.invalid_rows, 1)
        self.assertIn("Duplicate district", raised.exception.errors[0])

    def test_invalid_numeric_value_is_rejected_before_writes(self):
        row = ["District A", *(["1"] * (len(CROP_CSV_HEADERS) - 1))]
        row[1] = "not-a-number"
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            path = Path(directory) / "crop.csv"
            with path.open("w", encoding="utf-8", newline="") as file_obj:
                writer = csv.writer(file_obj)
                writer.writerow(CROP_CSV_HEADERS)
                writer.writerow(row)

            with self.assertRaises(CsvValidationError) as raised:
                parse_crop_csv(path)

        self.assertEqual(raised.exception.invalid_rows, 1)
        self.assertIn("Rice must be a decimal", raised.exception.errors[0])

    def test_overlength_district_is_rejected(self):
        row = ["D" * 101, *(["1"] * (len(CROP_CSV_HEADERS) - 1))]
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            path = Path(directory) / "crop.csv"
            with path.open("w", encoding="utf-8", newline="") as file_obj:
                writer = csv.writer(file_obj)
                writer.writerow(CROP_CSV_HEADERS)
                writer.writerow(row)

            with self.assertRaises(CsvValidationError) as raised:
                parse_crop_csv(path)

        self.assertEqual(raised.exception.invalid_rows, 1)
        self.assertIn("District exceeds the 100-character", raised.exception.errors[0])

    def test_incorrect_header_is_rejected(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            path = Path(directory) / "crop.csv"
            path.write_text("Districts,Rice\nDistrict A,1\n", encoding="utf-8")
            with self.assertRaises(CsvValidationError) as raised:
                parse_crop_csv(path)

        self.assertEqual(raised.exception.invalid_rows, 0)
        self.assertIn("headers do not match", raised.exception.errors[0])


class CropTrendCsvParserTests(unittest.TestCase):
    def test_source_dataset_validates_expected_expansion_and_nulls(self):
        path = (
            DATA_DIR
            / "dataset_B"
            / "All-India_-Crop-wise-Area,-Production-&-Yield.csv"
        )
        parsed = parse_crop_trends_csv(path)

        self.assertEqual(len(parsed.records), 490)
        self.assertEqual(parsed.missing_values, 48)
        self.assertEqual(len(parsed.rounding_adjustments), 0)
        self.assertTrue(all(row["year"] in {2021, 2022, 2023, 2024, 2025} for row in parsed.records))

    def test_duplicate_crop_season_rows_are_rejected(self):
        source = (
            DATA_DIR
            / "dataset_B"
            / "All-India_-Crop-wise-Area,-Production-&-Yield.csv"
        )
        with source.open("r", encoding="utf-8-sig", newline="") as file_obj:
            reader = csv.reader(file_obj)
            header = next(reader)
            first_row = next(reader)
        duplicate = [first_row[0].swapcase(), first_row[1].swapcase(), *first_row[2:]]

        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            path = Path(directory) / "trends.csv"
            with path.open("w", encoding="utf-8", newline="") as file_obj:
                writer = csv.writer(file_obj)
                writer.writerow(header)
                writer.writerow(first_row)
                writer.writerow(duplicate)

            with self.assertRaises(CsvValidationError) as raised:
                parse_crop_trends_csv(path)

        self.assertEqual(raised.exception.invalid_rows, 1)
        self.assertIn("Duplicate (crop, season, year)", raised.exception.errors[0])

    def test_overlength_crop_and_season_keys_are_rejected(self):
        cases = (("C" * 101, "Season", "Crop exceeds the 100-character"),
                 ("Crop", "S" * 51, "Season exceeds the 50-character"))
        for crop, season, expected_error in cases:
            with self.subTest(crop_length=len(crop), season_length=len(season)):
                with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
                    path = Path(directory) / "trends.csv"
                    with path.open("w", encoding="utf-8", newline="") as file_obj:
                        writer = csv.writer(file_obj)
                        writer.writerow(TREND_CSV_HEADERS)
                        writer.writerow([crop, season, *(["1.00"] * (len(TREND_CSV_HEADERS) - 2))])

                    with self.assertRaises(CsvValidationError) as raised:
                        parse_crop_trends_csv(path)

                self.assertEqual(raised.exception.invalid_rows, 1)
                self.assertTrue(any(expected_error in error for error in raised.exception.errors))

    def test_invalid_metric_is_rejected(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            path = Path(directory) / "trends.csv"
            with path.open("w", encoding="utf-8", newline="") as file_obj:
                writer = csv.writer(file_obj)
                writer.writerow(TREND_CSV_HEADERS)
                values = ["Rice", "Kharif", *(["1.00"] * (len(TREND_CSV_HEADERS) - 2))]
                values[2] = "invalid"
                writer.writerow(values)

            with self.assertRaises(CsvValidationError) as raised:
                parse_crop_trends_csv(path)

        self.assertEqual(raised.exception.invalid_rows, 1)
        self.assertIn("Area-2021-22 must be a decimal", raised.exception.errors[0])


class UpsertTests(unittest.TestCase):
    class QuerySet:
        def __init__(self, rows):
            self.rows = rows
            self.filter_kwargs = None

        def annotate(self, **_annotations):
            return self

        def filter(self, **kwargs):
            self.filter_kwargs = kwargs
            return self

        def order_by(self, *_fields):
            return self

        def __getitem__(self, index):
            return self.rows[index]

    def make_model(self, name, fields, query_results):
        model = SimpleNamespace(
            __name__=name,
            _meta=SimpleNamespace(
                concrete_fields=[SimpleNamespace(name=field) for field in fields]
            ),
        )
        model.objects = Mock()
        model._queries = [self.QuerySet(rows) for rows in query_results]
        model.objects.all.side_effect = model._queries
        return model

    def test_upsert_counts_inserted_updated_and_unchanged_without_delete(self):
        records = [
            {"district": "NEW", "rice": Decimal("1.00")},
            {"district": "CHANGED", "rice": Decimal("2.00")},
            {"district": "SAME", "rice": Decimal("3.00")},
        ]
        existing_changed = SimpleNamespace(district="changed", rice=Decimal("1.00"))
        existing_changed.save = Mock()
        existing_same = SimpleNamespace(district="same", rice=Decimal("3.00"))
        model = self.make_model(
            "Crop",
            ("district", "rice"),
            ((), (existing_changed,), (existing_same,)),
        )
        model.objects.create.return_value = SimpleNamespace()

        with patch(
            "crops.import_utils.transaction.atomic",
            return_value=nullcontext(),
        ) as atomic:
            result = upsert_records(
                model,
                records,
                ("district",),
                case_insensitive_fields=("district",),
            )

        self.assertEqual(
            result,
            {"inserted": 1, "updated": 1, "skipped": 1, "invalid": 0},
        )
        atomic.assert_called_once_with()
        self.assertEqual(model.objects.create.call_count, 1)
        self.assertEqual(model._queries[0].filter_kwargs, {"_import_lower_district": "new"})
        self.assertEqual(model._queries[1].filter_kwargs, {"_import_lower_district": "changed"})
        self.assertEqual(model._queries[2].filter_kwargs, {"_import_lower_district": "same"})
        self.assertEqual(existing_changed.district, "changed")
        existing_changed.save.assert_called_once_with(update_fields=["rice"])

    def test_trend_upsert_matches_case_variants_without_rewriting_key_spelling(self):
        existing = SimpleNamespace(
            crop="rice",
            season="KHARIF",
            year=2021,
            area=Decimal("1.00"),
        )
        existing.save = Mock()
        record = {
            "crop": "Rice",
            "season": "Kharif",
            "year": 2021,
            "area": Decimal("2.00"),
        }
        model = self.make_model(
            "CropTrend",
            ("crop", "season", "year", "area"),
            ((existing,),),
        )

        with patch("crops.import_utils.transaction.atomic", return_value=nullcontext()):
            counts = upsert_records(
                model,
                [record],
                ("crop", "season", "year"),
                case_insensitive_fields=("crop", "season"),
            )

        self.assertEqual(counts["updated"], 1)
        self.assertEqual(
            model._queries[0].filter_kwargs,
            {
                "_import_lower_crop": "rice",
                "_import_lower_season": "kharif",
                "year": 2021,
            },
        )
        self.assertEqual(existing.crop, "rice")
        self.assertEqual(existing.season, "KHARIF")
        existing.save.assert_called_once_with(update_fields=["area"])

    def test_existing_case_only_duplicates_abort_without_selecting_one(self):
        rows = (
            SimpleNamespace(district="District"),
            SimpleNamespace(district="DISTRICT"),
        )
        model = self.make_model("Crop", ("district",), (rows,))

        with patch("crops.import_utils.transaction.atomic", return_value=nullcontext()):
            with self.assertRaisesRegex(ValueError, "Multiple existing Crop rows"):
                upsert_records(
                    model,
                    [{"district": "District"}],
                    ("district",),
                    case_insensitive_fields=("district",),
                )

        model.objects.create.assert_not_called()


class CaseInsensitiveConstraintTests(unittest.TestCase):
    def test_crop_and_trend_models_declare_normalized_unique_keys(self):
        crop_constraint = next(
            constraint
            for constraint in Crop._meta.constraints
            if constraint.name == "crop_district_ci_uq"
        )
        trend_constraint = next(
            constraint
            for constraint in CropTrend._meta.constraints
            if constraint.name == "croptrend_crop_season_year_uq"
        )

        self.assertEqual(
            crop_constraint.expressions[0].get_source_expressions()[0].name,
            "district",
        )
        self.assertEqual(
            [expression.get_source_expressions()[0].name for expression in trend_constraint.expressions[:2]],
            ["crop", "season"],
        )
        self.assertEqual(trend_constraint.expressions[2].name, "year")


class DatabaseFreeCommandTests(unittest.TestCase):
    def test_crop_validation_errors_are_printed_in_both_read_only_modes(self):
        for option in ("validate_only", "dry_run"):
            with self.subTest(mode=option):
                command = ImportCropCommand()
                command.stdout = OutputWrapper(StringIO())
                command.stderr = OutputWrapper(StringIO())
                with patch(
                    "crops.management.commands.import_crop_data.parse_crop_csv",
                    side_effect=CsvValidationError(["Row 2: district too long"], 1),
                ):
                    with self.assertRaises(CommandError):
                        command.handle(**{option: True})
                self.assertIn("Invalid rows: 1", command.stderr._out.getvalue())
                self.assertIn("district too long", command.stderr._out.getvalue())

    def test_trend_validation_errors_are_printed_in_both_read_only_modes(self):
        for option in ("validate_only", "dry_run"):
            with self.subTest(mode=option):
                command = ImportCropTrendsCommand()
                command.stdout = OutputWrapper(StringIO())
                command.stderr = OutputWrapper(StringIO())
                with patch(
                    "crops.management.commands.import_crop_trends.parse_crop_trends_csv",
                    side_effect=CsvValidationError(["Row 2: crop too long"], 1),
                ):
                    with self.assertRaises(CommandError):
                        command.handle(**{option: True})
                self.assertIn("Invalid source rows: 1", command.stderr._out.getvalue())
                self.assertIn("crop too long", command.stderr._out.getvalue())

    def test_crop_dry_run_does_not_call_upsert(self):
        command = ImportCropCommand()
        command.stdout = OutputWrapper(StringIO())
        command.stderr = OutputWrapper(StringIO())

        with patch(
            "crops.management.commands.import_crop_data.upsert_records",
            side_effect=AssertionError("dry run must not access the database"),
        ):
            command.handle(dry_run=True, validate_only=False)

        self.assertIn("database was not accessed", command.stdout._out.getvalue())

    def test_cli_dry_run_skips_system_checks_that_could_touch_database(self):
        command = ImportCropCommand()
        command.check = Mock(side_effect=AssertionError("system checks must be skipped"))

        with patch(
            "crops.management.commands.import_crop_data.upsert_records",
            side_effect=AssertionError("dry run must not write"),
        ):
            command.execute(
                dry_run=True,
                validate_only=False,
                force_color=False,
                no_color=False,
                skip_checks=False,
                stdout=StringIO(),
                stderr=StringIO(),
            )

        command.check.assert_not_called()

    def test_trend_validate_only_does_not_call_upsert(self):
        command = ImportCropTrendsCommand()
        command.stdout = OutputWrapper(StringIO())
        command.stderr = OutputWrapper(StringIO())

        with patch(
            "crops.management.commands.import_crop_trends.upsert_records",
            side_effect=AssertionError("validation must not access the database"),
        ):
            command.handle(dry_run=False, validate_only=True)

        self.assertIn("database was not accessed", command.stdout._out.getvalue())
