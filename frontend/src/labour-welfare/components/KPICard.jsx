function KPICard({ title, value, icon: Icon, color, description }) {
  return (
    <div className="kpi-card">
      <div className="kpi-card-content">
        <div>
          <p className="kpi-title">{title}</p>
          <h2 className="kpi-value">{value}</h2>
          <span className="kpi-description">{description}</span>
        </div>

        <div className={`kpi-icon ${color}`}>
          <Icon size={24} />
        </div>
      </div>
    </div>
  );
}

export default KPICard;