import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function RegistrationYearChart({ data }) {
  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Year-wise Registration Distribution</h3>
        <p>Applications registered across different years</p>
      </div>

      <ResponsiveContainer width="100%" height={380}>
        <BarChart accessibilityLayer
          data={data}
          margin={{ top: 15, right: 20, left: 10, bottom: 15 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
          />

          <XAxis
            dataKey="reg_year"
            tick={{ fontSize: 11 }}
          />

          <YAxis />

          <Tooltip
            formatter={(value) => [
              Number(value).toLocaleString("en-IN"),
              "Total Applications",
            ]}
          />

          <Bar
            dataKey="total_applications"
            name="Applications"
            fill="#3974c6"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default RegistrationYearChart;