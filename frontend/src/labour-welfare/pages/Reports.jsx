import { useEffect, useMemo, useState } from "react";
import PageHeading from "../components/PageHeading";
import RetryMessage from "../components/RetryMessage";
import AmountSummary from "../components/analytics/AmountSummary";
import DateAnalytics from "../components/analytics/DateAnalytics";
import DistrictAmountDistributionChart from "../components/analytics/DistrictAmountDistributionChart";
import SchemeAmountDistributionChart from "../components/analytics/SchemeAmountDistributionChart";
import {
  compactRecordFilters,
  createSchemeFilterOptions,
  createEmptyRecordFilters,
  formatRecordFilterSummary,
  RECORD_FILTER_FIELDS,
  RECORD_FILTER_LABELS,
  RECORD_FILTER_ORDER,
} from "../utils/recordFilters";
import {
  getAmountSummary,
  getAllSchemes,
  getAllSubSchemes,
  getBenefitStatusDistribution,
  getDateAnalytics,
  getDistrictAmountDistribution,
  getDistrictDistribution,
  getFilteredApplicationAnalytics,
  getRegistrationYearDistribution,
  getSchemeAmountDistribution,
  getSchemeDistribution,
} from "../services/dashboardService";

const FILTER_FIELDS = RECORD_FILTER_ORDER.map((key) => ({ key, label: RECORD_FILTER_LABELS[key] }));

const REPORT_DEFINITIONS = [
  {
    key: "scheme",
    title: "Scheme aggregate",
    description: "Application record counts grouped by raw scheme code.",
    columns: ["Scheme", "Scheme code", "Application records"],
  },
  {
    key: "district",
    title: "District aggregate",
    description: "Application record counts grouped by raw district code.",
    columns: ["District code", "Application records"],
  },
  {
    key: "year",
    title: "Registration-year aggregate",
    description: "Application record counts grouped by recorded registration year.",
    columns: ["Registration year", "Application records"],
  },
  {
    key: "status",
    title: "Benefit-status aggregate",
    description: "Application record counts grouped by raw benefit-status code.",
    columns: ["Benefit status code", "Application records"],
  },
];

const EMPTY_FILTERS = createEmptyRecordFilters();

const formatCount = (value) => Number(value || 0).toLocaleString("en-IN");

function cleanFilters(filters) {
  return compactRecordFilters(filters);
}

function makeReportRows(data, schemes) {
  const schemeNames = new Map(schemes.map((scheme) => [String(scheme.scheme_code), scheme.scheme_desc]));
  return {
    scheme: (data.scheme_distribution || []).map((item) => [
      schemeNames.get(String(item.scheme_code)) || `Scheme code ${item.scheme_code}`,
      item.scheme_code,
      item.total_applications,
    ]),
    district: (data.district_distribution || []).map((item) => [
      item.distcode ?? "Code not recorded",
      item.total_applications,
    ]),
    year: (data.registration_year_distribution || []).map((item) => [
      item.reg_year ?? "Not recorded",
      item.total_applications,
    ]),
    status: (data.benefit_status_distribution || []).map((item) => [
      item.benefit_status ?? "Code not recorded",
      item.total_applications,
    ]),
  };
}

