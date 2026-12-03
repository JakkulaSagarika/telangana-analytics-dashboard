import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function ApplicationTrendsChart({ data = [] }) {
  const chartData = data.map((item) => {
    const date = new Date(
      item.applied_date__year,
      item.applied_date__month - 1,
      1
    );

    return {
      ...item,
      month_label: date.toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      }),
    };
  });

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-IN");

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Monthly Application Trends</h3>
        <p>Monthly applications based on application date</p>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <LineChart accessibilityLayer
          data={chartData}
          margin={{
            top: 15,
            right: 15,
            left: 5,
            bottom: 10,
          }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#e5e1ec"
          />

          <XAxis
            dataKey="month_label"
            interval="preserveStartEnd"
            minTickGap={25}
            tick={{
              fontSize: 10,
              fill: "#716b80",
            }}
            tickLine={false}
            axisLine={{ stroke: "#c9c3d3" }}
            angle={-30}
            textAnchor="end"
            height={60}
          />

          <YAxis
            tickFormatter={formatNumber}
            tick={{
              fontSize: 10,
              fill: "#716b80",
            }}
            tickLine={false}
            axisLine={false}
            width={45}
          />

          <Tooltip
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
            labelFormatter={(label) => `Month: ${label}`}
            formatter={(value) => [
              formatNumber(value),
              "Total Applications",
            ]}
          />

          <Line
            type="monotone"
            dataKey="total_applications"
            name="Applications"
            stroke="#7046a5"
            strokeWidth={2.5}
            dot={false}
            activeDot={{
              r: 5,
              stroke: "#ffffff",
              strokeWidth: 2,
              fill: "#7046a5",
            }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default ApplicationTrendsChart;