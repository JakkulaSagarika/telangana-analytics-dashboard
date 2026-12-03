import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  getBenefitStatusAnalysis,
  getAllSchemes,
  getAllSubSchemes,
  getSchemeDistribution,
} from "../../services/dashboardService";
import { compactRecordFilters, createEmptyRecordFilters, createSchemeFilterOptions, formatRecordFilterSummary, RECORD_FILTER_FIELDS } from "../../utils/recordFilters";
import RetryMessage from "../RetryMessage";

const STATUS_COLORS = [
  "#7353ba",
  "#e59b35",
  "#3b82b9",
  "#269b83",
  "#d46b79",
  "#8b79c9",
  "#64748b",
  "#c28a45",
  "#4b9baf",
];

const BENEFIT_STATUS_FILTER_FIELDS = [
  RECORD_FILTER_FIELDS.scheme,
  RECORD_FILTER_FIELDS.registrationYear,
  RECORD_FILTER_FIELDS.benefitStatus,
];

function BenefitStatusAnalysis() {
  const [analytics, setAnalytics] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const [schemeFilterOptions, setSchemeFilterOptions] = useState([]);
  const [filters, setFilters] = useState(() => createEmptyRecordFilters(BENEFIT_STATUS_FILTER_FIELDS));
  const [appliedFilters, setAppliedFilters] = useState(() => createEmptyRecordFilters(BENEFIT_STATUS_FILTER_FIELDS));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const requestSequence = useRef(0);

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        setError("");

        const results = await Promise.allSettled([
          getBenefitStatusAnalysis(),
          getAllSchemes(),
          getAllSubSchemes(),
          getSchemeDistribution(),
        ]);
        const [analyticsResponse, schemesResponse, subschemesResponse, schemeDistributionResponse] = results.map((result) => result.status === "fulfilled" ? result.value : null);
        if (analyticsResponse) setAnalytics(analyticsResponse.data);
        if (schemesResponse) setSchemes(schemesResponse);
        if (schemesResponse && subschemesResponse && schemeDistributionResponse) {
        setSchemeFilterOptions(createSchemeFilterOptions(
          schemesResponse,
          subschemesResponse,
          schemeDistributionResponse.data.scheme_distribution || []
        ));
        }
        const failed = results.flatMap((result, index) => {
          if (result.status === "fulfilled") return [];
          console.error("Benefit status analytics request failed:", result.reason);
          return [["analytics", "scheme options", "subscheme options", "scheme counts"][index]];
        });
        setError(failed.length ? `Some benefit status data could not be loaded: ${failed.join(", ")}.` : "");
      } catch (err) {
        console.error("Benefit status analytics error:", err);
        setError("Unable to load benefit status analytics.");
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, [retryKey]);

  const loadAnalytics = async (activeFilters = {}) => {
    const requestId = ++requestSequence.current;
    try {
      setLoading(true);
      setError("");

      const params = compactRecordFilters(activeFilters);

      const response = await getBenefitStatusAnalysis(params);
      if (requestId !== requestSequence.current) return;
      setAnalytics(response.data);
      setAppliedFilters(params);
    } catch (err) {
      if (requestId !== requestSequence.current) return;
      console.error("Benefit status filter error:", err);
      setError("Unable to apply filters. Please try again.");
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  };

  const handleFilterChange = (event) => {
    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleApply = () => {
    loadAnalytics(filters);
  };

  const handleClear = () => {
    const clearedFilters = createEmptyRecordFilters(BENEFIT_STATUS_FILTER_FIELDS);

    setFilters(clearedFilters);
    loadAnalytics(clearedFilters);
  };

  const schemeNames = useMemo(() => {
    return Object.fromEntries(
      schemes.map((scheme) => [
        String(scheme.scheme_code),
        scheme.scheme_desc,
      ])
    );
  }, [schemes]);

  const statusCodes = useMemo(() => {
    return (
      analytics?.status_distribution
        ?.map((item) => item.benefit_status)
        .sort((a, b) => a - b) ?? []
    );
  }, [analytics]);

  // Registration year options from both datasets
  const yearOptions = useMemo(() => {
    const years = new Set([
      ...(analytics?.year_status_distribution ?? []).map(
        (item) => item.reg_year
      ),
      ...(analytics?.year_application_distribution ?? []).map(
        (item) => item.reg_year
      ),
    ]);

    return [...years].sort((a, b) => a - b);
  }, [analytics]);

  // Scheme-wise status chart data
  const schemeChartData = useMemo(() => {
    const rows = analytics?.scheme_status_distribution ?? [];

    const codes = [...new Set(rows.map((item) => item.scheme_code))].sort(
      (a, b) => a - b
    );

    const statuses = [
      ...new Set(rows.map((item) => item.benefit_status)),
    ].sort((a, b) => a - b);

    return {
      statuses,
      data: codes.map((code) => {
        const row = {
            scheme: schemeNames[String(code)] || schemeFilterOptions.find((item) => String(item.scheme_code) === String(code))?.filter_label || `Scheme code ${code}`,
        };

        statuses.forEach((status) => {
          const match = rows.find(
            (item) =>
              item.scheme_code === code &&
              item.benefit_status === status
          );

          row[`status_${status}`] = match
            ? match.total_applications
            : null;
        });

        return row;
      }),
    };
  }, [analytics, schemeFilterOptions, schemeNames]);

  // Registration year-wise status chart data
  const yearChartData = useMemo(() => {
    const rows = analytics?.year_status_distribution ?? [];

    const years = [...new Set(rows.map((item) => item.reg_year))].sort(
      (a, b) => a - b
    );

    const statuses = [
      ...new Set(rows.map((item) => item.benefit_status)),
    ].sort((a, b) => a - b);

    return {
      statuses,
      data: years.map((year) => {
        const row = { year: String(year) };

        statuses.forEach((status) => {
          const match = rows.find(
            (item) =>
              item.reg_year === year &&
              item.benefit_status === status
          );

          row[`status_${status}`] = match
            ? match.total_applications
            : null;
        });

        return row;
      }),
    };
  }, [analytics]);

  // Registration year-wise total application chart data
  const yearApplicationChartData = useMemo(() => {
    return (analytics?.year_application_distribution ?? []).map((item) => ({
      year: String(item.reg_year),
      total_applications: item.total_applications,
    }));
  }, [analytics]);

  const statusTotal = (analytics?.status_distribution ?? []).reduce(
    (sum, item) => sum + item.total_applications,
    0
  );
  const hasPendingFilters = JSON.stringify(compactRecordFilters(filters)) !==
    JSON.stringify(compactRecordFilters(appliedFilters));
  const appliedFilterSummary = formatRecordFilterSummary(appliedFilters);

  // Benefit status pie chart data
  const statusPieData = (analytics?.status_distribution ?? []).map(
    (item) => ({
      name: `Status code ${item.benefit_status}`,
      value: item.total_applications,
      percentage:
        statusTotal > 0
          ? ((item.total_applications / statusTotal) * 100).toFixed(2)
          : "0.00",
    })
  );

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-IN");

  if (loading && !analytics) {
    return (
      <section className="analytics-section">
        <div className="analytics-card">
          <p>Loading benefit status analytics...</p>
        </div>
      </section>
    );
  }

  if (error && !analytics) {
    return (
      <section className="analytics-section">
        <RetryMessage message={error} onRetry={() => setRetryKey((key) => key + 1)} />
      </section>
    );
  }

  if (!analytics) return null;

  const highestStatus = analytics.highest_volume_status;

  return (
    <section className="analytics-section benefit-status-analysis">
      <div className="analytics-section-heading">
        <div>
          <h2>Application &amp; Benefit Status Analysis</h2>
          <p>
            Explore application status patterns across schemes and
            registration years.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="application-filter-card">
        <h3>Filter Status Analytics</h3>

        <div className="application-filter-grid">
          <div className="filter-field">
            <label htmlFor="status-scheme-filter">Scheme</label>
            <select
              id="status-scheme-filter"
              name="scheme_code"
              value={filters.scheme_code}
              onChange={handleFilterChange}
            >
              <option value="">All Schemes</option>

              {schemeFilterOptions.map((scheme) => (
                <option
                  key={scheme.scheme_code}
                  value={scheme.scheme_code}
                >
                  {scheme.filter_label}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="status-year-filter">Registration Year</label>
            <select
              id="status-year-filter"
              name="reg_year"
              value={filters.reg_year}
              onChange={handleFilterChange}
            >
              <option value="">All Years</option>

              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="status-code-filter">Benefit status code</label>
            <select
              id="status-code-filter"
              name="benefit_status"
              value={filters.benefit_status}
              onChange={handleFilterChange}
            >
              <option value="">All status codes</option>

              {statusCodes.map((status) => (
                <option key={status} value={status}>
                  Status code {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-actions">
          <button type="button" onClick={handleApply} disabled={loading}>
            Apply Filters
          </button>

          <button
            type="button"
            className="filter-clear-button"
            onClick={handleClear}
            disabled={loading}
          >
            Clear Filters
          </button>
        </div>

        <p className="applied-filters-scope">
          Applied filters: {appliedFilterSummary.length ? appliedFilterSummary.join(" · ") : "All records"}
        </p>
        {hasPendingFilters && <p className="filter-pending-note" role="status">Filter selections changed. Apply filters to update these results.</p>}

        {error && <RetryMessage message={error} role="status" retryLabel="Retry requests" onRetry={() => setRetryKey((key) => key + 1)} />}
      </div>

      {/* Status Overview Cards */}
      <div className="status-overview-grid">
        <div className="status-overview-card">
          <span>Applications matching these filters</span>
          <strong>{analytics.total_applications == null ? "Suppressed (<20)" : formatNumber(analytics.total_applications)}</strong>
        </div>

        <div className="status-overview-card">
          <span>Visible Status Categories</span>
          <strong>{analytics.status_categories}</strong>
        </div>

        <div className="status-overview-card">
          <span>Highest-Volume Status Code</span>
          <strong>
            {highestStatus
              ? `Status code ${highestStatus.benefit_status}`
              : "N/A"}
          </strong>
        </div>

        <div className="status-overview-card">
          <span>Applications in Highest-Volume Status</span>
          <strong>
            {highestStatus
              ? formatNumber(highestStatus.total_applications)
              : "N/A"}
          </strong>
        </div>
      </div>

      <p className="benefit-status-threshold-note">
        Filtered totals below 20 are suppressed. Grouped categories below 20 are also suppressed; chart shares use only the visible status groups.
      </p>

      {/* Benefit Status Distribution and Scheme-wise Comparison */}
      <div className="analytics-grid">
        <div className="analytics-card">
          <div className="analytics-card-header">
            <h3>Benefit Status Distribution</h3>
            <p>Share among status groups displayed in this chart</p>
          </div>

          {statusPieData.length ? <ResponsiveContainer width="100%" height={340}>
            <PieChart accessibilityLayer>
              <Pie
                data={statusPieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={105}
              >
                {statusPieData.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={STATUS_COLORS[index % STATUS_COLORS.length]}
                  />
                ))}
              </Pie>

              <Tooltip
                formatter={(value, name, item) => [
                  `${formatNumber(value)} (${item.payload.percentage}%)`,
                  name,
                ]}
              />

              <Legend />
            </PieChart>
          </ResponsiveContainer> : <p className="chart-empty-state" role="status">No benefit-status groups meet the display threshold for these filters.</p>}
        </div>

        <div className="analytics-card">
          <div className="analytics-card-header">
            <h3>Scheme-wise Status Comparison</h3>
            <p>Application counts by scheme and benefit status code</p>
          </div>

          {schemeChartData.data.length ? <ResponsiveContainer width="100%" height={380}>
            <BarChart accessibilityLayer
              data={schemeChartData.data}
              margin={{ top: 10, right: 20, left: 10, bottom: 55 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />

              <XAxis
                dataKey="scheme"
                angle={-20}
                textAnchor="end"
                interval={0}
                height={75}
                tick={{ fontSize: 11 }}
              />

              <YAxis tickFormatter={formatNumber} />
              <Tooltip formatter={formatNumber} />
              <Legend />

              {schemeChartData.statuses.map((status, index) => (
                <Bar
                  key={status}
                  dataKey={`status_${status}`}
                  name={`Status code ${status}`}
                  fill={STATUS_COLORS[index % STATUS_COLORS.length]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer> : <p className="chart-empty-state" role="status">No scheme/status groups meet the display threshold for these filters.</p>}
        </div>
      </div>

      {/* Registration Year-wise Status Comparison */}
      <div className="analytics-card">
        <div className="analytics-card-header">
          <h3>Registration Year-wise Status Comparison</h3>
          <p>Application counts by registration year and status code</p>
        </div>

        {yearChartData.data.length ? <ResponsiveContainer width="100%" height={390}>
          <BarChart accessibilityLayer
            data={yearChartData.data}
            margin={{ top: 10, right: 25, left: 15, bottom: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />

            <XAxis dataKey="year" />
            <YAxis tickFormatter={formatNumber} />

            <Tooltip formatter={formatNumber} />
            <Legend />

            {yearChartData.statuses.map((status, index) => (
              <Bar
                key={status}
                dataKey={`status_${status}`}
                name={`Status code ${status}`}
                fill={STATUS_COLORS[index % STATUS_COLORS.length]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer> : <p className="chart-empty-state" role="status">No registration-year/status groups meet the display threshold for these filters.</p>}
      </div>

      {/* NEW: Registration Year-wise Application Distribution */}
      <div className="analytics-card">
        <div className="analytics-card-header">
          <h3>Registration Year-wise Application Distribution</h3>
          <p>Total recorded applications for each registration year</p>
        </div>

        {yearApplicationChartData.length ? <ResponsiveContainer width="100%" height={340}>
          <BarChart accessibilityLayer
            data={yearApplicationChartData}
            margin={{ top: 15, right: 25, left: 15, bottom: 15 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />

            <XAxis dataKey="year" />
            <YAxis tickFormatter={formatNumber} />

            <Tooltip formatter={formatNumber} />

            <Bar
              dataKey="total_applications"
              name="Total Applications"
              fill="#7353ba"
              radius={[5, 5, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer> : <p className="chart-empty-state" role="status">No registration-year groups meet the display threshold for these filters.</p>}
      </div>

      {/* Status Distribution Details */}
      <div className="analytics-card">
        <div className="analytics-card-header">
          <h3>Status Distribution Details</h3>
          <p>
            Percentages are calculated from the visible status groups only.
            Groups below 20 records are suppressed.
          </p>
        </div>

        <div className="scheme-performance-table-card">
          <div className="table-responsive">
            <table className="scheme-performance-table">
              <thead>
                <tr>
                  <th>Benefit status code</th>
                  <th>Total Applications</th>
                  <th>Share of Visible Records</th>
                </tr>
              </thead>

              <tbody>
                {(analytics.status_distribution ?? []).length === 0 && <tr><td colSpan="3">No status groups meet the display threshold.</td></tr>}
                {(analytics.status_distribution ?? []).map((item) => (
                  <tr key={item.benefit_status}>
                    <td>Status code {item.benefit_status}</td>

                    <td>{formatNumber(item.total_applications)}</td>

                    <td>
                      {statusTotal > 0
                        ? `${(
                            (item.total_applications / statusTotal) *
                            100
                          ).toFixed(2)}%`
                        : "N/A"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

export default BenefitStatusAnalysis;
