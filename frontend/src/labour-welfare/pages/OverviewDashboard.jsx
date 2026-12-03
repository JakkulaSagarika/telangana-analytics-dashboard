import { useEffect, useState } from "react";
import {
  CheckCircle,
  ClipboardList,
  Clock,
  FileText,
  Layers,
  TrendingUp,
} from "lucide-react";
import KPICard from "../components/KPICard";
import PageHeading from "../components/PageHeading";
import ApplicationTrendsChart from "../components/analytics/ApplicationTrendsChart";
import SchemeDistributionChart from "../components/analytics/SchemeDistributionChart";
import DistrictDistributionChart from "../components/analytics/DistrictDistributionChart";
import RetryMessage from "../components/RetryMessage";
import ChartResult from "../components/ChartResult";
import {
  getDashboardSummary,
  getSchemeDistribution,
  getSchemes,
  getDistrictDistribution,
  getApplicationTrends,
} from "../services/dashboardService";

function OverviewDashboard() {
  const [overview, setOverview] = useState(null);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getDashboardSummary(),
      getSchemeDistribution(),
      getSchemes(),
      getDistrictDistribution(),
      getApplicationTrends(),
    ]).then((results) => {
      if (!active) return;
      const [summaryResult, schemeDistributionResult, schemesResult, districtsResult, applicationsResult] = results;
      const value = (result) => result.status === "fulfilled" ? result.value.data : {};
      const summary = value(summaryResult);
      const schemeList = value(schemesResult).results || [];
      const schemeData = (value(schemeDistributionResult).scheme_distribution || []).map((item) => {
        const scheme = schemeList.find((entry) => entry.scheme_code === item.scheme_code);
        return {
          scheme_name: scheme?.scheme_desc || `Scheme ${item.scheme_code}`,
          total_applications: Number(item.total_applications || 0),
        };
      });
      const applicationTrendsData = (value(applicationsResult).application_trends || [])
        .map((item) => ({
          ...item,
          applied_year: item.applied_date__year,
          applied_month: item.applied_date__month,
        }))
        .sort((a, b) => a.applied_year - b.applied_year || a.applied_month - b.applied_month);

      setOverview({
        summary: summaryResult.status === "fulfilled" ? summary : null,
        schemeData,
        districtData: value(districtsResult).district_distribution || [],
        applicationTrendsData,
      });
      const failed = results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [];
        console.error("Dashboard API Error:", result.reason);
        return [["summary", "scheme distribution", "scheme list", "district distribution", "application trends"][index]];
      });
      setErrors(failed);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retryKey]);

  const retryDashboard = () => {
    setLoading(true);
    setRetryKey((key) => key + 1);
  };

  if (loading && !overview) return <div className="dashboard-content"><div className="analytics-loading" role="status" aria-live="polite">Loading dashboard...</div></div>;

  const { summary } = overview || {};
  const displayCount = (value) => value == null ? "Suppressed" : Number(value).toLocaleString("en-IN");
  const kpis = summary ? [
    { title: "Total Applications", value: displayCount(summary.total_applications), icon: FileText, color: "purple", description: "Counts below the public minimum are suppressed" },
    { title: "Total Schemes", value: summary.total_schemes, icon: Layers, color: "blue", description: "Available schemes" },
    { title: "Total Subschemes", value: summary.total_subschemes, icon: ClipboardList, color: "orange", description: "Available subschemes" },
    { title: "Approved Applications", value: displayCount(summary.approved_applications), icon: CheckCircle, color: "green", description: "Suppressed if either approval group is below 20" },
    { title: "Pending Applications", value: displayCount(summary.pending_applications), icon: Clock, color: "red", description: "Suppressed if either approval group is below 20" },
    { title: "Approval Rate", value: summary.approval_rate == null ? "Suppressed" : `${summary.approval_rate}%`, icon: TrendingUp, color: "teal", description: "Shown only when both approval groups meet the minimum" },
  ] : [];

  return (
    <div className="dashboard-content">
      <PageHeading
        title="Telangana Labour Welfare Schemes"
        description="Construction Workers Welfare Board — Scheme Applications & Benefits Overview"
      />
      {errors.length > 0 && <RetryMessage message={`Some dashboard data could not be loaded: ${errors.join(", ")}. Other sections remain available.`} onRetry={retryDashboard} />}
      {summary ? <section className="kpi-section">
        <div className="section-heading"><h2>Dashboard Overview</h2><span>Key Performance Indicators</span></div>
        <div className="kpi-grid">{kpis.map((item) => <KPICard key={item.title} {...item} />)}</div>
      </section> : <p className="chart-empty-state" role="status">Dashboard totals are unavailable. Use the retry action above to reload them.</p>}
      <section className="overview-analytics-section">
        <div className="section-heading"><h2>Analytics Overview</h2><span>Applications, schemes and district distribution</span></div>
        <div className="overview-analytics-grid">
          <ChartResult data={overview?.applicationTrendsData}><ApplicationTrendsChart data={overview?.applicationTrendsData || []} /></ChartResult>
          <ChartResult data={overview?.schemeData}><SchemeDistributionChart data={overview?.schemeData || []} /></ChartResult>
          <ChartResult data={overview?.districtData}><DistrictDistributionChart data={overview?.districtData || []} /></ChartResult>
        </div>
      </section>
    </div>
  );
}

export default OverviewDashboard;
