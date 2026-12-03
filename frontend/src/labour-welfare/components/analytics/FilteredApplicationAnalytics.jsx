import { useEffect, useMemo, useRef, useState } from "react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  Search,
  X,
  Filter,
  RefreshCw,
} from "lucide-react";

import {
  getFilteredApplicationAnalytics,
  getDashboardSummary,
  getAllSchemes,
  getAllSubSchemes,
  getSchemeDistribution,
  getDistrictDistribution,
  getRegistrationYearDistribution,
  getBenefitStatusDistribution,
} from "../../services/dashboardService";
import { compactRecordFilters, createEmptyRecordFilters, createSchemeFilterOptions } from "../../utils/recordFilters";
import RetryMessage from "../RetryMessage";

// ======================================
// REUSABLE SEARCHABLE FILTER
// ======================================

function SearchableFilter({
  label,
  name,
  value,
  options,
  onChange,
  disabled = false,
  placeholder = "Search...",
}) {
  const [search, setSearch] = useState("");

  const filteredOptions = options.filter((item) =>
    String(item.label)
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="filter-field">
      <label htmlFor={`${name}-search`}>{label}</label>

      <div className="searchable-filter">

        <div className="filter-search-box">
          <Search size={16} aria-hidden="true" />

          <input
            id={`${name}-search`}
            type="text"
            placeholder={placeholder}
            aria-label={`Search ${label} options`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            disabled={disabled}
          />
        </div>

        <select
          id={name}
          name={name}
          value={value}
          onChange={onChange}
          aria-label={`Select ${label}`}
          disabled={disabled}
        >
          <option value="">All {label}</option>

          {filteredOptions.map((item) => (
            <option
              key={item.value}
              value={item.value}
            >
              {item.label}
            </option>
          ))}
        </select>

      </div>
    </div>
  );
}

// ======================================
// ANALYTICS CHART
// ======================================

function AnalyticsChart({
  title,
  description,
  data,
  labelKey,
  color,
}) {
  const chartData = (data || []).map((item) => ({
    ...item,
    chart_label: String(item[labelKey] ?? "Unknown"),
  }));

  return (
    <div className="analytics-card">

      <div className="analytics-card-header">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>

      {chartData.length > 0 ? (
        <ResponsiveContainer width="100%" height={320}>
          <BarChart accessibilityLayer
            data={chartData}
            margin={{
              top: 15,
              right: 20,
              left: 10,
              bottom: 25,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="chart_label"
              tick={{ fontSize: 11 }}
              angle={-25}
              textAnchor="end"
              interval={0}
            />

            <YAxis />

            <Tooltip
              formatter={(value) => [
                Number(value).toLocaleString("en-IN"),
                "Applications",
              ]}
            />

            <Bar
              dataKey="total_applications"
              fill={color}
              radius={[5, 5, 0, 0]}
            />

          </BarChart>
        </ResponsiveContainer>
      ) : (
        <p>
          No chart groups meet the minimum display threshold.
        </p>
      )}

    </div>
  );
}

// ======================================
// MAIN FILTERED ANALYTICS COMPONENT
// ======================================

function FilteredApplicationAnalytics() {

  // Filter options
  const [schemeFilterOptions, setSchemeFilterOptions] = useState([]);
  const [subSchemes, setSubSchemes] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [years, setYears] = useState([]);
  const [statuses, setStatuses] = useState([]);

  // Overall dashboard summary
  const [overallApplications, setOverallApplications] =
    useState(null);

  // Selected filters
  const emptyFilters = createEmptyRecordFilters();

  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] =
    useState(emptyFilters);
  const [filterResetKey, setFilterResetKey] = useState(0);

  // Analytics
  const [analytics, setAnalytics] = useState(null);

  // Loading and error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);
  const [retryKey, setRetryKey] = useState(0);

  // ======================================
  // LOAD INITIAL DATA
  // ======================================

  useEffect(() => {

    const loadInitialData = async () => {

      try {
        setLoading(true);
        setError("");

        const results = await Promise.allSettled([
          getAllSchemes(), getAllSubSchemes(), getSchemeDistribution(),
          getDistrictDistribution(), getRegistrationYearDistribution(),
          getBenefitStatusDistribution(), getFilteredApplicationAnalytics(),
          getDashboardSummary(),
        ]);
        const [
          schemesResponse,
          subSchemesResponse,
          schemeDistributionResponse,
          districtsResponse,
          yearsResponse,
          statusesResponse,
          analyticsResponse,
          summaryResponse,
        ] = results.map((result) => result.status === "fulfilled" ? result.value : null);
        if (subSchemesResponse) setSubSchemes(subSchemesResponse);
        if (schemesResponse && subSchemesResponse && schemeDistributionResponse) setSchemeFilterOptions(createSchemeFilterOptions(schemesResponse, subSchemesResponse, schemeDistributionResponse.data.scheme_distribution || []));
        if (districtsResponse) setDistricts(districtsResponse.data.district_distribution || []);
        if (yearsResponse) setYears(yearsResponse.data.year_distribution || []);
        if (statusesResponse) setStatuses(statusesResponse.data.status_distribution || []);
        if (analyticsResponse) setAnalytics(analyticsResponse.data);
        if (summaryResponse) setOverallApplications(summaryResponse.data.total_applications);
        const names = ["scheme lookup", "subscheme lookup", "scheme counts", "district options", "year options", "status options", "filtered analytics", "overall total"];
        const failed = results.flatMap((result, index) => {
          if (result.status === "fulfilled") return [];
          console.error(`Filtered analytics ${names[index]} API Error:`, result.reason);
          return [names[index]];
        });
        setError(failed.length ? `Some application analytics could not be loaded: ${failed.join(", ")}.` : "");

      } finally {

        setLoading(false);

      }
    };

    loadInitialData();

  }, [retryKey]);

  // ======================================
  // SEARCHABLE FILTER OPTIONS
  // ======================================

  const schemeOptions = useMemo(
    () =>
      schemeFilterOptions.map((item) => ({
        value: item.scheme_code,
        label: item.filter_label,
      })),
    [schemeFilterOptions]
  );

  const availableSubSchemes = useMemo(() => {

    if (!filters.scheme_code) return [];

    return subSchemes.filter(
      (item) =>
        String(item.scheme_code) ===
        String(filters.scheme_code)
    );

  }, [filters.scheme_code, subSchemes]);

  const subschemeOptions = useMemo(
    () =>
      availableSubSchemes.map((item) => ({
        value: String(item.subscheme_code),
        label:
          `${item.subscheme_desc} ` +
          `(Code ${item.subscheme_code})`,
      })),
    [availableSubSchemes]
  );

  const districtOptions = useMemo(
    () =>
      districts.map((item) => ({
        value: String(item.distcode),
        label: `District code ${item.distcode}`,
      })),
    [districts]
  );

  const yearOptions = useMemo(
    () =>
      years.map((item) => ({
        value: String(item.reg_year),
        label: String(item.reg_year),
      })),
    [years]
  );

  const statusOptions = useMemo(
    () =>
      statuses.map((item) => ({
        value: String(item.benefit_status),
        label: `Benefit status code ${item.benefit_status}`,
      })),
    [statuses]
  );

  // ======================================
  // LOAD FILTERED ANALYTICS
  // ======================================

  const loadAnalytics = async (selectedFilters = {}) => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError("");

    try {

      const response =
        await getFilteredApplicationAnalytics(
          compactRecordFilters(selectedFilters)
        );
      if (requestId !== requestSequence.current) return;
      setAnalytics(response.data);
      setAppliedFilters(selectedFilters);

    } catch (err) {

      if (requestId !== requestSequence.current) return;
      console.error("Filtered analytics error:", err);

      setError(
        "Unable to load filtered application analytics."
      );

    } finally {

      if (requestId === requestSequence.current) setLoading(false);

    }
  };

  // ======================================
  // HANDLE FILTER CHANGES
  // ======================================

  const handleChange = (event) => {

    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,

      [name]: value,

      ...(name === "scheme_code"
        ? { subscheme_code: "" }
        : {}),
    }));

  };

  // ======================================
  // APPLY FILTERS
  // ======================================

  const handleApply = () => {

    const selectedFilters = compactRecordFilters(filters);

    loadAnalytics(selectedFilters);

  };

  // ======================================
  // CLEAR ALL FILTERS
  // ======================================

  const handleClear = () => {

    setFilters(emptyFilters);
    setFilterResetKey((current) => current + 1);

    loadAnalytics();

  };

  // ======================================
  // REMOVE INDIVIDUAL FILTER
  // ======================================

  const handleRemoveFilter = (filterName) => {

    const updatedFilters = {
      ...appliedFilters,
      [filterName]: "",
    };

    if (filterName === "scheme_code") {
      updatedFilters.subscheme_code = "";
    }

    setFilters(updatedFilters);
    const selectedFilters = compactRecordFilters(updatedFilters);

    loadAnalytics(selectedFilters);

  };

  // ======================================
  // APPLIED FILTER LABELS
  // ======================================

  const getFilterLabel = (name, value) => {

    switch (name) {

      case "scheme_code": {
        const item = schemeFilterOptions.find(
          (scheme) => String(scheme.scheme_code) === String(value)
        );

        return item?.scheme_desc
          ? `Scheme: ${item.scheme_desc}`
          : `Scheme: ${item?.filter_label || `Source code ${value}`}`;
      }

      case "subscheme_code": {
        const item = subSchemes.find(
          (subscheme) =>
            String(subscheme.scheme_code) ===
              String(appliedFilters.scheme_code) &&
            String(subscheme.subscheme_code) ===
              String(value)
        );

        return item
          ? `Subscheme: ${item.subscheme_desc}`
          : `Subscheme: ${value}`;
      }

      case "distcode":
        return `District code: ${value}`;

      case "reg_year":
        return `Year: ${value}`;

      case "benefit_status":
        return `Benefit status code: ${value}`;

      default:
        return "";
    }
  };

  const activeFilters = Object.entries(appliedFilters)
    .filter(([, value]) => value !== "");

  const hasPendingFilters = JSON.stringify(compactRecordFilters(filters)) !==
    JSON.stringify(compactRecordFilters(appliedFilters));

  // ======================================
  // APPLICATION COMPARISON
  // ======================================

  const matchingApplications = analytics?.total_applications ?? null;

  const matchingPercentage =
    overallApplications != null && overallApplications > 0 && matchingApplications != null
      ? (matchingApplications / overallApplications) * 100
      : null;

  const applicationsOutsideFilters = overallApplications != null && matchingApplications != null
    ? Math.max(overallApplications - matchingApplications, 0)
    : null;

  // ======================================
  // RENDER
  // ======================================

  return (

    <section className="analytics-section">

      <div className="section-heading">

        <h2>Interactive Application Analytics</h2>

        <span>
          Explore application data using multiple filters
        </span>

      </div>

      {/* FILTER PANEL */}

      <div className="analytics-card">

        <div className="analytics-card-header">

          <h3>Advanced Application Filters</h3>

          <p>
            Search and combine filters to explore application records.
          </p>

        </div>

        <div className="application-filter-grid">

          <SearchableFilter
            key={`scheme-${filterResetKey}`}
            label="Scheme"
            name="scheme_code"
            value={filters.scheme_code}
            options={schemeOptions}
            onChange={handleChange}
            placeholder="Search scheme..."
          />

          <SearchableFilter
            key={`subscheme-${filterResetKey}`}
            label="Subscheme"
            name="subscheme_code"
            value={filters.subscheme_code}
            options={subschemeOptions}
            onChange={handleChange}
            disabled={!filters.scheme_code}
            placeholder="Search subscheme..."
          />

          <SearchableFilter
            key={`district-${filterResetKey}`}
            label="District"
            name="distcode"
            value={filters.distcode}
            options={districtOptions}
            onChange={handleChange}
            placeholder="Search district code..."
          />

          <SearchableFilter
            key={`year-${filterResetKey}`}
            label="Registration Year"
            name="reg_year"
            value={filters.reg_year}
            options={yearOptions}
            onChange={handleChange}
            placeholder="Search year..."
          />

          <SearchableFilter
            key={`status-${filterResetKey}`}
            label="Benefit status code"
            name="benefit_status"
            value={filters.benefit_status}
            options={statusOptions}
            onChange={handleChange}
            placeholder="Search status code..."
          />

        </div>

        {/* FILTER ACTIONS */}

        <div className="filter-actions">

          <button
            type="button"
            className="filter-apply-button"
            onClick={handleApply}
            disabled={loading}
          >
            <Filter size={15} />
            Apply Filters
          </button>

          <button
            type="button"
            className="filter-clear-button"
            onClick={handleClear}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Clear All Filters
          </button>

        </div>

        {hasPendingFilters && (
          <p className="filter-pending-note" role="status">
            Filter selections changed. Apply filters to refresh the displayed results.
          </p>
        )}

      </div>

      {/* ERROR */}

      {error && <RetryMessage message={error} onRetry={() => analytics ? loadAnalytics(compactRecordFilters(appliedFilters)) : setRetryKey((key) => key + 1)} />}

      {/* APPLIED FILTER SUMMARY */}

      {activeFilters.length > 0 && (

        <div className="analytics-card applied-filters-card">

          <div className="analytics-card-header">

            <h3>Applied Filters</h3>

            <p>
              Remove individual filters or clear all selections.
            </p>

          </div>

          <div className="applied-filter-list">

            {activeFilters.map(([name, value]) => (

              <div
                className="applied-filter-chip"
                key={name}
              >

                <span>
                  {getFilterLabel(name, value)}
                </span>

                <button
                  type="button"
                  onClick={() => handleRemoveFilter(name)}
                  disabled={loading}
                  aria-label={`Remove ${name} filter`}
                >
                  <X size={14} />
                </button>

              </div>

            ))}

          </div>

        </div>

      )}

      {/* ANALYTICS RESULTS */}

      {loading ? (

        <div className="analytics-card">

          <p>Loading application analytics...</p>

        </div>

      ) : (

        analytics && (

          <>

            {/* APPLICATION COMPARISON */}

            <div className="filtered-results-grid">

              <div className="analytics-card filtered-result-card">

                <span>Overall Applications</span>

                <h2>
                  {overallApplications == null ? "Suppressed" : overallApplications.toLocaleString("en-IN")}
                </h2>

                <p>Total records in the dataset</p>

              </div>

              <div className="analytics-card filtered-result-card">

                <span>Matching Applications</span>

                <h2>
                  {matchingApplications == null ? "Suppressed (<20)" : matchingApplications.toLocaleString("en-IN")}
                </h2>

                <p>
                  Applications matching the applied filters
                </p>

              </div>

              <div className="analytics-card filtered-result-card">

                <span>Matching Application Share</span>

                <h2>
                  {matchingPercentage == null ? "Suppressed" : `${matchingPercentage.toFixed(2)}%`}
                </h2>

                <p>
                  Share of overall applications matching the filters
                </p>

              </div>

            </div>

            {/* APPLICATIONS OUTSIDE FILTERS */}

            <div className="analytics-card">

              <div className="analytics-card-header">

                <h3>Application Comparison</h3>

                <p>
                  Comparison of matching and remaining applications.
                </p>

              </div>

              <div className="application-comparison-grid">

                <div>
                  <span>Matching Applications</span>

                  <strong>
                    {matchingApplications == null ? "Suppressed (<20)" : matchingApplications.toLocaleString("en-IN")}
                  </strong>
                </div>

                <div>
                  <span>Applications Outside Filters</span>

                  <strong>
                    {applicationsOutsideFilters == null ? "Suppressed" : applicationsOutsideFilters.toLocaleString("en-IN")}
                  </strong>
                </div>

              </div>

              <div className="comparison-progress">

                <div
                  className="comparison-progress-fill"
                  style={{
                    width: `${matchingPercentage == null ? 0 : Math.min(matchingPercentage, 100)}%`,
                  }}
                />

              </div>

              <p className="comparison-caption">
                {matchingPercentage == null
                  ? "The matching share is suppressed because a cohort is below 20 records."
                  : `${matchingPercentage.toFixed(2)}% of all applications match the selected filters.`}
              </p>

            </div>

            {/* FILTERED CHARTS */}

            <div className="analytics-grid">

              <AnalyticsChart
                title="Scheme Distribution"
                description="Applications grouped by scheme code"
                data={analytics.scheme_distribution}
                labelKey="scheme_code"
                color="#4b2e83"
              />

              <AnalyticsChart
                title="District Distribution"
                description="Applications grouped by district code"
                data={analytics.district_distribution}
                labelKey="distcode"
                color="#269b91"
              />

              <AnalyticsChart
                title="Registration Year Distribution"
                description="Applications grouped by registration year"
                data={analytics.registration_year_distribution}
                labelKey="reg_year"
                color="#5684c7"
              />

              <AnalyticsChart
                title="Benefit Status Distribution"
                description="Applications grouped by benefit status code"
                data={analytics.benefit_status_distribution}
                labelKey="benefit_status"
                color="#d18b42"
              />

            </div>

            {/* PRIVACY NOTE */}

            <div className="analytics-card">

              <p>
                Chart categories with fewer than 20 records are
                excluded from grouped distributions to reduce
                exposure of small groups. The matching application
                total represents the complete filtered record count.
              </p>

            </div>

          </>

        )

      )}

    </section>

  );

}

export default FilteredApplicationAnalytics;
