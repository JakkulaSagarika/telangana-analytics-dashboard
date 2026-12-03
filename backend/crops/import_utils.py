import csv
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

from django.db import transaction
from django.db.models.functions import Lower


CROP_FIELDS = (
    ("Rice", "rice"),
    ("Jowar", "jowar"),
    ("Maize", "maize"),
    ("Red gram", "red_gram"),
    ("Green gram", "green_gram"),
    ("Black gram", "black_gram"),
    ("Bengal gram", "bengal_gram"),
    ("Groundnut", "groundnut"),
    ("Sunflower", "sunflower"),
    ("Chillies", "chillies"),
    ("Onions", "onions"),
    ("Sugarcane", "sugarcane"),
    ("Cotton", "cotton"),
    ("Horticulture", "horticulture"),
)
YEARS = ("2021-22", "2022-23", "2023-24", "2024-25", "2025-26")
METRICS = ("Area", "Production", "Yield")
CROP_CSV_HEADERS = ("Districts", *(column for column, _ in CROP_FIELDS))
TREND_CSV_HEADERS = (
    "Crop",
    "Season",
    *(f"{metric}-{year}" for metric in METRICS for year in YEARS),
)


class CsvValidationError(ValueError):
    def __init__(self, errors, invalid_rows):
        self.errors = errors
        self.invalid_rows = invalid_rows
        super().__init__("CSV validation failed")


@dataclass
class ParsedCsv:
    records: list
    rounding_adjustments: list
    missing_values: int


def _read_rows(path, expected_headers):
    path = Path(path)
    if not path.is_file():
        raise CsvValidationError([f"CSV file not found: {path}"], 0)

    try:
        file_obj = path.open("r", encoding="utf-8-sig", newline="")
    except OSError as error:
        raise CsvValidationError([f"Unable to read CSV file: {error}"], 0) from error

    try:
        with file_obj:
            reader = csv.DictReader(file_obj)
            headers = reader.fieldnames
            if headers != list(expected_headers):
                raise CsvValidationError(
                    [
                        "CSV headers do not match the expected columns. "
                        f"Expected: {list(expected_headers)}; found: {headers}"
                    ],
                    0,
                )

            rows = []
            errors = []
            invalid_rows = set()
            for line_number, row in enumerate(reader, start=2):
                if None in row or any(value is None for value in row.values()):
                    errors.append(
                        f"Row {line_number}: column count does not match the CSV header."
                    )
                    invalid_rows.add(line_number)
                    continue
                rows.append((line_number, row))
    except CsvValidationError:
        raise
    except (OSError, UnicodeError, csv.Error) as error:
        raise CsvValidationError([f"Unable to parse CSV file: {error}"], 0) from error

    if not rows and not errors:
        errors.append("CSV contains a header but no data rows.")
    if errors:
        raise CsvValidationError(errors, len(invalid_rows))
    return rows


def _parse_decimal(value, *, nullable, max_digits, row_number, column, adjustments):
    text = (value or "").strip()
    if text in ("", "-"):
        return None if nullable else Decimal("0.00"), 1

    try:
        number = Decimal(text)
    except (InvalidOperation, ValueError) as error:
        raise ValueError(f"{column} must be a decimal number; found {text!r}.") from error

    if not number.is_finite():
        raise ValueError(f"{column} must be a finite decimal; found {text!r}.")

    try:
        rounded = number.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except InvalidOperation as error:
        raise ValueError(f"{column} exceeds the supported decimal precision.") from error
    if rounded != number:
        adjustments.append(
            {
                "row": row_number,
                "column": column,
                "original": text,
                "rounded": str(rounded),
            }
        )

    if rounded < 0:
        raise ValueError(f"{column} cannot be negative.")

    integer_digits = max(0, rounded.copy_abs().adjusted() + 1) if rounded else 0
    if integer_digits > max_digits - 2:
        raise ValueError(
            f"{column} exceeds the model limit of {max_digits} digits with 2 decimals."
        )

    return rounded, 0


def _raise_row_errors(errors_by_row):
    if errors_by_row:
        messages = [
            f"Row {row_number}: {message}"
            for row_number, messages in errors_by_row.items()
            for message in messages
        ]
        raise CsvValidationError(messages, len(errors_by_row))


