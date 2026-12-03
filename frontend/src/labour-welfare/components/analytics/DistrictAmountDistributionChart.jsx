import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function DistrictAmountDistributionChart({ data }) {
  const chartData = data.map((item) => ({
    ...item,
    district_name: `District Code ${item.distcode}`,
  }));

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>District-wise Recorded Amount</h3>
        <p>Total recorded amount grouped by district</p>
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

          <XAxis
  type="number"
  tickFormatter={(value) =>
    Number(value).toLocaleString("en-IN")
  }
/>

          <YAxis
            type="category"
            dataKey="district_name"
            width={130}
            tick={{ fontSize: 12 }}
          />

          <Tooltip
            formatter={(value, name) => [
              Number(value).toLocaleString("en-IN", {
                maximumFractionDigits: 2,
              }),
              name,
            ]}
          />

          <Bar
            dataKey="total_recorded_amount"
            name="Total Recorded Amount"
            fill="#4386c6"
            radius={[0, 6, 6, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default DistrictAmountDistributionChart;
