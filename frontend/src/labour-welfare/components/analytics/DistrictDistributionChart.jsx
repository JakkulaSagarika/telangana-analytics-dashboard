import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function DistrictDistributionChart({ data = [] }) {
  const chartData = data.map((item) => ({
    ...item,
    district_name: `District Code ${item.distcode}`,
  }));

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-IN");

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>District-wise Application Distribution</h3>
        <p>Applications grouped by district code</p>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <BarChart accessibilityLayer
          data={chartData}
          layout="vertical"
          margin={{
            top: 12,
            right: 15,
            left: 5,
            bottom: 12,
          }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="#e5e1ec"
          />

          <XAxis
            type="number"
            tickFormatter={formatNumber}
            tick={{
              fontSize: 9,
              fill: "#716b80",
            }}
            tickLine={false}
            axisLine={{ stroke: "#c9c3d3" }}
          />

          <YAxis
            type="category"
            dataKey="district_name"
            width={120}
            tick={{
              fontSize: 9,
              fill: "#716b80",
            }}
            interval={0}
            tickLine={false}
            axisLine={false}
          />

          <Tooltip
            formatter={(value) => [
              formatNumber(value),
              "Total Applications",
            ]}
            contentStyle={{
              backgroundColor: "#ffffff",
              border: "1px solid #e8e1f0",
              borderRadius: "10px",
              boxShadow: "0 4px 12px rgba(48, 35, 77, 0.10)",
              padding: "10px 14px",
            }}
            labelStyle={{
              color: "#39236c",
              fontWeight: 700,
              marginBottom: "5px",
            }}
          />

          <Bar
            dataKey="total_applications"
            name="Applications"
            fill="#269b91"
            radius={[0, 6, 6, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default DistrictDistributionChart;