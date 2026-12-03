import { useEffect, useState, lazy, Suspense } from "react";

import {
  getDashboardSummary,
  getSchemeDistribution,
  getSchemes,
  getSubSchemeDistribution,
  getSubSchemes,
  getDistrictDistribution,
  getBenefitStatusDistribution,
  getRegistrationYearDistribution,
  getApplicationTrends,
  getDateAnalytics,
  getApprovalTrends,
  getVerificationTrends,
  getPaymentTrends,
  getAmountSummary,
  getSchemeAmountDistribution,
  getDistrictRanking,
  getDistrictSchemeDistribution,
  getDistrictBenefitStatus,
  getDistrictAmountDistribution,
  getDistrictInsights,
} from "../services/dashboardService";
import RetryMessage from "../components/RetryMessage";
import ChartResult from "../components/ChartResult";

// Lazy-loaded analytics components
const SchemeDistributionChart = lazy(
  () => import("../components/analytics/SchemeDistributionChart")
);
const SubSchemeDistributionChart = lazy(
  () => import("../components/analytics/SubSchemeDistributionChart")
);
const DistrictDistributionChart = lazy(
  () => import("../components/analytics/DistrictDistributionChart")
);
const DistrictRankingChart = lazy(
  () => import("../components/analytics/DistrictRankingChart")
);
const DistrictSchemeDistributionChart = lazy(
  () => import("../components/analytics/DistrictSchemeDistributionChart")
);
const DistrictBenefitStatusChart = lazy(
  () => import("../components/analytics/DistrictBenefitStatusChart")
);
const DistrictAmountDistributionChart = lazy(
  () => import("../components/analytics/DistrictAmountDistributionChart")
);
const DistrictInsights = lazy(
  () => import("../components/analytics/DistrictInsights")
);
const BenefitStatusChart = lazy(
  () => import("../components/analytics/BenefitStatusChart")
);
const RegistrationYearChart = lazy(
  () => import("../components/analytics/RegistrationYearChart")
);
const ApplicationTrendsChart = lazy(
  () => import("../components/analytics/ApplicationTrendsChart")
);
const DateAnalytics = lazy(
  () => import("../components/analytics/DateAnalytics")
);
const ApprovalTrendsChart = lazy(
  () => import("../components/analytics/ApprovalTrendsChart")
);
const VerificationTrendsChart = lazy(
  () => import("../components/analytics/VerificationTrendsChart")
);
const PaymentTrendsChart = lazy(
  () => import("../components/analytics/PaymentTrendsChart")
);
const AmountSummary = lazy(
  () => import("../components/analytics/AmountSummary")
);
const SchemeAmountDistributionChart = lazy(
  () => import("../components/analytics/SchemeAmountDistributionChart")
);
const FilteredApplicationAnalytics = lazy(
  () => import("../components/analytics/FilteredApplicationAnalytics")
);
const SchemePerformance = lazy(
  () => import("../components/analytics/SchemePerformance")
);
const BenefitStatusAnalysis = lazy(
  () => import("../components/analytics/BenefitStatusAnalysis")
);
const ProcessingTimeAnalytics = lazy(
  () => import("../components/analytics/ProcessingTimeAnalytics")
);
const AdvancedInsights = lazy(
  () => import("../components/analytics/AdvancedInsights")
);

// Reusable loading fallback for analytics sections
function AnalyticsLoading() {
  return (
    <div className="analytics-loading" role="status">
      Loading analytics...
    </div>
  );
}

