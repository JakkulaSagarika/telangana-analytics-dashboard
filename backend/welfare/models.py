from django.core.exceptions import ValidationError
from django.db import models


class Scheme(models.Model):
    """Lookup for the source workbook's scheme codes."""

    scheme_code = models.IntegerField(
        unique=True,
        verbose_name="scheme code",
        help_text="Original source code and unique business key.",
    )
    scheme_desc = models.CharField(max_length=255, verbose_name="scheme description")
    scheme_type = models.CharField(max_length=64, verbose_name="scheme type")

    class Meta:
        ordering = ("scheme_code",)
        verbose_name = "scheme"
        verbose_name_plural = "schemes"

    def __str__(self):
        return f"{self.scheme_desc} ({self.scheme_code})"


class SubScheme(models.Model):
    """Lookup for sub-scheme codes, preserving unresolved source scheme codes."""

    # Keep the raw source code separately so orphan code 11 remains representable.
    scheme_code = models.IntegerField(
        db_index=True,
        verbose_name="source scheme code",
        help_text=(
            "Original SubScheme.sheet scheme_code. Code 11 has no Scheme lookup "
            "in the inspected workbook; retain it without inventing a parent."
        ),
    )
    scheme = models.ForeignKey(
        Scheme,
        on_delete=models.PROTECT,
        related_name="sub_schemes",
        null=True,
        blank=True,
        verbose_name="resolved scheme",
        help_text="Optional resolved parent; null when the source code is unmatched.",
    )
    subscheme_code = models.IntegerField(verbose_name="sub-scheme code")
    subscheme_desc = models.CharField(max_length=255, verbose_name="sub-scheme description")
    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="reference amount",
        help_text="Source amount; currency and business meaning require confirmation.",
    )
    # This source column is empty; its intended meaning and numeric scale are unknown.
    rate = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="rate",
        help_text="Empty in the source workbook; definition and precision are unconfirmed.",
    )
    # Opaque code; do not infer labels until an authoritative codebook is provided.
    relation_code = models.IntegerField(
        null=True,
        blank=True,
        verbose_name="relation code",
        help_text="Opaque source code; meaning is not documented.",
    )

    class Meta:
        ordering = ("scheme_code", "subscheme_code")
        constraints = [
            models.UniqueConstraint(
                fields=("scheme_code", "subscheme_code"),
                name="uniq_subscheme_source_codes",
            ),
        ]
        verbose_name = "sub-scheme"
        verbose_name_plural = "sub-schemes"

    def clean(self):
        super().clean()
        if self.scheme_id is not None and self.scheme.scheme_code != self.scheme_code:
            raise ValidationError(
                {"scheme": "The resolved Scheme must match the original scheme_code."}
            )

    def __str__(self):
        return f"{self.subscheme_desc} ({self.scheme_code}/{self.subscheme_code})"


