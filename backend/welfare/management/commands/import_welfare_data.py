from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.dateparse import parse_date, parse_datetime
from openpyxl import load_workbook

from welfare.models import Scheme, SubScheme, WorkerSchemeRecord


FILE = (
    Path(__file__).resolve().parents[4]
    / "Dataa"
    / "Dataa"
    / "SchemeData.xlsx"
)


def convert_value(field, value):
    if value is None or value == "":
        return None if field.null else ""

    kind = field.get_internal_type()

    if kind in ("CharField", "TextField"):
        if isinstance(value, float) and value.is_integer():
            return str(int(value))
        return str(value)

    if kind in ("IntegerField", "BigIntegerField", "SmallIntegerField"):
        return int(value)

    if kind in ("DecimalField",):
        return Decimal(str(value))

    if kind == "DateField":
        if hasattr(value, "date"):
            return value.date()
        return parse_date(str(value))

    if kind == "DateTimeField":
        if hasattr(value, "year"):
            return value
        return parse_datetime(str(value))

    if kind == "BooleanField":
        return bool(value)

    return value


def read_sheet(workbook, sheet_name, model, excluded=()):
    ws = workbook[sheet_name]
    rows = ws.iter_rows(values_only=True)
    headers = next(rows)
    headers = [str(h).strip() if h is not None else "" for h in headers]

    fields = {
        f.name: f for f in model._meta.concrete_fields
        if not f.primary_key and f.name not in excluded
        and not f.is_relation
    }

    missing = set(fields) - set(headers)
    if missing:
        raise CommandError(
            f"{sheet_name}: missing columns: {sorted(missing)}"
        )

    objects = []

    for row_number, row in enumerate(rows, start=2):
        data = {}
        for name, field in fields.items():
            value = row[headers.index(name)]
            data[name] = convert_value(field, value)

        objects.append(model(**data))

    return objects


class Command(BaseCommand):
    help = "Import Scheme, SubScheme and worker welfare records from SchemeData.xlsx"

    def add_arguments(self, parser):
        parser.add_argument(
            "--replace",
            action="store_true",
            help="Replace existing welfare records",
        )

    def handle(self, *args, **options):
        if not FILE.exists():
            raise CommandError(f"Workbook not found: {FILE}")

        if not options["replace"] and (
            Scheme.objects.exists()
            or SubScheme.objects.exists()
            or WorkerSchemeRecord.objects.exists()
        ):
            raise CommandError(
                "Welfare tables already contain data. "
                "Use --replace only if you intend to replace it."
            )

        wb = load_workbook(FILE, read_only=True, data_only=True)

        try:
            schemes = read_sheet(wb, "Scheme", Scheme)
            subschemes = read_sheet(wb, "SubScheme", SubScheme)
            workers = read_sheet(
                wb,
                "Worker_scheme_data",
                WorkerSchemeRecord,
                excluded=("scheme", "sub_scheme"),
            )
        finally:
            wb.close()

        with transaction.atomic():
            if options["replace"]:
                WorkerSchemeRecord.objects.all().delete()
                SubScheme.objects.all().delete()
                Scheme.objects.all().delete()

            Scheme.objects.bulk_create(schemes, batch_size=500)
            SubScheme.objects.bulk_create(subschemes, batch_size=500)

            scheme_map = {
                obj.scheme_code: obj
                for obj in Scheme.objects.all()
            }
            subscheme_map = {
                (obj.scheme_code, obj.subscheme_code): obj
                for obj in SubScheme.objects.all()
            }

            for record in workers:
                scheme = scheme_map.get(record.scheme_code)
                subscheme = subscheme_map.get(
                    (record.scheme_code, record.subscheme_code)
                )

                if hasattr(record, "scheme_id"):
                    record.scheme = scheme
                if hasattr(record, "sub_scheme_id"):
                    record.sub_scheme = subscheme

            WorkerSchemeRecord.objects.bulk_create(
                workers,
                batch_size=1000,
            )

        self.stdout.write(self.style.SUCCESS(
            f"Import completed successfully.\n"
            f"Schemes imported: {len(schemes)}\n"
            f"SubSchemes imported: {len(subschemes)}\n"
            f"Worker records imported: {len(workers)}"
        ))
