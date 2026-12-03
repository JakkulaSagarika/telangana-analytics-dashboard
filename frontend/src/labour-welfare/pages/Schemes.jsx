import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import PageHeading from "../components/PageHeading";
import RetryMessage from "../components/RetryMessage";
import {
  getAllSchemes,
  getAllSubSchemes,
  getSchemeDistribution,
  getSubSchemeDistribution,
} from "../services/dashboardService";

const formatCount = (value) => Number(value || 0).toLocaleString("en-IN");

function Schemes() {
  const [catalog, setCatalog] = useState(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getAllSchemes(),
      getAllSubSchemes(),
      getSchemeDistribution(),
      getSubSchemeDistribution(),
    ]).then((results) => {
      if (!active) return;
      const values = results.map((result) => result.status === "fulfilled" ? result.value : null);
      const [schemeResult, subschemeResult, schemeCountsResult, subschemeCountsResult] = results;
      const [schemesResponse, subschemesResponse, schemeCountsResponse, subschemeCountsResponse] = values;
      const schemes = schemeResult.status === "fulfilled" ? schemesResponse : [];
      const subschemes = subschemeResult.status === "fulfilled" ? subschemesResponse : [];
      const schemeCountData = schemeCountsResult.status === "fulfilled" ? schemeCountsResponse.data : {};
      const subschemeCountData = subschemeCountsResult.status === "fulfilled" ? subschemeCountsResponse.data : {};

      const schemeCountMap = new Map(
        (schemeCountData.scheme_distribution || []).map((item) => [
          String(item.scheme_code),
          Number(item.total_applications || 0),
        ])
      );
      const subschemeCountMap = new Map(
        (subschemeCountData.subscheme_distribution || []).map((item) => [
          `${item.scheme_code}/${item.subscheme_code}`,
          Number(item.total_applications || 0),
        ])
      );
      const schemeCodes = new Set(schemes.map((scheme) => String(scheme.scheme_code)));

      const schemeRows = schemes.map((scheme) => ({
        ...scheme,
        recordCount: schemeCountMap.get(String(scheme.scheme_code)) || 0,
        subschemes: subschemes
          .filter((subscheme) => String(subscheme.scheme_code) === String(scheme.scheme_code))
          .map((subscheme) => ({
            ...subscheme,
            recordCount: subschemeCountMap.get(`${subscheme.scheme_code}/${subscheme.subscheme_code}`) || 0,
          })),
      }));

      const unmatchedByCode = new Map();
      schemeCountMap.forEach((recordCount, code) => {
        if (!schemeCodes.has(code)) unmatchedByCode.set(code, { code, recordCount, subschemes: [] });
      });
      subschemes.forEach((subscheme) => {
        const code = String(subscheme.scheme_code);
        if (schemeCodes.has(code)) return;
        if (!unmatchedByCode.has(code)) unmatchedByCode.set(code, {
          code,
          recordCount: schemeCountMap.get(code) || 0,
          subschemes: [],
        });
        unmatchedByCode.get(code).subschemes.push({
          ...subscheme,
          recordCount: subschemeCountMap.get(`${subscheme.scheme_code}/${subscheme.subscheme_code}`) || 0,
        });
      });
      const unmatchedCodes = [...unmatchedByCode.values()].sort((a, b) => Number(a.code) - Number(b.code));

      setCatalog({ schemes: schemeRows, unmatchedCodes });
      const labels = ["scheme list", "subscheme list", "scheme counts", "subscheme counts"];
      const failed = results.flatMap((result, index) => {
        if (result.status === "fulfilled") return [];
        console.error(`Scheme ${labels[index]} API Error:`, result.reason);
        return [labels[index]];
      });
      setError(failed.length ? `Some scheme details are unavailable: ${failed.join(", ")}.` : "");
    }).finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [retryKey]);

  const retryCatalog = () => {
    setLoading(true);
    setRetryKey((key) => key + 1);
  };

  const categories = useMemo(() => {
    if (!catalog) return [];
    return [...new Set(catalog.schemes.map((scheme) => String(scheme.scheme_type || "").trim()).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right, "en"));
  }, [catalog]);

  const filteredSchemes = useMemo(() => {
    if (!catalog) return [];
    const query = search.trim().toLocaleLowerCase();

    return catalog.schemes.flatMap((scheme) => {
      const schemeCategory = String(scheme.scheme_type || "").trim();
      if (category !== "all" && schemeCategory !== category) return [];

      const matchingSubschemes = scheme.subschemes.filter((subscheme) =>
        `${subscheme.subscheme_code} ${subscheme.subscheme_desc}`.toLocaleLowerCase().includes(query)
      );
      const matchesScheme = `${scheme.scheme_code} ${scheme.scheme_desc} ${schemeCategory}`
        .toLocaleLowerCase().includes(query);

      if (query && !matchesScheme && matchingSubschemes.length === 0) return [];
      return [{ ...scheme, visibleSubschemes: query && !matchesScheme ? matchingSubschemes : scheme.subschemes }];
    });
  }, [catalog, category, search]);

  const visibleUnmatchedCodes = useMemo(() => {
    if (!catalog || category !== "all") return [];
    const query = search.trim().toLocaleLowerCase();
    return catalog.unmatchedCodes.filter(({ code, subschemes }) =>
      !query || `source scheme code ${code} ${subschemes.map((item) => `${item.subscheme_code} ${item.subscheme_desc}`).join(" ")}`
        .toLocaleLowerCase().includes(query)
    );
  }, [catalog, category, search]);

  const resetFilters = () => {
    setSearch("");
    setCategory("all");
  };

  return (
    <div className="dashboard-content">
      <PageHeading
        title="Welfare Schemes"
        description="Browse scheme categories, subschemes, and aggregated application record counts"
      />

      <section className="schemes-catalog" aria-label="Scheme catalogue">
        <div className="schemes-toolbar">
          <div className="schemes-search">
            <Search size={18} aria-hidden="true" />
            <label className="visually-hidden" htmlFor="scheme-search">Search schemes, categories, or subschemes</label>
            <input
              id="scheme-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search schemes, categories, or subschemes"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </div>
          <label className="schemes-category-filter" htmlFor="scheme-category">
            <span>Category</span>
            <select id="scheme-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">All categories</option>
              {categories.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="schemes-reset-button"
            onClick={resetFilters}
            disabled={!search && category === "all"}
          >
            Clear filters
          </button>
        </div>

        {loading && <div className="analytics-loading" role="status" aria-live="polite">Loading scheme catalogue...</div>}
        {error && <RetryMessage message={error} onRetry={retryCatalog} />}
        {catalog && (
          <>
            <p className="schemes-result-count" aria-live="polite">
              Showing {formatCount(filteredSchemes.length)} of {formatCount(catalog.schemes.length)} schemes
            </p>
            <div className="schemes-list">
              {filteredSchemes.map((scheme) => (
                <details className="scheme-card" key={scheme.scheme_code}>
                  <summary>
                    <span className="scheme-card-title">
                      <strong>{scheme.scheme_desc}</strong>
                      <small>Scheme code {scheme.scheme_code} · {scheme.scheme_type || "Category not provided"}</small>
                    </span>
                    <span className="scheme-card-count">
                      <strong>{formatCount(scheme.recordCount)}</strong>
                      <small>records</small>
                    </span>
                    <span className="scheme-card-expand" aria-hidden="true">Details</span>
                  </summary>
                  <div className="scheme-card-details">
                    <div className="scheme-detail-summary">
                      <span><small>Category</small><strong>{scheme.scheme_type || "Not provided"}</strong></span>
                      <span><small>Subschemes</small><strong>{formatCount(scheme.subschemes.length)}</strong></span>
                      <span><small>Scheme records</small><strong>{formatCount(scheme.recordCount)}</strong></span>
                    </div>
                    <h3>Subschemes</h3>
                    {scheme.visibleSubschemes.length ? (
                      <div className="subscheme-list">
                        {scheme.visibleSubschemes.map((subscheme) => (
                          <div className="subscheme-row" key={`${subscheme.scheme_code}-${subscheme.subscheme_code}`}>
                            <span>
                              <strong>{subscheme.subscheme_desc}</strong>
                              <small>Subscheme code {subscheme.subscheme_code}</small>
                            </span>
                            <span className="subscheme-record-count">{formatCount(subscheme.recordCount)} records</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="scheme-empty-state">No subschemes are listed for this scheme in the lookup data.</p>
                    )}
                  </div>
                </details>
              ))}
              {filteredSchemes.length === 0 && visibleUnmatchedCodes.length === 0 && <p className="scheme-empty-state" role="status">No schemes match the current search and category filters.</p>}
            </div>
            {visibleUnmatchedCodes.length > 0 && (
              <aside className="unmatched-scheme-codes">
                <h2>Records with unmatched scheme codes</h2>
                <p>These source codes have no matching scheme description in the lookup data. Their source subschemes and aggregate counts are shown without assigning an inferred scheme name.</p>
                <ul>
                  {visibleUnmatchedCodes.map(({ code, recordCount, subschemes: unmatchedSubschemes }) => (
                    <li key={code}>
                      <strong>Source scheme code {code}</strong>: {formatCount(recordCount)} records
                      {unmatchedSubschemes.length > 0 && (
                        <ul>
                          {unmatchedSubschemes.map((subscheme) => (
                            <li key={`${code}-${subscheme.subscheme_code}`}>
                              {subscheme.subscheme_desc} (subscheme code {subscheme.subscheme_code}): {formatCount(subscheme.recordCount)} records
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            {filteredSchemes.length === 0 && visibleUnmatchedCodes.length === 0 && (
              <div className="scheme-empty-state">No schemes match the current search and category filters.</div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default Schemes;
