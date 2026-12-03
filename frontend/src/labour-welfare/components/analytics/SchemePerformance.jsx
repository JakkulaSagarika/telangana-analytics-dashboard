import { useEffect, useState } from "react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import {
  getSchemeDistribution,
  getSchemes,
  getSubSchemeDistribution,
  getSubSchemes,
  getSchemeAmountDistribution,
} from "../../services/dashboardService";
import RetryMessage from "../RetryMessage";
import ChartResult from "../ChartResult";

const COLORS = [
  "#7046a5",
  "#8b65bd",
  "#a98bcf",
  "#c3afe0",
  "#56327f",
  "#9670bd",
];

function formatValue(value) {
  return Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

function AnalyticsCard({ title, description, children }) {
  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}

function SchemePerformance() {
  const [schemeData, setSchemeData] = useState([]);
  const [subschemeData, setSubschemeData] = useState([]);
  const [amountData, setAmountData] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const fetchPerformanceData = async () => {
      try {
        const results = await Promise.allSettled([
          getSchemeDistribution(), getSchemes(), getSubSchemeDistribution(),
          getSubSchemes(), getSchemeAmountDistribution(),
        ]);
        const [
          schemeResponse,
          schemesResponse,
          subschemeResponse,
          subschemesResponse,
          amountResponse,
        ] = results.map((result) => result.status === "fulfilled" ? result.value : null);

        const schemes = schemesResponse?.data.results || [];
        const subschemes = subschemesResponse?.data.results || [];

        const schemeApplications = schemeResponse?.data.scheme_distribution || [];

        const subschemeApplications = subschemeResponse?.data.subscheme_distribution || [];

        const schemeAmounts = amountResponse?.data.scheme_amount_distribution || [];

        // Map scheme application data.
        const mappedSchemes = schemeApplications.map((item) => {
          const scheme = schemes.find(
            (s) => s.scheme_code === item.scheme_code
          );

          return {
            scheme_code: item.scheme_code,
            scheme_name:
              scheme?.scheme_desc || `Scheme ${item.scheme_code}`,
            total_applications: Number(item.total_applications),
          };
        });

        const totalApplications = mappedSchemes.reduce(
          (total, item) => total + item.total_applications,
          0
        );

        // Map amount analytics.
        const mappedAmounts = schemeAmounts.map((item) => {
          const scheme = schemes.find(
            (s) => s.scheme_code === item.scheme_code
          );

          const records = Number(item.records_with_amount);
          const totalAmount = Number(item.total_recorded_amount);

          return {
            scheme_code: item.scheme_code,
            scheme_name:
              scheme?.scheme_desc || `Scheme ${item.scheme_code}`,
            records_with_amount: records,
            total_recorded_amount: totalAmount,
            average_recorded_amount:
              records > 0 ? totalAmount / records : null,
          };
        });

        // Map subscheme application data.
        const mappedSubschemes = subschemeApplications.map((item) => {
          const subscheme = subschemes.find(
            (s) =>
              s.scheme_code === item.scheme_code &&
              s.subscheme_code === item.subscheme_code
          );

          return {
            scheme_code: item.scheme_code,
            subscheme_code: item.subscheme_code,
            subscheme_name:
              subscheme?.subscheme_desc ||
              `Subscheme ${item.subscheme_code}`,
            scheme_name:
              schemes.find(
                (s) => s.scheme_code === item.scheme_code
              )?.scheme_desc || `Scheme ${item.scheme_code}`,
            total_applications: Number(item.total_applications),
          };
        });

        // Calculate application share.
        const schemesWithShare = mappedSchemes.map((item) => ({
          ...item,
          application_share:
            totalApplications > 0
              ? (item.total_applications / totalApplications) * 100
              : 0,
        }));

        setSchemeData(schemesWithShare);
        setAmountData(mappedAmounts);
        setSubschemeData(mappedSubschemes);
        const names = ["scheme application data", "scheme lookup", "subscheme application data", "subscheme lookup", "amount data"];
        const failed = results.flatMap((result, index) => {
          if (result.status === "fulfilled") return [];
          console.error(`Scheme performance ${names[index]} API Error:`, result.reason);
          return [names[index]];
        });
        setError(failed.length ? `Some scheme comparisons are unavailable: ${failed.join(", ")}.` : null);
      } catch (err) {
        console.error("Scheme Performance API Error:", err);
        setError("Unable to prepare scheme performance analytics.");
      } finally {
        setLoading(false);
      }
    };

    fetchPerformanceData();
  }, [retryKey]);

  if (loading) {
    return (
      <section className="analytics-section">
        <p role="status" aria-live="polite">Loading scheme performance analytics...</p>
      </section>
    );
  }

  if (error && !schemeData.length && !subschemeData.length && !amountData.length) {
    return (
      <section className="analytics-section">
        <RetryMessage message={error} onRetry={() => setRetryKey((key) => key + 1)} />
      </section>
    );
  }

  // Merge scheme and amount information for the table.
  const performanceTable = schemeData.map((scheme) => {
    const amount = amountData.find(
      (item) => item.scheme_code === scheme.scheme_code
    );

    return {
      ...scheme,
      records_with_amount: amount?.records_with_amount ?? null,
      total_recorded_amount:
        amount?.total_recorded_amount ?? null,
      average_recorded_amount:
        amount?.average_recorded_amount ?? null,
    };
  });

  return (
    <div className="scheme-performance-container">
      {error && <RetryMessage message={error} role="status" retryLabel="Retry scheme data" onRetry={() => setRetryKey((key) => key + 1)} />}

      {/* 1. Scheme Application Comparison */}
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Scheme Application Comparison</h2>
          <span>
            Comparison of applications across available schemes
          </span>
        </div>

        <AnalyticsCard
          title="Applications by Scheme"
          description="Total applications recorded for each scheme"
        >
          <ChartResult data={schemeData}><ResponsiveContainer width="100%" height={400}>
            <BarChart accessibilityLayer
              data={schemeData}
              layout="vertical"
              margin={{ top: 15, right: 30, left: 40, bottom: 15 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />

              <XAxis
                type="number"
                tickFormatter={formatValue}
              />

              <YAxis
                type="category"
                dataKey="scheme_name"
                width={180}
                tick={{ fontSize: 12 }}
              />

              <Tooltip
                formatter={(value) => [
                  formatValue(value),
                  "Applications",
                ]}
              />

              <Bar
                dataKey="total_applications"
                name="Applications"
                fill="#7046a5"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer></ChartResult>
        </AnalyticsCard>
      </section>

      {/* 2. Scheme Application Share */}
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Scheme Application Share</h2>
          <span>
            Percentage contribution of each scheme to total applications
          </span>
        </div>

        <AnalyticsCard
          title="Application Share by Scheme"
          description="Percentage distribution of recorded applications"
        >
          <ChartResult data={schemeData}><ResponsiveContainer width="100%" height={380}>
            <PieChart accessibilityLayer>
              <Pie
  data={schemeData}
  dataKey="application_share"
  nameKey="scheme_name"
  cx="50%"
  cy="50%"
  outerRadius={125}
  label={false}
  labelLine={false}
>
                {schemeData.map((item, index) => (
                  <Cell
                    key={item.scheme_code}
                    fill={COLORS[index % COLORS.length]}
                  />
                ))}
              </Pie>

              <Tooltip
                formatter={(value) => [
                  `${Number(value).toFixed(2)}%`,
                  "Application Share",
                ]}
              />

              <Legend />
            </PieChart>
          </ResponsiveContainer></ChartResult>
        </AnalyticsCard>
      </section>

      {/* 3. Total Recorded Amount */}
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Scheme-wise Recorded Amount</h2>
          <span>
            Total recorded amount across available scheme groups
          </span>
        </div>

        <AnalyticsCard
          title="Total Recorded Amount by Scheme"
          description="Groups with fewer than 20 records are suppressed"
        >
          <ChartResult data={amountData}><ResponsiveContainer width="100%" height={380}>
            <BarChart accessibilityLayer
              data={amountData}
              layout="vertical"
              margin={{ top: 15, right: 30, left: 40, bottom: 15 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />

              <XAxis
                type="number"
                tickFormatter={formatValue}
              />

              <YAxis
                type="category"
                dataKey="scheme_name"
                width={180}
                tick={{ fontSize: 12 }}
              />

              <Tooltip
                formatter={(value) => [
                  formatValue(value),
                  "Total Recorded Amount",
                ]}
              />

              <Bar
                dataKey="total_recorded_amount"
                name="Total Recorded Amount"
                fill="#7046a5"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer></ChartResult>

          <p className="kpi-description">
            Only scheme groups meeting the existing 20-record
            threshold are displayed.
          </p>
        </AnalyticsCard>
      </section>

      {/* 4. Average Recorded Amount */}
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Average Recorded Amount</h2>
          <span>
            Average amount per record containing an amount
          </span>
        </div>

        <AnalyticsCard
          title="Average Recorded Amount by Scheme"
          description="Calculated using total recorded amount divided by records containing an amount"
        >
          <ChartResult data={amountData}><ResponsiveContainer width="100%" height={380}>
            <BarChart accessibilityLayer
              data={amountData}
              layout="vertical"
              margin={{ top: 15, right: 30, left: 40, bottom: 15 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />

              <XAxis
                type="number"
                tickFormatter={formatValue}
              />

              <YAxis
                type="category"
                dataKey="scheme_name"
                width={180}
                tick={{ fontSize: 12 }}
              />

              <Tooltip
                formatter={(value) => [
                  formatValue(value),
                  "Average Recorded Amount",
                ]}
              />

              <Bar
                dataKey="average_recorded_amount"
                name="Average Recorded Amount"
                fill="#9670bd"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer></ChartResult>

          <p className="kpi-description">
            Average recorded amount is not an indicator of
            confirmed payments or benefits received.
          </p>
        </AnalyticsCard>
      </section>

      {/* 5. Subscheme Comparison */}
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Subscheme Comparison</h2>
          <span>
            Application comparison across available subschemes
          </span>
        </div>

        <AnalyticsCard
          title="Applications by Subscheme"
          description="Subscheme descriptions are taken from the source lookup data"
        >
          <ChartResult data={subschemeData}><ResponsiveContainer width="100%" height={500}>
            <BarChart accessibilityLayer
              data={subschemeData}
              layout="vertical"
              margin={{ top: 15, right: 30, left: 40, bottom: 15 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />

              <XAxis
                type="number"
                tickFormatter={formatValue}
              />

              <YAxis
                type="category"
                dataKey="subscheme_name"
                width={200}
                tick={{ fontSize: 11 }}
              />

              <Tooltip
                formatter={(value) => [
                  formatValue(value),
                  "Applications",
                ]}
                labelFormatter={(label) => label}
              />

              <Bar
                dataKey="total_applications"
                name="Applications"
                fill="#7046a5"
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer></ChartResult>
        </AnalyticsCard>
      </section>

      {/* 6. Scheme Performance Table */}
      <section className="analytics-section">
        <div className="section-heading">
          <h2>Scheme Performance Summary</h2>
          <span>
            Consolidated application and recorded amount metrics
          </span>
        </div>

        <div className="analytics-card scheme-performance-table-card">
          <div className="analytics-card-header">
            <h3>Scheme Comparison Table</h3>
            <p>Available scheme-level metrics</p>
          </div>

          <div className="table-responsive">
            <table className="scheme-performance-table">
              <thead>
                <tr>
                  <th>Scheme</th>
                  <th>Applications</th>
                  <th>Application Share</th>
                  <th>Records with Amount</th>
                  <th>Total Recorded Amount</th>
                  <th>Average Recorded Amount</th>
                </tr>
              </thead>

              <tbody>
                {performanceTable.map((item) => (
                  <tr key={item.scheme_code}>
                    <td>
                      <strong>{item.scheme_name}</strong>
                      <small>Code: {item.scheme_code}</small>
                    </td>

                    <td>
                      {formatValue(item.total_applications)}
                    </td>

                    <td>
                      {item.application_share.toFixed(2)}%
                    </td>

                    <td>
                      {item.records_with_amount === null
                        ? "Suppressed / unavailable"
                        : formatValue(item.records_with_amount)}
                    </td>

                    <td>
                      {item.total_recorded_amount === null
                        ? "Suppressed / unavailable"
                        : formatValue(item.total_recorded_amount)}
                    </td>

                    <td>
                      {item.average_recorded_amount === null
                        ? "Suppressed / unavailable"
                        : formatValue(item.average_recorded_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

    </div>
  );
}

export default SchemePerformance;
