import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// Format long scheme names across multiple lines.
const wrapLabel = (label, maxLength = 21) => {
  const words = String(label || "").split(" ");
  const lines = [];
  let currentLine = "";

  words.forEach((word) => {
    const testLine = currentLine
      ? `${currentLine} ${word}`
      : word;

    if (testLine.length > maxLength && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
};

function SchemeDistributionChart({ data = [] }) {
  const formatNumber = (value) =>
    Number(value || 0).toLocaleString("en-IN");

  const renderSchemeLabel = ({ x, y, payload }) => {
    const lines = wrapLabel(payload.value);

    return (
      <g>
        <text
          x={x}
          y={y}
          textAnchor="end"
          fill="#716b80"
          fontSize={10}
        >
          {lines.map((line, index) => (
            <tspan
              key={`${line}-${index}`}
              x={x}
              dy={
                index === 0
                  ? `${-((lines.length - 1) * 5)}`
                  : 11
              }
            >
              {line}
            </tspan>
          ))}
        </text>
      </g>
    );
  };

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>Scheme-wise Application Distribution</h3>
        <p>Applications registered under each welfare scheme</p>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <BarChart accessibilityLayer
          data={data}
          layout="vertical"
          margin={{
            top: 12,
            right: 18,
            left: 8,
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
            dataKey="scheme_name"
            width={155}
            tick={renderSchemeLabel}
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
            fill="#7046a5"
            radius={[0, 6, 6, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default SchemeDistributionChart;