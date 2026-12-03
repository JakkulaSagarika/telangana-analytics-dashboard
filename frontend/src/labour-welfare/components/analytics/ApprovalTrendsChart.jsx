import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function ApprovalTrendsChart({ data }) {
  const chartData = data.map((item) => {
    const date = new Date(
      item.approved_date__year,
      item.approved_date__month - 1,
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

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Monthly Approval Trends</h3>
        <p>Monthly records grouped by approval date</p>
      </div>

      <ResponsiveContainer width="100%" height={420}>
        <LineChart accessibilityLayer
          data={chartData}
          margin={{ top: 15, right: 25, left: 10, bottom: 15 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
          />

          <XAxis
            dataKey="month_label"
            interval={5}
            tick={{ fontSize: 10 }}
            angle={-25}
            textAnchor="end"
            height={65}
          />

          <YAxis />

          <Tooltip
            labelFormatter={(label) => `Month: ${label}`}
            formatter={(value) => [
              Number(value).toLocaleString("en-IN"),
              "Records with Approval Dates",
            ]}
          />

          <Line
            type="monotone"
            dataKey="total_approvals"
            name="Approval Records"
            stroke="#7046a5"
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default ApprovalTrendsChart;