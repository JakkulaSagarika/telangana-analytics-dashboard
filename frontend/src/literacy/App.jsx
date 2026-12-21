
import { Routes, Route } from "react-router-dom";

import LiteracyDashboard from "./pages/LiteracyDashboard";
import DistrictLiteracyDetails from "./pages/DistrictLiteracyDetails";

export default function App() {
  return (
    <Routes>
      {/* Existing Literacy Dashboard */}
      <Route
        index
        element={<LiteracyDashboard />}
      />

      {/* New District Details Page */}
      <Route
        path="district/:districtName"
        element={<DistrictLiteracyDetails />}
      />
    </Routes>
  );
}
