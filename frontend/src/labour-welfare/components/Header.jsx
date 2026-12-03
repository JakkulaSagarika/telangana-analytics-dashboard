import emblem from "../assets/images/telangana_state_emblem.png";
import constructionBanner from "../assets/images/telangana_dashboard_header_banner.png";
import { Link } from "react-router-dom";

function Header() {
  return (
    <header className="dashboard-header">
      <Link
        to="/landing"
        className="labour-home-button"
        aria-label="Back to portal home"
        title="Back to portal home"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 12H5m0 0 7 7m-7-7 7-7" />
        </svg>
      </Link>

      {/* Left: Government Branding */}
      <div className="header-brand">
        <img
          src={emblem}
          alt="Telangana State Emblem"
          className="brand-logo"
        />

        <div className="header-brand-text">
          <p className="government-name">Government of Telangana</p>
          <h2>Labour Department</h2>
        </div>
      </div>

      {/* Centre: Dashboard Title */}
      <div className="header-dashboard-title">
        <h1>Labour Welfare Schemes Dashboard</h1>
        <p>Welfare • Security • Empowerment for Construction Workers</p>
      </div>

      {/* Right: Construction Image */}
      <div className="header-construction-image">
        <img
          src={constructionBanner}
          alt="Construction workers and Charminar"
        />
      </div>
    </header>
  );
}

export default Header;
