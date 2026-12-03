import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

function DistrictBenefitStatusChart({ data }) {
  const statuses = [
    ...new Set(data.map((item) => item.benefit_status)),
  ];

  const districts = [
    ...new Set(data.map((item) => item.distcode)),
  ];

  const chartData = districts.map((districtCode) => {
    const districtData = {
      district_name: `District Code ${districtCode}`,
    };

    statuses.forEach((statusCode) => {
      const record = data.find(
        (item) =>
          item.distcode === districtCode &&
          item.benefit_status === statusCode
      );

      districtData[`status_${statusCode}`] =
        record?.total_applications ?? null;
    });

    return districtData;
  });

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>District-wise Benefit Status</h3>
        <p>Application distribution by benefit status code</p>
      </div>

      <ResponsiveContainer width="100%" height={450}>
        <BarChart accessibilityLayer
          data={chartData}
          margin={{ top: 20, right: 25, left: 10, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" />

          <XAxis
            dataKey="district_name"
            tick={{ fontSize: 11 }}
          />

          <YAxis />

          <Tooltip
            formatter={(value) => [
              Number(value).toLocaleString("en-IN"),
              "Applications",
            ]}
          />

          <Legend
  wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
  iconSize={10}
/>

          {statuses.map((statusCode, index) => (
            <Bar
              key={statusCode}
              dataKey={`status_${statusCode}`}
              name={`Status Code ${statusCode}`}
              fill={
  [
    "#E69F00",
    "#56B4E9",
    "#009E73",
    "#F0E442",
    "#0072B2",
    "#D55E00",
    "#CC79A7",
    "#666666",
    "#8B5CF6",
    "#14B8A6",
  ][index % 10]
}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default DistrictBenefitStatusChart;