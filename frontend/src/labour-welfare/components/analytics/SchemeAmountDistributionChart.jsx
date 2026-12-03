import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function SchemeAmountDistributionChart({ data }) {
  // Preserve privacy suppression for groups below 20 records.
  const chartData = data
    .filter((item) => item.records_with_amount >= 20)
    .map((item) => ({
      ...item,
      scheme_label: item.scheme_name,
    }));

  const formatValue = (value) =>
    Number(value || 0).toLocaleString("en-IN");

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Recorded Amount by Scheme</h3>
        <p>Distribution of recorded amounts across scheme names</p>
      </div>

      <ResponsiveContainer width="100%" height={420}>
        <BarChart accessibilityLayer
          data={chartData}
          layout="vertical"
          margin={{ top: 15, right: 30, left: 30, bottom: 15 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
          />

          <XAxis
            type="number"
            tickFormatter={formatValue}
          />

          <YAxis
            type="category"
            dataKey="scheme_label"
            width={220}
            tick={{ fontSize: 11 }}
            interval={0}
          />

          <Tooltip
            formatter={(value, name) => [
              formatValue(value),
              name,
            ]}
          />

          <Bar
            dataKey="total_recorded_amount"
            name="Total Recorded Amount"
            fill="#7046a5"
            radius={[0, 6, 6, 0]}
          />
        </BarChart>
      </ResponsiveContainer>

      <p className="kpi-description">
        Scheme groups with fewer than 20 records are suppressed.
      </p>
    </div>
  );
}

export default SchemeAmountDistributionChart;