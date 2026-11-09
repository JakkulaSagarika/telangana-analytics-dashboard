from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from crops.import_utils import CsvValidationError, parse_crop_trends_csv, upsert_records
from crops.models import CropTrend


class Command(BaseCommand):
    help = "Validate and safely import five-year crop production trend data."

    def execute(self, *args, **options):
        if options.get("validate_only") or options.get("dry_run"):
            options["skip_checks"] = True
        return super().execute(*args, **options)

    def add_arguments(self, parser):
        modes = parser.add_mutually_exclusive_group()
        modes.add_argument(
            "--validate-only",
            action="store_true",
            help="Validate the CSV without querying or changing the database.",
        )
        modes.add_argument(
            "--dry-run",
            action="store_true",
            help="Validate and report row counts without querying or changing the database.",
        )

    def handle(self, *args, **options):
        try:
            parsed = parse_crop_trends_csv(settings.CROP_TRENDS_CSV_FILE)
        except CsvValidationError as error:
            self.stderr.write(f"Invalid source rows: {error.invalid_rows}")
            for message in error.errors:
                self.stderr.write(message)
            raise CommandError("Crop trends CSV validation failed; no database writes were made.") from error

        self.stdout.write(
            self.style.SUCCESS(
                f"CSV validation passed: {len(parsed.records)} valid trend rows; "
                f"invalid source rows: 0; nullable values: {parsed.missing_values}."
            )
        )
        for adjustment in parsed.rounding_adjustments:
            self.stdout.write(
                "Rounded value: "
                f"row {adjustment['row']}, {adjustment['column']} "
                f"{adjustment['original']} -> {adjustment['rounded']}"
            )

        if options.get("validate_only"):
            self.stdout.write("Validation-only mode: database was not accessed.")
            return
        if options.get("dry_run"):
            self.stdout.write(
                "Dry-run mode: database was not accessed; "
                f"{len(parsed.records)} rows would be processed."
            )
            return

        try:
            counts = upsert_records(
                CropTrend,
                parsed.records,
                ("crop", "season", "year"),
                case_insensitive_fields=("crop", "season"),
            )
        except Exception as error:
            raise CommandError(
                "Crop trend import failed; the transaction was rolled back."
            ) from error

        self.stdout.write(
            self.style.SUCCESS(
                "CropTrend import complete: "
                f"inserted={counts['inserted']}, updated={counts['updated']}, "
                f"skipped={counts['skipped']}, invalid={counts['invalid']}, "
                f"rounded={len(parsed.rounding_adjustments)}."
            )
        )