function Dashboard() {
  const [summary, setSummary] = useState(null);

  // Existing analytics states
  const [schemeData, setSchemeData] = useState([]);
  const [subSchemeData, setSubSchemeData] = useState([]);
  const [districtData, setDistrictData] = useState([]);
  const [benefitStatusData, setBenefitStatusData] = useState([]);
  const [registrationYearData, setRegistrationYearData] = useState([]);
  const [applicationTrendsData, setApplicationTrendsData] = useState([]);

  // Phase 14 analytics states
  const [dateAnalytics, setDateAnalytics] = useState(null);
  const [approvalTrendsData, setApprovalTrendsData] = useState([]);
  const [verificationTrendsData, setVerificationTrendsData] = useState([]);
  const [paymentTrendsData, setPaymentTrendsData] = useState(null);
  const [amountSummary, setAmountSummary] = useState(null);
  const [schemeAmountData, setSchemeAmountData] = useState([]);

  // Phase 15 district analytics states
  const [districtRankingData, setDistrictRankingData] = useState([]);
  const [districtSchemeData, setDistrictSchemeData] = useState([]);
  const [districtBenefitStatusData, setDistrictBenefitStatusData] = useState([]);
  const [districtAmountData, setDistrictAmountData] = useState([]);
  const [districtInsights, setDistrictInsights] = useState(null);

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const requests = [
          getDashboardSummary(), getSchemeDistribution(), getSchemes(),
          getSubSchemeDistribution(), getSubSchemes(), getDistrictDistribution(),
          getBenefitStatusDistribution(), getRegistrationYearDistribution(),
          getApplicationTrends(), getDateAnalytics(), getApprovalTrends(),
          getVerificationTrends(), getPaymentTrends(), getAmountSummary(),
          getSchemeAmountDistribution(), getDistrictRanking(),
          getDistrictSchemeDistribution(), getDistrictBenefitStatus(),
          getDistrictAmountDistribution(), getDistrictInsights(),
        ];
        const results = await Promise.allSettled(requests);
        const failed = results.flatMap((result, index) => {
          if (result.status === "fulfilled") return [];
          console.error("Dashboard API Error:", result.reason);
          return [["summary", "scheme distribution", "scheme lookup", "subscheme distribution", "subscheme lookup", "district distribution", "benefit status", "registration year", "application trends", "date coverage", "approval trends", "verification trends", "payment trends", "amount summary", "scheme amounts", "district ranking", "district scheme comparison", "district benefit status", "district amounts", "district insights"][index]];
        });
        setErrors(failed);
        const responses = results.map((result) => result.status === "fulfilled" ? result.value : { data: {} });
        const [
          summaryResponse,
          distributionResponse,
          schemesResponse,
          subDistributionResponse,
          subSchemesResponse,
          districtResponse,
          benefitStatusResponse,
          registrationYearResponse,
          applicationTrendsResponse,
          dateAnalyticsResponse,
          approvalTrendsResponse,
          verificationTrendsResponse,
          paymentTrendsResponse,
          amountSummaryResponse,
          schemeAmountResponse,
          districtRankingResponse,
          districtSchemeResponse,
          districtBenefitStatusResponse,
          districtAmountResponse,
          districtInsightsResponse,
        ] = responses;

        setSummary(results[0].status === "fulfilled" ? summaryResponse.data : null);

        // Scheme distribution
        const schemeDistribution = distributionResponse.data.scheme_distribution || [];

        const schemes = schemesResponse.data.results || [];

        const mappedSchemeData = schemeDistribution.map((item) => {
          const scheme = schemes.find(
            (s) => s.scheme_code === item.scheme_code
          );

          return {
            scheme_name:
              scheme?.scheme_desc || `Scheme ${item.scheme_code}`,
            total_applications: item.total_applications,
          };
        });

        setSchemeData(mappedSchemeData);

        // Subscheme distribution
        const subSchemeDistribution = subDistributionResponse.data.subscheme_distribution || [];

        const subSchemes = subSchemesResponse.data.results || [];

        const mappedSubSchemeData = subSchemeDistribution.map((item) => {
          const subScheme = subSchemes.find(
            (s) =>
              s.scheme_code === item.scheme_code &&
              s.subscheme_code === item.subscheme_code
          );

          return {
            subscheme_name:
              subScheme?.subscheme_desc ||
              `Scheme ${item.scheme_code} - Subscheme ${item.subscheme_code}`,
            total_applications: item.total_applications,
          };
        });

        setSubSchemeData(mappedSubSchemeData);

        // District distribution
        setDistrictData(
          districtResponse.data.district_distribution || []
        );

        // Benefit status distribution
        setBenefitStatusData(
          benefitStatusResponse.data.status_distribution || []
        );

        // Registration year distribution
        setRegistrationYearData(
          registrationYearResponse.data.year_distribution || []
        );

        // Monthly application trends
        const mappedApplicationTrendsData =
          (applicationTrendsResponse.data.application_trends || [])
            .map((item) => ({
              ...item,
              applied_year: item.applied_date__year,
              applied_month: item.applied_date__month,
            }))
            .sort(
              (a, b) =>
                a.applied_year - b.applied_year ||
                a.applied_month - b.applied_month
            );

        setApplicationTrendsData(mappedApplicationTrendsData);

        // Phase 14: Advanced analytics
        setDateAnalytics(dateAnalyticsResponse.data);

        setApprovalTrendsData(
          approvalTrendsResponse.data.approval_trends || []
        );

        setVerificationTrendsData(
          verificationTrendsResponse.data.verification_trends || []
        );

        setPaymentTrendsData(paymentTrendsResponse.data);

        setAmountSummary(
          amountSummaryResponse.data.amount_summary
        );

        // Map actual scheme descriptions to recorded amount distribution
const mappedSchemeAmountData =
  (schemeAmountResponse.data.scheme_amount_distribution || []).map((item) => {
    const scheme = schemes.find(
      (s) => s.scheme_code === item.scheme_code
    );

    return {
      ...item,
      scheme_name:
        scheme?.scheme_desc || `Scheme ${item.scheme_code}`,
    };
  });

setSchemeAmountData(mappedSchemeAmountData);

        // Phase 15: District analytics
        setDistrictRankingData(
          districtRankingResponse.data.district_ranking || []
        );

        // Map actual scheme descriptions to district-wise scheme distribution
const mappedDistrictSchemeData =
  (districtSchemeResponse.data.district_scheme_distribution || []).map((item) => {
    const scheme = schemes.find(
      (s) => s.scheme_code === item.scheme_code
    );

    return {
      ...item,
      scheme_name:
        scheme?.scheme_desc || `Scheme ${item.scheme_code}`,
    };
  });

setDistrictSchemeData(mappedDistrictSchemeData);

        setDistrictBenefitStatusData(
          districtBenefitStatusResponse.data.district_benefit_status || []
        );

        setDistrictAmountData(
          districtAmountResponse.data.district_amount_distribution || []
        );

        setDistrictInsights(
          districtInsightsResponse.data.district_insights
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [retryKey]);

  if (loading) {
    return <div className="dashboard-content"><div className="analytics-loading" role="status" aria-live="polite">Loading analytics...</div></div>;
  }

  // Find the record with the highest application count
  const getTopRecord = (data, countField) => {
    if (!data.length) return null;

    return data.reduce((highest, current) =>
      current[countField] > highest[countField] ? current : highest
    );
  };

  // Calculate analytics insights
  const highestScheme = getTopRecord(
    schemeData,
    "total_applications"
  );

  const highestDistrict = getTopRecord(
    districtData,
    "total_applications"
  );

  const highestBenefitStatus = getTopRecord(
    benefitStatusData,
    "total_applications"
  );

  const highestRegistrationYear = getTopRecord(
    registrationYearData,
    "total_applications"
  );

  const peakApplicationMonth = getTopRecord(
    applicationTrendsData,
    "total_applications"
  );

  const monthName = peakApplicationMonth
    ? new Date(
        2000,
        peakApplicationMonth.applied_month - 1
      ).toLocaleString("en-IN", { month: "long" })
    : "N/A";

  return (
    <div className="dashboard-content">
      <div className="dashboard-heading">
        <h1>Analytics</h1>
        <p>Detailed trends, comparisons, and insights for Telangana labour welfare schemes</p>
      </div>

      {errors.length > 0 && <RetryMessage message={`Some analytics could not be loaded: ${errors.join(", ")}. Available sections remain usable.`} onRetry={() => setRetryKey((key) => key + 1)} />}

      <div className="analytics-scope-note" role="note">
        <strong>Reading these charts:</strong> the Application Analysis and Benefit Status Analysis panels have their own filters; other charts show unfiltered aggregate data. District and benefit-status values are source codes where descriptive labels are not provided. Recorded amounts are source values and do not confirm a payment or benefit received.
      </div>

      <section className="analytics-page-group" id="analytics-applications">
        <div className="section-heading"><h2>Applications</h2><span>Application volume, date coverage, and filterable application summaries</span></div>
        <section className="analytics-section">
          <div className="section-heading"><h3>Application Trends</h3><span>Monthly application totals across the full dataset</span></div>
          <div className="analytics-grid"><ChartResult data={applicationTrendsData}><Suspense fallback={<AnalyticsLoading />}><ApplicationTrendsChart data={applicationTrendsData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Date Coverage</h3><span>Availability of application, verification, approval, and payment dates</span></div>
          <ChartResult data={dateAnalytics}><Suspense fallback={<AnalyticsLoading />}><DateAnalytics data={dateAnalytics} /></Suspense></ChartResult>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Approval Trends</h3><span>Monthly records grouped by approval date</span></div>
          <div className="analytics-grid"><ChartResult data={approvalTrendsData}><Suspense fallback={<AnalyticsLoading />}><ApprovalTrendsChart data={approvalTrendsData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Verification Trends</h3><span>Monthly records grouped by verification date</span></div>
          <div className="analytics-grid"><ChartResult data={verificationTrendsData}><Suspense fallback={<AnalyticsLoading />}><VerificationTrendsChart data={verificationTrendsData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Registration Year</h3><span>Application records by recorded registration year</span></div>
          <div className="analytics-grid"><ChartResult data={registrationYearData}><Suspense fallback={<AnalyticsLoading />}><RegistrationYearChart data={registrationYearData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Interactive Application Analysis</h3><span>Filters in this panel apply to its result cards and charts only</span></div>
          <Suspense fallback={<AnalyticsLoading />}><FilteredApplicationAnalytics /></Suspense>
        </section>
      </section>

      <section className="analytics-page-group" id="analytics-schemes">
        <div className="section-heading"><h2>Schemes</h2><span>Scheme and subscheme application distribution and comparisons</span></div>
        <section className="analytics-section">
          <div className="analytics-grid"><ChartResult data={schemeData}><Suspense fallback={<AnalyticsLoading />}><SchemeDistributionChart data={schemeData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="analytics-grid"><ChartResult data={subSchemeData}><Suspense fallback={<AnalyticsLoading />}><SubSchemeDistributionChart data={subSchemeData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Scheme Performance</h3><span>Detailed comparisons; the component preserves its source suppression threshold</span></div>
          <Suspense fallback={<AnalyticsLoading />}><SchemePerformance /></Suspense>
        </section>
      </section>

      <section className="analytics-page-group" id="analytics-districts">
        <div className="section-heading"><h2>Districts</h2><span>District-level application distribution and comparisons</span></div>
        <section className="analytics-section">
          <div className="analytics-grid"><ChartResult data={districtData}><Suspense fallback={<AnalyticsLoading />}><DistrictDistributionChart data={districtData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>District Insights</h3><span>District codes are retained as provided by the source</span></div>
          <ChartResult data={districtInsights}><Suspense fallback={<AnalyticsLoading />}><DistrictInsights data={districtInsights} /></Suspense></ChartResult>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>District Application Ranking</h3><span>Districts ranked by total applications</span></div>
          <div className="analytics-grid"><ChartResult data={districtRankingData}><Suspense fallback={<AnalyticsLoading />}><DistrictRankingChart data={districtRankingData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>District-wise Scheme Distribution</h3><span>Scheme application totals by district</span></div>
          <div className="analytics-grid"><ChartResult data={districtSchemeData}><Suspense fallback={<AnalyticsLoading />}><DistrictSchemeDistributionChart data={districtSchemeData} /></Suspense></ChartResult></div>
        </section>
      </section>

      <section className="analytics-page-group" id="analytics-benefit-status">
        <div className="section-heading"><h2>Benefit Status</h2><span>Status codes retain their raw source meanings</span></div>
        <section className="analytics-section">
          <div className="analytics-grid"><ChartResult data={benefitStatusData}><Suspense fallback={<AnalyticsLoading />}><BenefitStatusChart data={benefitStatusData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>District-wise Benefit Status</h3><span>Counts grouped by district and raw benefit-status code</span></div>
          <ChartResult data={districtBenefitStatusData}><Suspense fallback={<AnalyticsLoading />}><DistrictBenefitStatusChart data={districtBenefitStatusData} /></Suspense></ChartResult>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Interactive Benefit Status Analysis</h3><span>Filters in this panel affect this analysis only</span></div>
          <Suspense fallback={<AnalyticsLoading />}><BenefitStatusAnalysis /></Suspense>
        </section>
      </section>

      <section className="analytics-page-group" id="analytics-financial">
        <div className="section-heading"><h2>Financial Data</h2><span>Recorded source amounts and payment-date activity</span></div>
        <section className="analytics-section">
          <div className="section-heading"><h3>Payment Trends</h3><span>Monthly counts across the two recorded payment date fields</span></div>
          <ChartResult data={paymentTrendsData}><Suspense fallback={<AnalyticsLoading />}><PaymentTrendsChart data={paymentTrendsData} /></Suspense></ChartResult>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Recorded Amount Summary</h3><span>Summary of amount values present in source records</span></div>
          <ChartResult data={amountSummary}><Suspense fallback={<AnalyticsLoading />}><AmountSummary data={amountSummary} /></Suspense></ChartResult>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>Scheme Amount Distribution</h3><span>Recorded amount totals by scheme</span></div>
          <div className="analytics-grid"><ChartResult data={schemeAmountData}><Suspense fallback={<AnalyticsLoading />}><SchemeAmountDistributionChart data={schemeAmountData} /></Suspense></ChartResult></div>
        </section>
        <section className="analytics-section">
          <div className="section-heading"><h3>District-wise Recorded Amount</h3><span>Recorded amount distribution across districts</span></div>
          <ChartResult data={districtAmountData}><Suspense fallback={<AnalyticsLoading />}><DistrictAmountDistributionChart data={districtAmountData} /></Suspense></ChartResult>
        </section>
      </section>

      <section className="analytics-page-group" id="analytics-processing-time">
        <div className="section-heading"><h2>Processing Time</h2><span>Processing intervals derived from available application dates</span></div>
        <Suspense fallback={<AnalyticsLoading />}><ProcessingTimeAnalytics /></Suspense>
      </section>

      <section className="analytics-page-group" id="analytics-advanced-insights">
        <div className="section-heading"><h2>Advanced Insights</h2><span>Derived indicators built from the existing aggregate data</span></div>
        <div className="insights-grid">
          <div className="insight-card">
            <p className="insight-label">Highest Application Scheme</p><h3>{highestScheme?.scheme_name || "N/A"}</h3>
            <span>{highestScheme ? `${highestScheme.total_applications.toLocaleString("en-IN")} applications` : "No data available"}</span>
          </div>
          <div className="insight-card">
            <p className="insight-label">Highest Application District</p><h3>{highestDistrict ? `District Code ${highestDistrict.distcode}` : "N/A"}</h3>
            <span>{highestDistrict ? `${highestDistrict.total_applications.toLocaleString("en-IN")} applications` : "No data available"}</span>
          </div>
          <div className="insight-card">
            <p className="insight-label">Most Common Benefit Status</p><h3>{highestBenefitStatus ? `Status code ${highestBenefitStatus.benefit_status}` : "N/A"}</h3>
            <span>{highestBenefitStatus ? `${highestBenefitStatus.total_applications.toLocaleString("en-IN")} applications` : "No data available"}</span>
          </div>
          <div className="insight-card">
            <p className="insight-label">Highest Registration Year</p><h3>{highestRegistrationYear?.reg_year || "N/A"}</h3>
            <span>{highestRegistrationYear ? `${highestRegistrationYear.total_applications.toLocaleString("en-IN")} applications` : "No data available"}</span>
          </div>
          <div className="insight-card">
            <p className="insight-label">Peak Application Month</p><h3>{peakApplicationMonth ? `${monthName} ${peakApplicationMonth.applied_year}` : "N/A"}</h3>
            <span>{peakApplicationMonth ? `${peakApplicationMonth.total_applications.toLocaleString("en-IN")} applications` : "No data available"}</span>
          </div>
        </div>
        <Suspense fallback={<AnalyticsLoading />}>
          <AdvancedInsights
            summary={summary}
            schemeData={schemeData}
            registrationYearData={registrationYearData}
            applicationTrendsData={applicationTrendsData}
            amountSummary={amountSummary}
          />
        </Suspense>
      </section>
    </div>
  );
}

export default Dashboard;