def parse_crop_csv(path):
    source_rows = _read_rows(path, CROP_CSV_HEADERS)
    records = []
    adjustments = []
    errors_by_row = {}
    seen_districts = {}
    missing_values = 0

    for row_number, row in source_rows:
        district = (row.get("Districts") or "").strip().upper()
        row_errors = []
        if not district:
            row_errors.append("Districts cannot be blank.")
        elif len(district) > 100:
            row_errors.append(
                f"District exceeds the 100-character model limit ({len(district)} characters)."
            )
        elif district in seen_districts:
            row_errors.append(
                f"Duplicate district {district!r}; first seen on row {seen_districts[district]}."
            )
        else:
            seen_districts[district] = row_number

        record = {"district": district}
        for csv_column, model_field in CROP_FIELDS:
            try:
                adjustment_count = len(adjustments)
                value, missing = _parse_decimal(
                    row.get(csv_column),
                    nullable=False,
                    max_digits=12,
                    row_number=row_number,
                    column=csv_column,
                    adjustments=adjustments,
                )
                if len(adjustments) > adjustment_count:
                    adjustments[-1]["district"] = district
                record[model_field] = value
                missing_values += missing
            except ValueError as error:
                row_errors.append(str(error))

        if row_errors:
            errors_by_row[row_number] = row_errors
            continue

        total_acreage = sum(
            (record[field] for _, field in CROP_FIELDS), Decimal("0.00")
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if max(0, total_acreage.copy_abs().adjusted() + 1) > 12:
            errors_by_row[row_number] = [
                "Computed total_acreage exceeds the model limit of 14 digits with 2 decimals."
            ]
            continue
        record["total_acreage"] = total_acreage
        record["is_hyderabad_urban"] = district == "HYDERABAD"
        records.append(record)

    _raise_row_errors(errors_by_row)
    return ParsedCsv(records, adjustments, missing_values)


def parse_crop_trends_csv(path):
    source_rows = _read_rows(path, TREND_CSV_HEADERS)
    records = []
    adjustments = []
    errors_by_row = {}
    seen_keys = {}
    missing_values = 0

    for row_number, row in source_rows:
        crop = (row.get("Crop") or "").strip()
        season = (row.get("Season") or "").strip()
        row_errors = []
        if not crop:
            row_errors.append("Crop cannot be blank.")
        elif len(crop) > 100:
            row_errors.append(
                f"Crop exceeds the 100-character model limit ({len(crop)} characters)."
            )
        if not season:
            row_errors.append("Season cannot be blank.")
        elif len(season) > 50:
            row_errors.append(
                f"Season exceeds the 50-character model limit ({len(season)} characters)."
            )

        for year_label in YEARS:
            record = {"crop": crop, "season": season, "year": int(year_label[:4])}
            for metric, model_field in (
                ("Area", "area"),
                ("Production", "production"),
                ("Yield", "yield_value"),
            ):
                csv_column = f"{metric}-{year_label}"
                try:
                    value, missing = _parse_decimal(
                        row.get(csv_column),
                        nullable=True,
                        max_digits=14,
                        row_number=row_number,
                        column=csv_column,
                        adjustments=adjustments,
                    )
                    record[model_field] = value
                    missing_values += missing
                except ValueError as error:
                    row_errors.append(str(error))

            key = (crop.lower(), season.lower(), record["year"])
            if key in seen_keys:
                row_errors.append(
                    "Duplicate (crop, season, year) key; "
                    f"first seen on row {seen_keys[key]} for {key!r}."
                )
            else:
                seen_keys[key] = row_number

            if not row_errors:
                records.append(record)
            else:
                errors_by_row.setdefault(row_number, []).extend(row_errors)

    _raise_row_errors(errors_by_row)
    return ParsedCsv(records, adjustments, missing_values)


def upsert_records(model, records, key_fields, case_insensitive_fields=()):
    inserted = updated = skipped = 0
    model_fields = {field.name for field in model._meta.concrete_fields}
    case_insensitive_fields = set(case_insensitive_fields)
    if not case_insensitive_fields.issubset(key_fields):
        raise ValueError("Case-insensitive fields must be included in key_fields.")

    with transaction.atomic():
        for record in records:
            if not set(record).issubset(model_fields):
                raise ValueError(f"Unexpected fields for {model.__name__}: {set(record) - model_fields}")

            lookup = {}
            queryset = model.objects.all()
            for field in key_fields:
                if field in case_insensitive_fields:
                    annotation = f"_import_lower_{field}"
                    queryset = queryset.annotate(**{annotation: Lower(field)})
                    lookup[annotation] = record[field].lower()
                else:
                    lookup[field] = record[field]
            matches = list(queryset.filter(**lookup).order_by("pk")[:2])
            if len(matches) > 1:
                raise ValueError(
                    f"Multiple existing {model.__name__} rows match normalized key {lookup}. "
                    "Resolve the case-insensitive duplicates before importing."
                )

            existing = matches[0] if matches else None
            if existing is None:
                model.objects.create(**record)
                inserted += 1
                continue

            changes = {
                field: value
                for field, value in record.items()
                if field not in key_fields and getattr(existing, field) != value
            }
            if changes:
                for field, value in changes.items():
                    setattr(existing, field, value)
                existing.save(update_fields=list(changes))
                updated += 1
            else:
                skipped += 1

    return {"inserted": inserted, "updated": updated, "skipped": skipped, "invalid": 0}