class WorkerSchemeRecord(models.Model):
    """One imported source row; source identifiers are not unique primary keys."""

    worker_id = models.CharField(max_length=64, verbose_name="worker ID")
    application_no = models.CharField(max_length=64, verbose_name="application number")
    # Raw source codes are retained even when an optional lookup FK is unresolved.
    scheme_code = models.IntegerField(db_index=True, verbose_name="source scheme code")
    subscheme_code = models.IntegerField(db_index=True, verbose_name="source sub-scheme code")
    scheme = models.ForeignKey(
        Scheme,
        on_delete=models.PROTECT,
        related_name="worker_records",
        null=True,
        blank=True,
        verbose_name="resolved scheme",
    )
    sub_scheme = models.ForeignKey(
        SubScheme,
        on_delete=models.PROTECT,
        related_name="worker_records",
        null=True,
        blank=True,
        verbose_name="resolved sub-scheme",
        help_text="Resolve by the pair (scheme_code, subscheme_code).",
    )
    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        verbose_name="amount",
        help_text="Financial amount; stage, currency, and precision require confirmation.",
    )
    # Payment-mode codes are intentionally left uninterpreted.
    mode_payment = models.CharField(max_length=32, null=True, blank=True, verbose_name="payment mode")
    # These source columns are entirely empty; intended types are not evidenced.
    bank_name = models.TextField(null=True, blank=True, verbose_name="bank name")
    branch_name = models.TextField(null=True, blank=True, verbose_name="branch name")
    station = models.CharField(max_length=255, verbose_name="station")
    payment_receipt = models.CharField(max_length=255, null=True, blank=True, verbose_name="payment receipt")
    # Opaque office code; its expansion is not supplied.
    alocode = models.CharField(max_length=32, verbose_name="ALO code")
    # Payment event meaning is unconfirmed and differs from the separate payment_date field.
    date_payment = models.DateTimeField(null=True, blank=True, verbose_name="date payment")
    dept_accno = models.CharField(max_length=64, null=True, blank=True, verbose_name="department account number")
    reg_year = models.PositiveSmallIntegerField(verbose_name="registration year")
    # Benefit-status values are codes; no choices are inferred.
    benefit_status = models.IntegerField(db_index=True, verbose_name="benefit status")
    trno = models.CharField(max_length=64, verbose_name="transaction number")
    claim_data_details = models.TextField(verbose_name="claim data details")
    remark = models.TextField(null=True, blank=True, verbose_name="remark")
    # This field is opaque/serialized in the source; do not parse without a schema.
    claim_verification = models.TextField(null=True, blank=True, verbose_name="claim verification")
    # ACL and DCL code meanings are not documented.
    acl_code = models.CharField(max_length=64, null=True, blank=True, verbose_name="ACL code")
    dcl_code = models.CharField(max_length=64, null=True, blank=True, verbose_name="DCL code")
    verified_date = models.DateTimeField(null=True, blank=True, verbose_name="verified date")
    # Preserve the source timestamp; its exact approval-stage semantics need confirmation.
    approved_date = models.DateTimeField(null=True, blank=True, verbose_name="approved date")
    # Committee field meaning/format is unknown and may contain staff identifiers.
    screening_committe = models.TextField(null=True, blank=True, verbose_name="screening committee")
    instrument_no = models.CharField(max_length=128, null=True, blank=True, verbose_name="instrument number")
    # Kept distinct from date_payment because their meanings are unresolved.
    payment_date = models.DateField(null=True, blank=True, verbose_name="payment date")
    department_bank_name = models.CharField(max_length=255, null=True, blank=True, verbose_name="department bank name")
    department_bank_branch_name = models.CharField(
        max_length=255,
        null=True,
        blank=True,
        verbose_name="department bank branch name",
    )
    ifsc_code = models.CharField(max_length=16, null=True, blank=True, verbose_name="IFSC code")
    dcl_remark = models.TextField(null=True, blank=True, verbose_name="DCL remark")
    applied_date = models.DateField(verbose_name="applied date")
    # Empty source column; its intended document/file type is unknown.
    screeningcommittesignfile = models.TextField(null=True, blank=True, verbose_name="screening committee sign file")
    incident_date = models.DateField(null=True, blank=True, verbose_name="incident date")
    # District code is retained raw; no geography lookup is supplied.
    distcode = models.IntegerField(db_index=True, verbose_name="district code")
    # Proceeding reference/content is not defined by the supplied documentation.
    proceeding_go = models.TextField(null=True, blank=True, verbose_name="proceeding GO")
    created_dt = models.DateTimeField(verbose_name="created at")
    created_by = models.CharField(max_length=64, null=True, blank=True, verbose_name="created by")
    modified_dt = models.DateTimeField(null=True, blank=True, verbose_name="modified at")
    modified_by = models.CharField(max_length=64, null=True, blank=True, verbose_name="modified by")
    # Store identifiers as text even though Excel inferred this column as float.
    applicant_mobile = models.CharField(max_length=32, null=True, blank=True, verbose_name="applicant mobile")
    beneficiary_aadhar = models.CharField(max_length=32, null=True, blank=True, verbose_name="beneficiary Aadhaar")
    # High-cardinality status/message payloads are retained as restricted text.
    sms_status = models.TextField(null=True, blank=True, verbose_name="SMS status")
    sms_message = models.TextField(null=True, blank=True, verbose_name="SMS message")
    worker_aadhar = models.CharField(max_length=32, null=True, blank=True, verbose_name="worker Aadhaar")
    forwarded_by = models.CharField(max_length=64, null=True, blank=True, verbose_name="forwarded by")
    forwarded_dt = models.DateTimeField(null=True, blank=True, verbose_name="forwarded at")
    beneficiary_uuid = models.CharField(
    max_length=128,
    null=True,
    blank=True,
    verbose_name="beneficiary UUID",
)
    beneficiary_details = models.TextField(null=True, blank=True, verbose_name="beneficiary details")
    worker_sha1 = models.CharField(max_length=128, null=True, blank=True, verbose_name="worker SHA-1")
    beneficiary_sha1 = models.CharField(max_length=128, null=True, blank=True, verbose_name="beneficiary SHA-1")
    batch_reqid = models.CharField(max_length=128, null=True, blank=True, verbose_name="batch request ID")
    batch_req_date = models.DateTimeField(null=True, blank=True, verbose_name="batch request date")
    batch_req_by = models.CharField(max_length=64, null=True, blank=True, verbose_name="batch requested by")
    # Batch claim status is an opaque code until its codebook is provided.
    batch_req_clm_status = models.CharField(max_length=64, null=True, blank=True, verbose_name="batch claim status")
    batch_init_date = models.DateTimeField(null=True, blank=True, verbose_name="batch initialization date")
    batch_init_by = models.CharField(max_length=64, null=True, blank=True, verbose_name="batch initialized by")
    batch_trans_date = models.DateTimeField(null=True, blank=True, verbose_name="batch transaction date")
    # This actor/code field is not defined in the source documentation.
    batch_trans_by = models.CharField(max_length=64, null=True, blank=True, verbose_name="batch transaction by")
    # Reference value, not a quantity; source Excel inferred float, so retain as text.
    batch_trnx_ref_no = models.CharField(max_length=128, null=True, blank=True, verbose_name="batch transaction reference")
    # Values appear integral but the code's meaning is unresolved; validate before import.
    scheme_turn = models.IntegerField(null=True, blank=True, verbose_name="scheme turn")
    # Serialized timelines/remarks are preserved without interpretation.
    processed_dates = models.TextField(null=True, blank=True, verbose_name="processed dates")
    processed_remarks = models.TextField(null=True, blank=True, verbose_name="processed remarks")
    # Constant zero in the inspected extract; meaning remains unknown.
    bdrn_number = models.IntegerField(verbose_name="BDRN number")
    beneficiary_name = models.CharField(max_length=255, null=True, blank=True, verbose_name="beneficiary name")

    class Meta:
        ordering = ("-applied_date", "id")
        verbose_name = "worker scheme record"
        verbose_name_plural = "worker scheme records"

    def clean(self):
        super().clean()
        errors = {}

        if self.scheme_id is not None and self.scheme.scheme_code != self.scheme_code:
            errors["scheme"] = "The resolved Scheme must match the original scheme_code."

        if self.sub_scheme_id is not None:
            resolved_subscheme = self.sub_scheme
            if (
                resolved_subscheme.scheme_code != self.scheme_code
                or resolved_subscheme.subscheme_code != self.subscheme_code
            ):
                errors["sub_scheme"] = (
                    "The resolved SubScheme must match the original scheme_code and subscheme_code pair."
                )

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        # Avoid exposing worker or beneficiary identifiers in admin/log labels.
        return f"Worker scheme record #{self.pk} ({self.scheme_code}/{self.subscheme_code})"
