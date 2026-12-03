import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import PageHeading from "../components/PageHeading";
import RetryMessage from "../components/RetryMessage";
import { compactRecordFilters, createEmptyRecordFilters, createSchemeFilterOptions, RECORD_FILTER_FIELDS } from "../utils/recordFilters";
import {
  getAllSchemes,
  getAllSubSchemes,
  getBenefitStatusDistribution,
  getDistrictDistribution,
  getRegistrationYearDistribution,
  getSchemeDistribution,
  getWorkerRecords,
} from "../services/dashboardService";

const safeRecordFields = [
  "scheme_code",
  "subscheme_code",
  "distcode",
  "reg_year",
  "benefit_status",
  "applied_date",
  "approved_date",
];

function formatDate(value) {
  if (!value) return "Not recorded";
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(parsed);
}

function Applications() {
  const [recordsPage, setRecordsPage] = useState(null);
  const [lookups, setLookups] = useState({ schemes: [], schemeFilterOptions: [], subschemes: [], districts: [], years: [], statuses: [] });
  const [filters, setFilters] = useState(() => createEmptyRecordFilters());
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const requestKey = JSON.stringify({ filters, search, page, recordsRetryKey });
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const loading = loadedRequestKey !== requestKey;
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [lookupRetryKey, setLookupRetryKey] = useState(0);
  const [recordsRetryKey, setRecordsRetryKey] = useState(0);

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
      const [schemes, subschemes, schemeDistribution, districts, years, statuses] = results.map((result) => result.status === "fulfilled" ? result.value : null);
      const safeSchemes = schemes || [];
      const safeSubschemes = subschemes || [];
      setLookups({
        schemes: safeSchemes,
        schemeFilterOptions: createSchemeFilterOptions(
          safeSchemes,
          safeSubschemes,
          schemeDistribution?.data.scheme_distribution || []
        ),
        subschemes: safeSubschemes,
        districts: districts?.data.district_distribution || [],
        years: years?.data.year_distribution || [],
        statuses: statuses?.data.status_distribution || [],
      });
      const labels = ["scheme", "subscheme", "scheme count", "district", "registration year", "benefit status"];
      const failed = results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [];
        console.error(`Application ${labels[index]} option API Error:`, result.reason);
        return [labels[index]];
      });
      setLookupError(failed.length ? `Some filter choices could not be loaded: ${failed.join(", ")}.` : "");
    });
    return () => { active = false; };
  }, [lookupRetryKey]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    const { filters: currentFilters, search: currentSearch, page: currentPage } = JSON.parse(requestKey);
    const requestFilters = {
      ...compactRecordFilters(currentFilters),
      ...(currentSearch ? { search: currentSearch } : {}),
      page: currentPage,
    };

    getWorkerRecords(requestFilters).then((response) => {
      if (!active) return;
      setRecordsPage(response.data);
    }).catch((err) => {
      if (!active) return;
      setRecordsPage(null);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setAccessDenied(true);
        return;
      }
      console.error("Worker records API Error:", err);
      setError("Application records could not be loaded. Check the backend connection and try again.");
    }).finally(() => {
      if (active) setLoadedRequestKey(requestKey);
    });

    return () => { active = false; };
  }, [requestKey, recordsRetryKey]);

  const schemeNames = useMemo(
    () => new Map(lookups.schemes.map((scheme) => [String(scheme.scheme_code), scheme.scheme_desc])),
    [lookups.schemes]
  );
  const subschemeNames = useMemo(
    () => new Map(lookups.subschemes.map((item) => [`${item.scheme_code}/${item.subscheme_code}`, item.subscheme_desc])),
    [lookups.subschemes]
  );
  const visibleSubschemes = useMemo(() => (
    filters.scheme_code
      ? lookups.subschemes.filter((item) => String(item.scheme_code) === filters.scheme_code)
      : lookups.subschemes
  ), [filters.scheme_code, lookups.subschemes]);

  const updateFilter = (name, value) => {
    setError("");
    setAccessDenied(false);
    if (name === RECORD_FILTER_FIELDS.subscheme && value) {
      const [schemeCode, subschemeCode] = value.split("/");
      setFilters((current) => ({
        ...current,
        [RECORD_FILTER_FIELDS.scheme]: schemeCode,
        [RECORD_FILTER_FIELDS.subscheme]: subschemeCode,
      }));
      setPage(1);
      return;
    }
    setFilters((current) => ({
      ...current,
      [name]: value,
      ...(name === RECORD_FILTER_FIELDS.scheme ? { [RECORD_FILTER_FIELDS.subscheme]: "" } : {}),
    }));
    setPage(1);
  };

  const resetFilters = () => {
    setError("");
    setAccessDenied(false);
    setFilters(createEmptyRecordFilters());
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="dashboard-content">
      <PageHeading
        title="Applications"
        description="Search and filter application records using approved scheme, district, date, and status fields"
      />

      {accessDenied ? (
        <section className="application-access-card" role="alert">
          <h2>Admin sign-in required</h2>
          <p>Application records are available only to users signed in to Django with staff or administrator access.</p>
          <a href="/admin/login/?next=/admin/" target="_blank" rel="noreferrer">Sign in through Django admin</a>
          <p className="application-access-help">After signing in, return to this page and reload it. The Django admin login form handles its own CSRF token; the application API uses the authenticated session cookie.</p>
        </section>
      ) : (
        <>
          <section className="application-record-filters" aria-label="Application filters">
            <div className="application-record-search">
              <label htmlFor="application-search">Search application records</label>
              <div className="application-search-input">
                <Search size={17} aria-hidden="true" />
                <input
                  id="application-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => {
                    setError("");
                    setAccessDenied(false);
                    setSearchInput(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search code, district, year, status, or date"
                />
              </div>
              <small>Search matches exact numeric codes and years, or dates as YYYY, YYYY-MM, or YYYY-MM-DD. Sensitive identifiers are not searchable.</small>
            </div>

            <div className="application-record-filter-grid">
              <label className="filter-field" htmlFor="application-scheme">
                <span>Scheme</span>
                <select id="application-scheme" value={filters.scheme_code} onChange={(event) => updateFilter("scheme_code", event.target.value)}>
                  <option value="">All schemes</option>
                  {lookups.schemeFilterOptions.map((scheme) => <option key={scheme.scheme_code} value={scheme.scheme_code}>{scheme.filter_label}</option>)}
                </select>
              </label>
              <label className="filter-field" htmlFor="application-subscheme">
                <span>Subscheme</span>
                <select id="application-subscheme" value={filters.subscheme_code ? `${filters.scheme_code}/${filters.subscheme_code}` : ""} onChange={(event) => updateFilter("subscheme_code", event.target.value)}>
                  <option value="">All subschemes</option>
                  {visibleSubschemes.map((item) => <option key={`${item.scheme_code}-${item.subscheme_code}`} value={`${item.scheme_code}/${item.subscheme_code}`}>{item.subscheme_desc} (Scheme {item.scheme_code}, code {item.subscheme_code})</option>)}
                </select>
              </label>
              <label className="filter-field" htmlFor="application-district">
                <span>District code</span>
                <select id="application-district" value={filters.distcode} onChange={(event) => updateFilter("distcode", event.target.value)}>
                  <option value="">All districts</option>
                  {lookups.districts.map((item) => <option key={item.distcode} value={item.distcode}>District code {item.distcode}</option>)}
                </select>
              </label>
              <label className="filter-field" htmlFor="application-year">
                <span>Registration year</span>
                <select id="application-year" value={filters.reg_year} onChange={(event) => updateFilter("reg_year", event.target.value)}>
                  <option value="">All years</option>
                  {lookups.years.map((item) => <option key={item.reg_year} value={item.reg_year}>{item.reg_year}</option>)}
                </select>
              </label>
              <label className="filter-field" htmlFor="application-benefit-status">
                <span>Benefit status code</span>
                <select id="application-benefit-status" value={filters.benefit_status} onChange={(event) => updateFilter("benefit_status", event.target.value)}>
                  <option value="">All status codes</option>
                  {lookups.statuses.map((item) => <option key={item.benefit_status} value={item.benefit_status}>Benefit status code {item.benefit_status}</option>)}
                </select>
              </label>
            </div>
            <div className="application-record-filter-footer">
              {lookupError && <RetryMessage message={lookupError} role="status" retryLabel="Retry filter options" onRetry={() => setLookupRetryKey((key) => key + 1)} />}
              <button type="button" className="filter-clear-button" onClick={resetFilters}>Clear filters</button>
            </div>
          </section>

          {error && <RetryMessage message={error} onRetry={() => { setError(""); setRecordsRetryKey((key) => key + 1); }} />}
          <section className="application-record-results" aria-label="Application records">
            <div className="application-record-results-heading">
              <div>
                <h2>Application records</h2>
                {recordsPage && <p>{Number(recordsPage.count || 0).toLocaleString("en-IN")} records match these criteria</p>}
              </div>
            </div>

            {loading ? (
              <div className="analytics-loading" role="status" aria-live="polite">Loading application records...</div>
            ) : recordsPage?.results?.length ? (
              <>
                <div className="application-record-table-wrap">
                  <table className="application-record-table">
                    <thead>
                      <tr>
                        <th scope="col">Scheme</th>
                        <th scope="col">Subscheme</th>
                        <th scope="col">District</th>
                        <th scope="col">Registration year</th>
                        <th scope="col">Benefit status</th>
                        <th scope="col">Applied date</th>
                        <th scope="col">Approved date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recordsPage.results.map((record, index) => {
                        const safeRecord = Object.fromEntries(safeRecordFields.map((field) => [field, record[field]]));
                        const key = `${safeRecord.scheme_code}-${safeRecord.subscheme_code}-${safeRecord.reg_year}-${safeRecord.distcode}-${index}`;
                        const schemeLabel = schemeNames.get(String(safeRecord.scheme_code));
                        const subschemeLabel = subschemeNames.get(`${safeRecord.scheme_code}/${safeRecord.subscheme_code}`);
                        return (
                          <tr key={key}>
                            <td>{schemeLabel || `Scheme code ${safeRecord.scheme_code}`}<small>Code {safeRecord.scheme_code}</small></td>
                            <td>{subschemeLabel || `Subscheme code ${safeRecord.subscheme_code}`}<small>Code {safeRecord.subscheme_code}</small></td>
                            <td>{safeRecord.distcode == null ? "Not recorded" : `District code ${safeRecord.distcode}`}</td>
                            <td>{safeRecord.reg_year ?? "Not recorded"}</td>
                            <td>{safeRecord.benefit_status == null ? "Not recorded" : `Benefit status code ${safeRecord.benefit_status}`}</td>
                            <td>{formatDate(safeRecord.applied_date)}</td>
                            <td>{formatDate(safeRecord.approved_date)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <nav className="application-pagination" aria-label="Application results pages">
                  <button type="button" disabled={!recordsPage.previous || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                    <ChevronLeft size={17} /> Previous
                  </button>
                  <span>Page {page} · {Number(recordsPage.count || 0).toLocaleString("en-IN")} total records</span>
                  <button type="button" disabled={!recordsPage.next || loading} onClick={() => setPage((current) => current + 1)}>
                    Next <ChevronRight size={17} />
                  </button>
                </nav>
              </>
            ) : (
              !loading && <p className="scheme-empty-state">No application records match these search terms and filters.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default Applications;
