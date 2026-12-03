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

function DistrictSchemeDistributionChart({ data }) {
  const schemes = [
    ...new Map(
      data.map((item) => [
        item.scheme_code,
        {
          scheme_code: item.scheme_code,
          scheme_name: item.scheme_name,
        },
      ])
    ).values(),
  ];

  const districts = [...new Set(data.map((item) => item.distcode))];

  const chartData = districts.map((districtCode) => {
    const districtData = {
      district_name: `District Code ${districtCode}`,
    };

    schemes.forEach((scheme) => {
      const record = data.find(
        (item) =>
          item.distcode === districtCode &&
          item.scheme_code === scheme.scheme_code
      );

      districtData[`scheme_${scheme.scheme_code}`] =
        record?.total_applications ?? null;
    });

    return districtData;
  });

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <h3>District-wise Scheme Distribution</h3>
        <p>Application distribution across schemes by district</p>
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

          {schemes.map((scheme, index) => (
            <Bar
              key={scheme.scheme_code}
              dataKey={`scheme_${scheme.scheme_code}`}
              name={scheme.scheme_name}
              fill={
                [
                  "#269b91",
                  "#4386c6",
                  "#e6a23c",
                  "#8e70c1",
                  "#d66b78",
                  "#5b9bd5",
                ][index % 6]
              }
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default DistrictSchemeDistributionChart;