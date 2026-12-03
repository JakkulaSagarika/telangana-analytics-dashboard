import { useEffect, useState } from "react";
import { getProcessingTimeAnalytics } from "../../services/dashboardService";
import RetryMessage from "../RetryMessage";

function AdvancedInsights({
  summary,
  schemeData,
  registrationYearData,
  applicationTrendsData,
  amountSummary,
}) {
  const [processingData, setProcessingData] = useState(null);
  const [processingError, setProcessingError] = useState(false);
  const [processingLoading, setProcessingLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const fetchProcessingData = async () => {
      try {
        setProcessingError(false);
        const response = await getProcessingTimeAnalytics();
        setProcessingData(response.data);
      } catch (error) {
        console.error("Advanced processing insights error:", error);
        setProcessingError(true);
      } finally {
        setProcessingLoading(false);
      }
    };

    fetchProcessingData();
  }, [retryKey]);

  const retryProcessing = () => {
    setProcessingLoading(true);
    setRetryKey((key) => key + 1);
  };

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });

  const formatPercentage = (value) =>
    `${Number(value || 0).toFixed(2)}%`;

  const totalApplications = Number(summary?.total_applications || 0);

  // Scheme concentration
  const sortedSchemes = [...(schemeData || [])].sort(
    (a, b) => b.total_applications - a.total_applications
  );

  const topScheme = sortedSchemes[0];

  const topSchemeShare =
    totalApplications > 0 && topScheme
      ? (topScheme.total_applications / totalApplications) * 100
      : 0;

  // Registration year comparison
const sortedYears = [...(registrationYearData || [])]
  .filter((item) => Number.isFinite(Number(item.reg_year)))
  .sort((a, b) => Number(a.reg_year) - Number(b.reg_year));

const latestYear = sortedYears[sortedYears.length - 1];
const previousYear = sortedYears[sortedYears.length - 2];

