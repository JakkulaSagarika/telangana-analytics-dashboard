import {
  FileText,
  ClipboardCheck,
  CheckCircle,
  CreditCard,
  CalendarDays,
  Database,
} from "lucide-react";

function DateAnalytics({ data }) {
  if (!data) return null;

  const dateCards = [
    {
      title: "Total Records",
      value: data.total_records,
      icon: Database,
      color: "purple",
    },
    {
      title: "Application Dates",
      value: data.application_dates,
      icon: FileText,
      color: "blue",
    },
    {
      title: "Verification Dates",
      value: data.verification_dates,
      icon: ClipboardCheck,
      color: "orange",
    },
    {
      title: "Approval Dates",
      value: data.approval_dates,
      icon: CheckCircle,
      color: "green",
    },
    {
      title: "Payment Dates",
      value: data.payment_dates,
      icon: CreditCard,
      color: "teal",
    },
    {
      title: "Date Payment Records",
      value: data.date_payment_records,
      icon: CalendarDays,
      color: "red",
    },
  ];

  return (
    <div className="kpi-grid date-analytics-grid">
      {dateCards.map((item) => {
        const Icon = item.icon;

        return (
          <div className="kpi-card" key={item.title}>
            <div className="kpi-card-content">
              <div>
                <p className="kpi-title">{item.title}</p>
                <h2 className="kpi-value">
                  {item.value == null ? "Suppressed" : item.value.toLocaleString("en-IN")}
                </h2>
                <span className="kpi-description">
                  {item.value == null ? "A group or its complement is below 20 records" : "Records with available dates"}
                </span>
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

export default DateAnalytics;
