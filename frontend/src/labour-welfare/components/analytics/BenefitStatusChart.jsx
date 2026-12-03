import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function BenefitStatusChart({ data }) {
  const chartData = data.map((item) => ({
    ...item,
    status_name: `Benefit Status ${item.benefit_status}`,
  }));

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Benefit Status Distribution</h3>
        <p>Applications grouped by benefit status code</p>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <BarChart accessibilityLayer
          data={chartData}
          layout="vertical"
          margin={{ top: 10, right: 30, left: 20, bottom: 10 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
          />

          <XAxis type="number" />

          <YAxis
            type="category"
            dataKey="status_name"
            width={150}
            tick={{ fontSize: 12 }}
          />

          <Tooltip
            formatter={(value) => [
              Number(value).toLocaleString("en-IN"),
              "Total Applications",
            ]}
          />

          <Bar
            dataKey="total_applications"
            name="Applications"
            fill="#e59b35"
            radius={[0, 6, 6, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default BenefitStatusChart;
