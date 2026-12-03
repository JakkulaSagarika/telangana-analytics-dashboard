import { useEffect, useState } from "react";

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import {
  getProcessingTimeAnalytics,
} from "../../services/dashboardService";
import RetryMessage from "../RetryMessage";

const CHART_COLORS = [
  "#7353ba",
  "#e59b35",
  "#3b82b9",
  "#269b83",
  "#d46b79",
  "#8b79c9",
];

function ProcessingTimeAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await getProcessingTimeAnalytics();

        setAnalytics(response.data);
      } catch (err) {
        console.error("Processing time analytics error:", err);
        setError("Unable to load application processing time analytics.");
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, [retryKey]);

  const formatNumber = (value) =>
    value == null ? "Suppressed" : Number(value).toLocaleString("en-IN");

  const durationData = (analytics?.duration_distribution ?? []).map(
    (item) => ({
      ...item,
      percentage:
        analytics.valid_records > 0
          ? (
              (item.total_records / analytics.valid_records) *
              100
            ).toFixed(2)
          : "0.00",
    })
  );

  const yearData = (analytics?.year_wise_processing ?? []).map(
    (item) => ({
      ...item,
      year: String(item.reg_year),
    })
  );

  if (loading) {
    return (
      <section className="analytics-section">
        <div className="analytics-card">
          <p aria-live="polite">Loading processing time analytics...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="analytics-section">
        <div className="analytics-card">
          <RetryMessage message={error} onRetry={() => setRetryKey((key) => key + 1)} />
        </div>
      </section>
    );
  }

  if (!analytics) return null;

  return (
    <section className="analytics-section processing-time-analysis">

      {/* SECTION HEADING */}
      <div className="analytics-section-heading">
        <div>
          <h2>Application Processing Time Analysis</h2>
          <p>
            Analysis of the recorded duration between application
            and approval dates.
          </p>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="status-overview-grid">

        <div className="status-overview-card">
          <span>Valid Records</span>
          <strong>
            {formatNumber(analytics.valid_records)}
          </strong>
        </div>

        <div className="status-overview-card">
          <span>Average Duration</span>
          <strong>
            {formatNumber(analytics.average_days)} days
          </strong>
        </div>

        <div className="status-overview-card">
          <span>Median Duration</span>
          <strong>
            {formatNumber(analytics.median_days)} days
          </strong>
        </div>

      </div>

      {/* DATE QUALITY CARDS */}
      <div className="status-overview-grid">

        <div className="status-overview-card">
          <span>Total Records</span>
          <strong>
            {formatNumber(analytics.total_records)}
          </strong>
        </div>

        <div className="status-overview-card">
          <span>Records with Both Dates</span>
          <strong>
            {formatNumber(analytics.records_with_both_dates)}
          </strong>
        </div>

        <div className="status-overview-card">
          <span>Missing Date Records</span>
          <strong>
            {formatNumber(analytics.missing_date_records)}
          </strong>
        </div>

        <div className="status-overview-card">
          <span>Invalid Date Sequences</span>
          <strong>
            {formatNumber(analytics.invalid_chronology_records)}
          </strong>
        </div>

      </div>

      {/* DURATION DISTRIBUTION */}
      <div className="analytics-card">

        <div className="analytics-card-header">
          <h3>Application-to-Approval Duration Distribution</h3>
          <p>
            Number of valid records grouped by recorded duration.
          </p>
        </div>

        {durationData.length ? <ResponsiveContainer width="100%" height={360}>
          <BarChart accessibilityLayer
            data={durationData}
            margin={{
              top: 15,
              right: 25,
              left: 15,
              bottom: 15,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="duration_range"
              tick={{ fontSize: 11 }}
              interval={0}
            />

            <YAxis tickFormatter={formatNumber} />

            <Tooltip
              formatter={(value, name, item) => [
                `${formatNumber(value)} (${item.payload.percentage}%)`,
                "Records",
              ]}
            />

            <Legend />

            <Bar
              dataKey="total_records"
              name="Total Records"
              fill="#7353ba"
              radius={[6, 6, 0, 0]}
            />

          </BarChart>
        </ResponsiveContainer> : <p className="chart-empty-state" role="status">No duration ranges meet the privacy threshold for this chart.</p>}

      </div>

      {/* YEAR-WISE PROCESSING ANALYSIS */}
      <div className="analytics-card">

        <div className="analytics-card-header">
          <h3>Registration Year-wise Processing Duration</h3>
          <p>
            Average and median application-to-approval duration
            by registration year.
          </p>
        </div>

        {yearData.length ? <ResponsiveContainer width="100%" height={380}>
          <LineChart accessibilityLayer
            data={yearData}
            margin={{
              top: 15,
              right: 25,
              left: 15,
              bottom: 10,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis dataKey="year" />

            <YAxis
              tickFormatter={(value) => `${value} days`}
            />

            <Tooltip
              formatter={(value) => [
                `${formatNumber(value)} days`,
              ]}
            />

            <Legend />

            <Line
              type="monotone"
              dataKey="average_days"
              name="Average Duration"
              stroke={CHART_COLORS[0]}
              strokeWidth={3}
              dot={{ r: 4 }}
            />

            <Line
              type="monotone"
              dataKey="median_days"
              name="Median Duration"
              stroke={CHART_COLORS[1]}
              strokeWidth={3}
              dot={{ r: 4 }}
            />

          </LineChart>
        </ResponsiveContainer> : <p className="chart-empty-state" role="status">No registration years meet the privacy threshold for this chart.</p>}

      </div>

      {/* DURATION DETAILS TABLE */}
      <div className="analytics-card">

        <div className="analytics-card-header">
          <h3>Processing Duration Details</h3>
          <p>
            Record counts and percentages for each duration category.
          </p>
        </div>

        <div className="scheme-performance-table-card">
          <div className="table-responsive">

            <table className="scheme-performance-table">

              <thead>
                <tr>
                  <th>Duration Range</th>
                  <th>Total Records</th>
                  <th>Percentage</th>
                </tr>
              </thead>

              <tbody>
                {durationData.map((item) => (
                  <tr key={item.duration_range}>
                    <td>{item.duration_range}</td>

                    <td>
                      {formatNumber(item.total_records)}
                    </td>

                    <td>
                      {item.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>

              <tfoot>
                <tr>
                  <th>Total</th>
                  <th>
                    {formatNumber(analytics.valid_records)}
                  </th>
                  <th>100%</th>
                </tr>
              </tfoot>

            </table>

          </div>
        </div>

      </div>

      {/* DATA INTERPRETATION NOTE */}
      <div className="analytics-card">
        <div className="analytics-card-header">
          <h3>Data Interpretation</h3>
        </div>

        <p>
          Duration represents the difference between the recorded
          application date and approval date. Records with missing
          dates or approval dates earlier than application dates
          are excluded from duration calculations.
        </p>

        <p>
          These results describe recorded date differences and
          should not be interpreted as official processing
          standards or service-level compliance.
        </p>
      </div>

    </section>
  );
}

export default ProcessingTimeAnalytics;
