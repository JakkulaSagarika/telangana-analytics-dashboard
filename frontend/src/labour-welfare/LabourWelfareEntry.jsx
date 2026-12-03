import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import DashboardLayout from "./layouts/DashboardLayout";
import PageErrorBoundary from "./components/PageErrorBoundary";
import "./styles/labour-welfare.css";

const OverviewDashboard = lazy(() => import("./pages/OverviewDashboard"));
const Schemes = lazy(() => import("./pages/Schemes"));
const Applications = lazy(() => import("./pages/Applications"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Reports = lazy(() => import("./pages/Reports"));

function LabourWelfareEntry() {
  return (
    <div className="labour-welfare-root">
      <Suspense fallback={<div className="analytics-loading" role="status">Loading Labour Welfare dashboard...</div>}>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route index element={<PageErrorBoundary><OverviewDashboard /></PageErrorBoundary>} />
            <Route path="schemes" element={<PageErrorBoundary><Schemes /></PageErrorBoundary>} />
            <Route path="applications" element={<PageErrorBoundary><Applications /></PageErrorBoundary>} />
            <Route path="analytics" element={<PageErrorBoundary><Analytics /></PageErrorBoundary>} />
            <Route path="reports" element={<PageErrorBoundary><Reports /></PageErrorBoundary>} />
          </Route>
          <Route path="*" element={<Navigate to="/labour-welfare" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}

export default LabourWelfareEntry;
