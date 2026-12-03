import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function PaymentTrendsChart({ data }) {
  if (!data) return null;

  const formatChartData = (records, yearKey, monthKey, valueKey) =>
    records.map((item) => {
      const date = new Date(
        item[yearKey],
        item[monthKey] - 1,
        1
      );

      return {
        ...item,
        month_label: date.toLocaleDateString("en-IN", {
          month: "short",
          year: "numeric",
        }),
        total: item[valueKey],
      };
    });

  const paymentDateData = formatChartData(
    data.payment_date_trends,
    "payment_date__year",
    "payment_date__month",
    "total_records"
  );

  const datePaymentData = formatChartData(
    data.date_payment_trends,
    "date_payment__year",
    "date_payment__month",
    "total_records"
  );

  const renderChart = (chartData, title, description, color) => (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>

      <ResponsiveContainer width="100%" height={380}>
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
              "Records",
            ]}
          />

          <Line
            type="monotone"
            dataKey="total"
            name="Records"
            stroke={color}
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="analytics-grid two-column">
      {renderChart(
        paymentDateData,
        "Payment Date Trends",
        "Monthly records grouped by payment_date",
        "#168b83"
      )}

      {renderChart(
        datePaymentData,
        "Date Payment Trends",
        "Monthly records grouped by date_payment",
        "#7046a5"
      )}
    </div>
  );
}

export default PaymentTrendsChart;