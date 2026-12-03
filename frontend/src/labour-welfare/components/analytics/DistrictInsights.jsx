function DistrictInsights({ data }) {
  if (!data) {
    return null;
  }

  const insights = [
    {
      title: "Districts Included",
      value: data.districts_included ?? "N/A",
      description: "Districts meeting the reporting threshold",
    },
    {
      title: "Highest Application District",
      value: data.highest_application_district
        ? `District Code ${data.highest_application_district.distcode}`
        : "N/A",
      description: data.highest_application_district
        ? `${data.highest_application_district.total_applications.toLocaleString("en-IN")} applications`
        : "No data available",
    },
    {
      title: "Lowest Application District",
      value: data.lowest_application_district
        ? `District Code ${data.lowest_application_district.distcode}`
        : "N/A",
      description: data.lowest_application_district
        ? `${data.lowest_application_district.total_applications.toLocaleString("en-IN")} applications`
        : "No data available",
    },
    {
      title: "Highest Recorded Amount District",
      value: data.highest_recorded_amount_district
        ? `District Code ${data.highest_recorded_amount_district.distcode}`
        : "N/A",
      description: data.highest_recorded_amount_district
        ? Number(
            data.highest_recorded_amount_district.total_recorded_amount
          ).toLocaleString("en-IN", {
            maximumFractionDigits: 2,
          })
        : "No data available",
    },
  ];

  return (
    <div className="insights-grid">
      {insights.map((item) => (
        <div className="insight-card" key={item.title}>
          <p className="insight-label">{item.title}</p>
          <h3>{item.value}</h3>
          <span>{item.description}</span>
        </div>
      ))}
    </div>
  );
}

export default DistrictInsights;