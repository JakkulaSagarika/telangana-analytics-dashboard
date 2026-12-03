import {
  Database,
  Calculator,
  TrendingUp,
} from "lucide-react";

function AmountSummary({ data }) {
  if (!data) return null;

  const formatValue = (value) =>
    value == null ? "Suppressed" : Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });

  const summaryCards = [
    {
      title: "Records with Amount",
      value: data.records_with_amount,
      icon: Database,
      color: "purple",
      description: "Count shown only when both amount groups meet the minimum",
    },
    {
      title: "Total Recorded Amount",
      value: data.total_recorded_amount,
      icon: TrendingUp,
      color: "blue",
      description: "Shown only when the amount cohort and complement both meet 20",
    },
    {
      title: "Average Recorded Amount",
      value: data.average_recorded_amount,
      icon: Calculator,
      color: "orange",
      description: "Shown only when the amount cohort and complement both meet 20",
    },
  ];

  return (
    <div className="kpi-grid amount-summary-grid">
      {summaryCards.map((item) => {
        const Icon = item.icon;

        return (
          <div className="kpi-card" key={item.title}>
            <div className="kpi-card-content">
              <div>
                <p className="kpi-title">{item.title}</p>

                <h2 className="kpi-value">
                  {formatValue(item.value)}
                </h2>

                <span className="kpi-description">{item.description}</span>
              </div>

              <div className={`kpi-icon ${item.color}`}>
                <Icon size={24} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default AmountSummary;
