from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from crops.import_utils import CsvValidationError, parse_crop_csv, upsert_records
from crops.models import Crop


class Command(BaseCommand):
    help = "Validate and safely import Telangana district crop acreage data."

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
            parsed = parse_crop_csv(settings.CROP_CSV_FILE)
        except CsvValidationError as error:
            self.stderr.write(f"Invalid rows: {error.invalid_rows}")
            for message in error.errors:
                self.stderr.write(message)
            raise CommandError("Crop CSV validation failed; no database writes were made.") from error

        self.stdout.write(
            self.style.SUCCESS(
                f"CSV validation passed: {len(parsed.records)} valid district rows; "
                f"invalid rows: 0; missing values defaulted to zero: {parsed.missing_values}."
            )
        )
        for adjustment in parsed.rounding_adjustments:
            self.stdout.write(
                "Rounded value: "
                f"row {adjustment['row']}, district {adjustment.get('district', 'see CSV')}, "
                f"{adjustment['column']} {adjustment['original']} -> {adjustment['rounded']}"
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
                Crop,
                parsed.records,
                ("district",),
                case_insensitive_fields=("district",),
            )
        except Exception as error:
            raise CommandError(
                "Crop import failed; the transaction was rolled back."
            ) from error

        self.stdout.write(
            self.style.SUCCESS(
                "Crop import complete: "
                f"inserted={counts['inserted']}, updated={counts['updated']}, "
                f"skipped={counts['skipped']}, invalid={counts['invalid']}, "
                f"rounded={len(parsed.rounding_adjustments)}."
            )
        )
