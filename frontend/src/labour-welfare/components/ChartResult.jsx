function ChartResult({ data, children, emptyMessage = "No results are available for this chart. Small groups may be suppressed by the dashboard privacy threshold." }) {
  const hasData = Array.isArray(data)
    ? data.length > 0
    : data != null && typeof data === "object"
      ? Object.keys(data).length > 0
      : data != null;

  return hasData
    ? children
    : <p className="chart-empty-state" role="status">{emptyMessage}</p>;
}

export default ChartResult;
