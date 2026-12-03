import { Outlet } from "react-router-dom";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";

function DashboardLayout() {
  return (
    <div className="dashboard-layout">
      <a className="skip-to-content" href="#dashboard-main">Skip to main content</a>
      <Header />

      <div className="dashboard-body">
        <Sidebar />

        <main className="dashboard-main" id="dashboard-main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
