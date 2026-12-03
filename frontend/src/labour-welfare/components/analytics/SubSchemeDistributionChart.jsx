import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function SubSchemeDistributionChart({ data }) {
  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Subscheme-wise Application Distribution</h3>
        <p>Applications registered under individual subschemes</p>
      </div>

      <ResponsiveContainer width="100%" height={450}>
        <BarChart accessibilityLayer
          data={data}
          layout="vertical"
          margin={{ top: 10, right: 25, left: 15, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />

          <XAxis type="number" />

          <YAxis
            type="category"
            dataKey="subscheme_name"
            width={240}
            tick={{ fontSize: 10 }}
          />

          <Tooltip
  formatter={(value) => [
    Number(value).toLocaleString("en-IN"),
    "Total Applications",
  ]}
/>

          <Bar
            dataKey="total_applications"
            fill="#3974c6"
            radius={[0, 6, 6, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default SubSchemeDistributionChart;