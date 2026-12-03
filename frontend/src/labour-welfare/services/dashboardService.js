import api from "./api";

// Share short-lived GET responses across dashboard and analytics widgets.
// This prevents composed chart components from re-requesting the same
// aggregate endpoint after the page-level data load has completed.
const GET_CACHE_TTL_MS = 30_000;
const getCache = new Map();

const cachedGet = (endpoint, config = {}) => {
  const params = config.params || {};
  const query = Object.keys(params)
    .sort()
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join("&");
  const key = query ? `${endpoint}?${query}` : endpoint;
  const now = Date.now();
  const cached = getCache.get(key);

  if (cached && cached.expiresAt > now) return cached.promise;

  const promise = api.get(endpoint, config)
    .then((response) => {
      getCache.set(key, { promise: Promise.resolve(response), expiresAt: Date.now() + GET_CACHE_TTL_MS });
      return response;
    })
    .catch((error) => {
      getCache.delete(key);
      throw error;
    });

  getCache.set(key, { promise, expiresAt: Number.POSITIVE_INFINITY });
  return promise;
};

// Dashboard summary
export const getDashboardSummary = () =>
  cachedGet("dashboard-summary/");

// Scheme analytics
export const getSchemeDistribution = () =>
  cachedGet("scheme-distribution/");

// Subscheme analytics
export const getSubSchemeDistribution = () =>
  cachedGet("subscheme-distribution/");

// District analytics
export const getDistrictDistribution = () =>
  cachedGet("district-distribution/");

// Benefit status analytics
export const getBenefitStatusDistribution = () =>
  cachedGet("benefit-status-distribution/");

// Registration trends
export const getRegistrationYearDistribution = () =>
  cachedGet("registration-year-distribution/");

// Application trends
export const getApplicationTrends = () =>
  cachedGet("application-trends/");

// Scheme list
export const getSchemes = () =>
  cachedGet("schemes/");

// Subscheme list
export const getSubSchemes = () =>
  cachedGet("subschemes/");

// Resolve every paginated lookup row without changing the existing list API
// response contract used elsewhere in the dashboard.
const getAllPages = async (endpoint) => {
  const results = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage) {
    const response = page === 1
      ? await cachedGet(endpoint)
      : await api.get(endpoint, { params: { page } });
    const pageData = response.data;
    const pageResults = Array.isArray(pageData) ? pageData : pageData.results || [];
    results.push(...pageResults);
    hasNextPage = !Array.isArray(pageData) && Boolean(pageData.next);
    page += 1;
  }

  return results;
};

export const getAllSchemes = () => getAllPages("schemes/");

export const getAllSubSchemes = () => getAllPages("subschemes/");

export const getWorkerRecords = (filters = {}) =>
  api.get("worker-records/", { params: filters });

// Phase 14: Date analytics
export const getDateAnalytics = () =>
  cachedGet("date-analytics/");

// Phase 14: Approval trends
export const getApprovalTrends = () =>
  cachedGet("approval-trends/");

// Phase 14: Verification trends
export const getVerificationTrends = () =>
  cachedGet("verification-trends/");

// Phase 14: Payment trends
export const getPaymentTrends = () =>
  cachedGet("payment-trends/");

// Phase 14: Amount summary
export const getAmountSummary = () =>
  cachedGet("amount-summary/");

// Phase 14: Scheme amount distribution
export const getSchemeAmountDistribution = () =>
  cachedGet("scheme-amount-distribution/");

// Phase 15: District Ranking
export const getDistrictRanking = () =>
  cachedGet("district-ranking/");

// Phase 15: District-wise Scheme Distribution
export const getDistrictSchemeDistribution = () =>
  cachedGet("district-scheme-distribution/");

// Phase 15: District-wise Benefit Status
export const getDistrictBenefitStatus = () =>
  cachedGet("district-benefit-status/");

// Phase 15: District-wise Recorded Amount
export const getDistrictAmountDistribution = () =>
  cachedGet("district-amount-distribution/");

// Phase 15: District Insights
export const getDistrictInsights = () =>
  cachedGet("district-insights/");
// Phase 16: Interactive Application Analytics
export const getFilteredApplicationAnalytics = (filters = {}) =>
  cachedGet("filtered-application-analytics/", {
    params: filters,
  });
  // Phase 18: Benefit Status Analysis
export const getBenefitStatusAnalysis = (filters = {}) =>
  cachedGet("benefit-status-analysis/", {
    params: filters,
  });
// Phase 19: Application Processing Time Analysis
export const getProcessingTimeAnalytics = () =>
  cachedGet("processing-time-analytics/");
