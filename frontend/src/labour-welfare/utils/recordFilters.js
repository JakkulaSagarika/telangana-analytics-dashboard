export const RECORD_FILTER_FIELDS = Object.freeze({
  scheme: "scheme_code",
  subscheme: "subscheme_code",
  district: "distcode",
  registrationYear: "reg_year",
  benefitStatus: "benefit_status",
});

export const RECORD_FILTER_ORDER = Object.freeze(Object.values(RECORD_FILTER_FIELDS));

export const RECORD_FILTER_LABELS = Object.freeze({
  [RECORD_FILTER_FIELDS.scheme]: "Scheme code",
  [RECORD_FILTER_FIELDS.subscheme]: "Subscheme code",
  [RECORD_FILTER_FIELDS.district]: "District code",
  [RECORD_FILTER_FIELDS.registrationYear]: "Registration year",
  [RECORD_FILTER_FIELDS.benefitStatus]: "Benefit status code",
});

export function createEmptyRecordFilters(fields = RECORD_FILTER_ORDER) {
  return Object.fromEntries(fields.map((field) => [field, ""]));
}

export function normalizeFilterValue(value) {
  return value == null ? "" : String(value);
}

export function compactRecordFilters(filters) {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== "" && value != null)
  );
}

export function formatRecordFilterSummary(filters) {
  return Object.entries(filters)
    .filter(([, value]) => value !== "" && value != null)
    .map(([field, value]) => `${RECORD_FILTER_LABELS[field] || field}: ${value}`);
}

export function createSchemeFilterOptions(schemes, subschemes, sourceSchemeRows = []) {
  const schemeByCode = new Map(schemes.map((scheme) => [String(scheme.scheme_code), scheme]));
  const codes = new Set([
    ...schemes.map((scheme) => String(scheme.scheme_code)),
    ...subschemes.map((subscheme) => String(subscheme.scheme_code)),
    ...sourceSchemeRows.map((row) => String(row.scheme_code)),
  ]);

  return [...codes]
    .sort((left, right) => Number(left) - Number(right) || left.localeCompare(right))
    .map((code) => {
      const scheme = schemeByCode.get(code);
      return {
        scheme_code: code,
        scheme_desc: scheme?.scheme_desc || null,
        filter_label: scheme
          ? `${scheme.scheme_desc} (Code ${code})`
          : `Unmatched source scheme code ${code}`,
      };
    });
}