function escapeCsv(value) {
  let safeValue = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(safeValue)) safeValue = `'${safeValue}`;
  return `"${safeValue.replaceAll('"', '""')}"`;
}

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function saveBlob(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function buildCsv(report, rows, appliedFilters) {
  const generatedAt = new Date().toLocaleString("en-IN");
  const filterNote = FILTER_FIELDS
    .filter(({ key }) => appliedFilters[key])
    .map(({ key, label }) => `${label}: ${appliedFilters[key]}`)
    .join("; ") || "Filters: none";
  const lines = [
    [report.title],
    ["Generated", generatedAt],
    [filterNote],
    ["Privacy note", "Grouped categories with fewer than 20 records are suppressed by the API."],
    ["Data note", "Raw source codes are retained; no individual worker records are included."],
    [],
    report.columns,
    ...rows,
  ];
  return `\uFEFF${lines.map((line) => line.map(escapeCsv).join(",")).join("\r\n")}`;
}

function buildExcelXml(report, rows, appliedFilters) {
  const filterNote = FILTER_FIELDS
    .filter(({ key }) => appliedFilters[key])
    .map(({ key, label }) => `${label}: ${appliedFilters[key]}`)
    .join("; ") || "Filters: none";
  const worksheetRows = [
    [report.title],
    [filterNote],
    ["Privacy note", "Grouped categories with fewer than 20 records are suppressed by the API."],
    ["Data note", "Raw source codes are retained; no individual worker records are included."],
    [],
    report.columns,
    ...rows,
  ];
  const xmlRows = worksheetRows.map((row) => `<Row>${row.map((value) => {
    const type = typeof value === "number" && Number.isFinite(value) ? "Number" : "String";
    return `<Cell><Data ss:Type="${type}">${escapeXml(value)}</Data></Cell>`;
  }).join("")}</Row>`).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${escapeXml(report.key)}"><Table>${xmlRows}</Table></Worksheet>
</Workbook>`;
}

function Reports() {
  const [options, setOptions] = useState({ schemes: [], schemeFilterOptions: [], subschemes: [], districts: [], years: [], statuses: [] });
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState({});
  const [reportData, setReportData] = useState(null);
  const [reportDataKey, setReportDataKey] = useState("");
  const [supportingData, setSupportingData] = useState(null);
  const [loadedFiltersKey, setLoadedFiltersKey] = useState("");
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [supportingError, setSupportingError] = useState("");
  const [error, setError] = useState("");
  const [optionsRetryKey, setOptionsRetryKey] = useState(0);
  const [supportingRetryKey, setSupportingRetryKey] = useState(0);
  const [reportRetryKey, setReportRetryKey] = useState(0);
  const [reportRetrying, setReportRetrying] = useState(true);

  const filtersKey = JSON.stringify(appliedFilters);
  const reportLoading = loadedFiltersKey !== filtersKey || reportRetrying;
  const hasPendingFilters = JSON.stringify(cleanFilters(draftFilters)) !== filtersKey;

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getAllSchemes(),
      getAllSubSchemes(),
      getSchemeDistribution(),
      getDistrictDistribution(),
      getRegistrationYearDistribution(),
      getBenefitStatusDistribution(),
    ]).then((results) => {
      if (!active) return;
      const values = results.map((result) => result.status === "fulfilled" ? result.value : null);
      const schemes = values[0] || [];
      const subschemes = values[1] || [];
      const schemeRows = values[2]?.data.scheme_distribution || [];
      setOptions({
        schemes,
        schemeFilterOptions: createSchemeFilterOptions(schemes, subschemes, schemeRows),
        subschemes,
        districts: values[3]?.data.district_distribution || [],
        years: values[4]?.data.year_distribution || [],
        statuses: values[5]?.data.status_distribution || [],
      });
      const names = ["scheme list", "subscheme list", "scheme counts", "district options", "year options", "status options"];
      const failed = results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [];
        console.error(`Report ${names[index]} API Error:`, result.reason);
        return [names[index]];
      });
      setOptionsError(failed.length ? `Some report filter options could not be loaded: ${failed.join(", ")}.` : "");
    }).finally(() => {
      if (active) setOptionsLoading(false);
    });
    return () => { active = false; };
  }, [optionsRetryKey]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getDateAnalytics(),
      getAmountSummary(),
      getSchemeAmountDistribution(),
      getDistrictAmountDistribution(),
    ]).then((results) => {
      if (!active) return;
      const data = results.map((result) => result.status === "fulfilled" ? result.value.data : null);
      setSupportingData({
        dates: data[0],
        amounts: data[1]?.amount_summary || null,
        schemes: data[2]?.scheme_amount_distribution || null,
        districts: data[3]?.district_amount_distribution || null,
      });
      const names = ["date coverage", "amount summary", "scheme amounts", "district amounts"];
      const failed = results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [];
        console.error(`Reports ${names[index]} API Error:`, result.reason);
        return [names[index]];
      });
      setSupportingError(failed.length ? `Some overall summaries could not be loaded: ${failed.join(", ")}.` : "");
    });
    return () => { active = false; };
  }, [supportingRetryKey]);

  useEffect(() => {
    let active = true;
    const filters = JSON.parse(filtersKey);
    getFilteredApplicationAnalytics(filters).then((response) => {
      if (!active) return;
      setReportData(response.data);
      setReportDataKey(filtersKey);
      setError("");
    }).catch((err) => {
      console.error("Reports aggregate API Error:", err);
      if (active) setError("Report data could not be loaded. Check the backend connection and try again.");
    }).finally(() => {
      if (active) setLoadedFiltersKey(filtersKey);
      if (active) setReportRetrying(false);
    });
    return () => { active = false; };
  }, [filtersKey, reportRetryKey]);

  const rowsByReport = useMemo(
    () => reportData ? makeReportRows(reportData, options.schemes) : null,
    [options.schemes, reportData]
  );
  const schemeAmountRows = useMemo(() => {
    const names = new Map(options.schemes.map((scheme) => [String(scheme.scheme_code), scheme.scheme_desc]));
    return (supportingData?.schemes || []).map((item) => ({
      ...item,
      scheme_name: names.get(String(item.scheme_code)) || `Scheme code ${item.scheme_code}`,
    }));
  }, [options.schemes, supportingData]);

  const setFilter = (key, value) => {
    if (key === RECORD_FILTER_FIELDS.scheme) {
      setDraftFilters((current) => ({
        ...current,
        [RECORD_FILTER_FIELDS.scheme]: value,
        [RECORD_FILTER_FIELDS.subscheme]: "",
      }));
      return;
    }
    if (key === RECORD_FILTER_FIELDS.subscheme && value) {
      const [schemeCode, subschemeCode] = value.split("/");
      setDraftFilters((current) => ({
        ...current,
        [RECORD_FILTER_FIELDS.scheme]: schemeCode,
        [RECORD_FILTER_FIELDS.subscheme]: subschemeCode,
      }));
      return;
    }
    setDraftFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = (event) => {
    event.preventDefault();
    setError("");
    setAppliedFilters(cleanFilters(draftFilters));
  };

  const clearFilters = () => {
    setDraftFilters(createEmptyRecordFilters());
    setAppliedFilters({});
    setError("");
  };

  const retryReport = () => {
    setError("");
    setReportRetrying(true);
    setReportRetryKey((key) => key + 1);
  };

  const retryOptions = () => {
    setOptionsError("");
    setOptionsLoading(true);
    setOptionsRetryKey((key) => key + 1);
  };

  const downloadReport = (report, format) => {
    const rows = rowsByReport?.[report.key] || [];
    const timestamp = new Date().toISOString().slice(0, 10);
    const filenameBase = `labour-welfare-${report.key}-${timestamp}`;
    if (format === "csv") {
      saveBlob(buildCsv(report, rows, appliedFilters), "text/csv;charset=utf-8", `${filenameBase}.csv`);
    } else {
      saveBlob(buildExcelXml(report, rows, appliedFilters), "application/vnd.ms-excel;charset=utf-8", `${filenameBase}.xls`);
    }
  };

  const activeFilterSummary = formatRecordFilterSummary(appliedFilters);

  return (
    <div className="dashboard-content reports-page">
      <PageHeading
        title="Reports"
        description="Preview and export privacy-protected aggregate reports from the dashboard data"
      />

      <section className="reports-controls" aria-label="Report filters and export options">
        <form className="reports-filter-form" onSubmit={applyFilters}>
          <div className="reports-filter-heading">
            <div>
              <h2>Report filters</h2>
              <p>Filters apply to the four aggregate previews and their exports below.</p>
            </div>
          </div>
          <div className="reports-filter-grid">
            <label className="filter-field" htmlFor="report-scheme">
              <span>Scheme</span>
              <select id="report-scheme" value={draftFilters.scheme_code} onChange={(event) => setFilter(RECORD_FILTER_FIELDS.scheme, event.target.value)} disabled={optionsLoading}>
                <option value="">All schemes</option>
                {options.schemeFilterOptions.map((scheme) => <option key={scheme.scheme_code} value={scheme.scheme_code}>{scheme.filter_label}</option>)}
              </select>
            </label>
            <label className="filter-field" htmlFor="report-subscheme">
              <span>Subscheme</span>
              <select id="report-subscheme" value={draftFilters.subscheme_code ? `${draftFilters.scheme_code}/${draftFilters.subscheme_code}` : ""} onChange={(event) => setFilter(RECORD_FILTER_FIELDS.subscheme, event.target.value)} disabled={optionsLoading || !draftFilters.scheme_code}>
                <option value="">All subschemes</option>
                {options.subschemes.filter((item) => String(item.scheme_code) === draftFilters.scheme_code).map((item) => (
                  <option key={`${item.scheme_code}-${item.subscheme_code}`} value={`${item.scheme_code}/${item.subscheme_code}`}>
                    {item.subscheme_desc} (Code {item.subscheme_code})
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field" htmlFor="report-district">
              <span>District code</span>
              <select id="report-district" value={draftFilters.distcode} onChange={(event) => setFilter(RECORD_FILTER_FIELDS.district, event.target.value)} disabled={optionsLoading}>
                <option value="">All districts</option>
                {options.districts.filter((item) => item.distcode != null).map((item) => <option key={item.distcode} value={item.distcode}>District code {item.distcode}</option>)}
              </select>
            </label>
            <label className="filter-field" htmlFor="report-year">
              <span>Registration year</span>
              <select id="report-year" value={draftFilters.reg_year} onChange={(event) => setFilter(RECORD_FILTER_FIELDS.registrationYear, event.target.value)} disabled={optionsLoading}>
                <option value="">All years</option>
                {options.years.filter((item) => item.reg_year != null).map((item) => <option key={item.reg_year} value={item.reg_year}>{item.reg_year}</option>)}
              </select>
            </label>
            <label className="filter-field" htmlFor="report-benefit-status">
              <span>Benefit status code</span>
              <select id="report-benefit-status" value={draftFilters.benefit_status} onChange={(event) => setFilter(RECORD_FILTER_FIELDS.benefitStatus, event.target.value)} disabled={optionsLoading}>
                <option value="">All status codes</option>
                {options.statuses.filter((item) => item.benefit_status != null).map((item) => <option key={item.benefit_status} value={item.benefit_status}>Benefit status code {item.benefit_status}</option>)}
              </select>
            </label>
          </div>
          {optionsLoading && <p className="reports-threshold-note" role="status" aria-live="polite">Loading report filter options...</p>}
          {optionsError && <RetryMessage message={optionsError} onRetry={retryOptions} />}
          <div className="reports-filter-actions">
            <button type="submit" className="reports-primary-button" disabled={optionsLoading}>Apply filters</button>
            <button type="button" className="reports-secondary-button" onClick={clearFilters}>Clear filters</button>
          </div>
        </form>
        <div className="reports-export-all">
          <div>
            <h2>Print-ready report</h2>
            <p>Print this report page or choose “Save as PDF” in the browser print dialog.</p>
          </div>
          <button type="button" className="reports-secondary-button" onClick={() => window.print()} disabled={!reportData || reportDataKey !== filtersKey || reportLoading || hasPendingFilters}>Print / Save PDF</button>
        </div>
      </section>

      <div className="reports-data-note" role="note">
        <strong>Privacy and data limits:</strong> the filtered aggregate API suppresses each grouped category with fewer than 20 records. Raw district and benefit-status codes are shown without inferred labels. Additional date and financial summaries below are unfiltered overall summaries; scheme/district amount groups retain their existing 20-record suppression. No worker-level rows, names, contact details, Aadhaar, bank details, or identifiers are requested or exported.
      </div>
      <p className="reports-active-filters" aria-live="polite">
        Report scope: {activeFilterSummary.length ? activeFilterSummary.join(" · ") : "All records"}
      </p>
      {hasPendingFilters && <p className="filter-pending-note" role="status">Filter selections changed. Apply filters to refresh the previews and exports.</p>}

      {error && <RetryMessage message={error} onRetry={retryReport} />}
      {reportLoading && <div className="analytics-loading" role="status">Loading filtered report previews...</div>}

      {!reportLoading && reportData && reportDataKey === filtersKey && rowsByReport && (
        <div className="reports-preview-grid">
          {REPORT_DEFINITIONS.map((report) => {
            const rows = rowsByReport[report.key];
            return (
              <section className="report-preview-card" key={report.key} aria-labelledby={`report-${report.key}-title`}>
                <div className="report-preview-header">
                  <div>
                    <h2 id={`report-${report.key}-title`}>{report.title}</h2>
                    <p>{report.description}</p>
                  </div>
                  <div className="report-export-actions" aria-label={`${report.title} export options`}>
                    <button type="button" onClick={() => downloadReport(report, "csv")} disabled={hasPendingFilters}>CSV</button>
                    <button type="button" onClick={() => downloadReport(report, "excel")} disabled={hasPendingFilters}>Excel (.xls)</button>
                  </div>
                </div>
                {rows.length ? (
                  <div className="report-table-wrap">
                    <table className="report-preview-table">
                      <thead><tr>{report.columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
                      <tbody>{rows.map((row, index) => (
                        <tr key={`${report.key}-${String(row[0])}-${index}`}>
                          {row.map((value, cellIndex) => <td key={`${report.key}-${index}-${cellIndex}`}>{cellIndex === row.length - 1 ? formatCount(value) : value}</td>)}
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : (
                  <p className="report-empty-state">No groups meet the API’s reporting threshold for this filter combination.</p>
                )}
                <p className="report-threshold-note">Categories with fewer than 20 records are omitted by the source report endpoint.</p>
              </section>
            );
          })}
        </div>
      )}

      <section className="reports-supporting-section">
        <div className="section-heading">
          <h2>Date and recorded-amount summaries</h2>
          <span>Overall totals; these summaries do not respond to the report filters above</span>
        </div>
        {supportingError && <RetryMessage message={supportingError} role="status" retryLabel="Retry summaries" onRetry={() => setSupportingRetryKey((key) => key + 1)} />}
        {!supportingData && !supportingError && <div className="analytics-loading" role="status">Loading date and financial summaries...</div>}
        {supportingData && (
          <>
            {supportingData.dates && <section className="analytics-section">
              <DateAnalytics data={supportingData.dates} />
            </section>}
            {supportingData.amounts && <section className="analytics-section">
              <AmountSummary data={supportingData.amounts} />
            </section>}
            {supportingData.schemes && <section className="analytics-section">
              <div className="section-heading"><h3>Scheme-wise recorded amounts</h3><span>Groups under the existing threshold are suppressed</span></div>
              <SchemeAmountDistributionChart data={schemeAmountRows} />
            </section>}
            {supportingData.districts && <section className="analytics-section">
              <div className="section-heading"><h3>District-wise recorded amounts</h3><span>Groups under the existing threshold are suppressed; district labels remain source codes</span></div>
              <DistrictAmountDistributionChart data={supportingData.districts} />
            </section>}
          </>
        )}
      </section>
    </div>
  );
}

export default Reports;