const yearComparisonAvailable = Boolean(latestYear && previousYear);

  // Monthly application concentration
  const monthlyData = applicationTrendsData || [];

  const peakMonth = monthlyData.reduce(
    (highest, current) =>
      !highest ||
      current.total_applications > highest.total_applications
        ? current
        : highest,
    null
  );

  const peakMonthName = peakMonth
    ? new Date(2000, peakMonth.applied_month - 1).toLocaleString(
        "en-IN",
        { month: "long" }
      )
    : "N/A";

  // Recorded amount coverage
  const recordsWithAmount = Number(
    amountSummary?.records_with_amount || 0
  );

  const amountCoverage =
    totalApplications > 0
      ? (recordsWithAmount / totalApplications) * 100
      : 0;

  // Processing insights
  const validRecords = Number(processingData?.valid_records || 0);

  const longDurationRecord = (
  processingData?.duration_distribution || []
).find(
  (item) =>
    String(item.duration_range).trim().toLowerCase() ===
    "above 365 days"
);

  const longDurationCount = Number(
    longDurationRecord?.total_records || 0
  );

  const longDurationPercentage =
    validRecords > 0
      ? (longDurationCount / validRecords) * 100
      : 0;

  const missingDateRecords = Number(
    processingData?.missing_date_records || 0
  );

  const missingDatePercentage =
    processingData?.total_records > 0
      ? (missingDateRecords / processingData.total_records) * 100
      : 0;

  // Data-driven observations
  const observations = [];

  if (topScheme) {
    observations.push({
      title: "Scheme Concentration",
      description:
        `${topScheme.scheme_name} accounts for ` +
        `${formatPercentage(topSchemeShare)} of all applications. ` +
        "Review scheme-wise demand and participation patterns.",
    });
  }

  if (yearComparisonAvailable) {
  observations.push({
    title: "Registration Year Comparison",
    description:
      `${formatNumber(previousYear.total_applications)} records were ` +
      `associated with ${previousYear.reg_year}, compared with ` +
      `${formatNumber(latestYear.total_applications)} records in ` +
      `${latestYear.reg_year}. Reporting-period completeness has not ` +
      "been verified, so this comparison should not be interpreted " +
      "as a confirmed increase or decline.",
  });
}

  if (amountSummary) {
    observations.push({
      title: "Recorded Amount Coverage",
      description:
        `${formatNumber(recordsWithAmount)} records contain an amount, ` +
        `representing ${formatPercentage(amountCoverage)} of total applications. ` +
        "Review records where amount information is unavailable.",
    });
  }

  if (processingData) {
    observations.push({
      title: "Long Recorded Durations",
      description:
        `${formatNumber(longDurationCount)} valid records have a ` +
        `recorded application-to-approval duration above 365 days ` +
        `(${formatPercentage(longDurationPercentage)}). ` +
        "These records may warrant further examination.",
    });

    observations.push({
      title: "Date Data Quality",
      description:
        `${formatNumber(missingDateRecords)} records have missing ` +
        `application or approval dates (${formatPercentage(missingDatePercentage)} ` +
        "of all records). Improving date completeness would strengthen duration analysis.",
    });
  }

  return (
    <section className="analytics-section">
      <div className="section-heading">
        <h2>Advanced Insights & Recommendations</h2>
        <span>
          Cross-dashboard observations derived from available application data
        </span>
      </div>

      {/* ADVANCED INSIGHT CARDS */}
      <div className="insights-grid">

        <div className="insight-card">
          <p className="insight-label">Top Scheme Application Share</p>
          <h3>{formatPercentage(topSchemeShare)}</h3>
          <span>{topScheme?.scheme_name || "No data available"}</span>
        </div>

        <div className="insight-card">
          <p className="insight-label">Latest Registration Year</p>
          <h3>{latestYear?.reg_year || "N/A"}</h3>
          <span>
            {latestYear
              ? `${formatNumber(latestYear.total_applications)} applications`
              : "No data available"}
          </span>
        </div>

        <div className="insight-card">
  <p className="insight-label">Year-over-Year Comparison</p>
  <h3>Not conclusive</h3>
  <span>
    {yearComparisonAvailable
      ? `${previousYear.reg_year}: ${formatNumber(previousYear.total_applications)} | ${latestYear.reg_year}: ${formatNumber(latestYear.total_applications)} records`
      : "Insufficient yearly data"}
  </span>
</div>

        <div className="insight-card">
          <p className="insight-label">Recorded Amount Coverage</p>
          <h3>{formatPercentage(amountCoverage)}</h3>
          <span>
            {formatNumber(recordsWithAmount)} records with an amount
          </span>
        </div>

        <div className="insight-card">
          <p className="insight-label">Peak Application Month</p>
          <h3>
            {peakMonth
              ? `${peakMonthName} ${peakMonth.applied_year}`
              : "N/A"}
          </h3>
          <span>
            {peakMonth
              ? `${formatNumber(peakMonth.total_applications)} applications`
              : "No data available"}
          </span>
        </div>

        {!processingError && processingData && (
          <>
            <div className="insight-card">
              <p className="insight-label">
                Records Above 365 Days
              </p>
              <h3>{formatNumber(longDurationCount)}</h3>
              <span>
                {formatPercentage(longDurationPercentage)} of valid records
              </span>
            </div>

            <div className="insight-card">
              <p className="insight-label">Missing Date Records</p>
              <h3>{formatNumber(missingDateRecords)}</h3>
              <span>
                {formatPercentage(missingDatePercentage)} of total records
              </span>
            </div>
          </>
        )}
        {processingLoading && <div className="insight-card" role="status" aria-live="polite"><p className="insight-label">Processing indicators</p><span>Loading processing time data...</span></div>}

      </div>

      {/* DATA-DRIVEN OBSERVATIONS */}
      <div className="analytics-card">
        <div className="analytics-card-header">
          <h3>Automated Data Observations</h3>
          <p>
            Observations and review suggestions generated from available
            dashboard analytics.
          </p>
        </div>

        {observations.length > 0 ? (
          <div className="insights-grid">
            {observations.map((item) => (
              <div className="insight-card" key={item.title}>
                <p className="insight-label">{item.title}</p>
                <span>{item.description}</span>
              </div>
            ))}
          </div>
        ) : (
          <p>No sufficient data is currently available for observations.</p>
        )}

        {processingError && (
          <RetryMessage message="Processing-related observations could not be loaded." role="status" retryLabel="Retry processing data" onRetry={retryProcessing} />
        )}
      </div>

      {/* INTERPRETATION NOTE */}
      <div className="analytics-card">
        <div className="analytics-card-header">
          <h3>Important Interpretation Notes</h3>
        </div>

        <p>
          These observations are generated from recorded dashboard data.
          They identify patterns for further examination and should not
          be treated as confirmed causes or administrative decisions.
        </p>

        <p>
          Recorded amounts do not necessarily represent completed
          payments. Application-to-approval durations represent recorded
          date differences, not official service-level performance.
        </p>
      </div>
    </section>
  );
}

export default AdvancedInsights;
