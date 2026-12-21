
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  ReferenceLine,
} from "recharts";

import "../styles/LiteracyDashboard.css";
import literacyBg from "../../assets/images/Literacy bg.jpeg";

function normalize(name) {
  return String(name || "")
    .toUpperCase()
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Map names to their corresponding PostgreSQL district names
const districtAliases = {
  "RAJANNA SIRCILLA": "RAJANNA",
  "JOGULAMBA GADWAL": "JOGULAMBA",
  "BHADRADRI KOTHAGUDEM": "BHADRADRI",
  "JAYASHANKAR BHUPALPALLY": "JAYASHANKAR",
  "KOMARAM BHEEM ASIFABAD": "KOMARAM BHEEM",
  "MEDCHAL MALKAJGIRI": "MEDCHAL",
  "YADADRI BHUVANAGIRI": "YADADRI",
};

function DistrictLiteracyDetails() {
  const { districtName } = useParams();
  const navigate = useNavigate();

  const [literacyData, setLiteracyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // React Router already decodes URL parameters
  const selectedDistrict = districtName || "";

  useEffect(() => {
    axios
      .get("/api/literacy/data/")
      .then((response) => {
        console.log("PostgreSQL Literacy Data:", response.data);

        setLiteracyData(response.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Literacy API error:", err);
        setError("Unable to load literacy data from PostgreSQL.");
        setLoading(false);
      });
  }, []);

  const analytics = useMemo(() => {
    if (!Array.isArray(literacyData) || literacyData.length === 0) {
      return null;
    }

    const normalizedSelected = normalize(selectedDistrict);

    const lookupDistrict =
      districtAliases[normalizedSelected] || normalizedSelected;

    // Find selected district in PostgreSQL
    const districtData = literacyData.find(
      (row) => normalize(row.district) === lookupDistrict
    );

    console.log("Selected district:", selectedDistrict);
    console.log("Database lookup:", lookupDistrict);
    console.log("Matched district:", districtData);

    if (!districtData) {
      console.error("District not found:", selectedDistrict);
      return null;
    }

    const male = Number(districtData.literacy_rate_males);
    const female = Number(districtData.literacy_rate_females);

    if (!Number.isFinite(male) || !Number.isFinite(female)) {
      return null;
    }

    // District overall literacy average
    const overall = (male + female) / 2;

    // Calculate Telangana average from all valid district records
    const validRows = literacyData.filter(
      (row) =>
        Number.isFinite(Number(row.literacy_rate_males)) &&
        Number.isFinite(Number(row.literacy_rate_females))
    );

    if (validRows.length === 0) return null;

    const stateMale =
      validRows.reduce(
        (sum, row) => sum + Number(row.literacy_rate_males),
        0
      ) / validRows.length;

    const stateFemale =
      validRows.reduce(
        (sum, row) => sum + Number(row.literacy_rate_females),
        0
      ) / validRows.length;

    const stateOverall = (stateMale + stateFemale) / 2;

    return {
      districtName: districtData.district,
      male,
      female,
      overall,
      stateMale,
      stateFemale,
      stateOverall,
      genderGap: male - female,
    };
  }, [literacyData, selectedDistrict]);

  if (loading) {
    return (
      <div style={{ padding: "30px" }}>
        <h2>Loading district literacy details...</h2>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div style={{ padding: "30px" }}>
        <button onClick={() => navigate("/literacy")}>
          ← Back to Literacy Dashboard
        </button>

        <h2>
          {error || "District information not found."}
        </h2>
      </div>
    );
  }

  // Chart data
  const genderData = [
    { gender: "Male", literacy: analytics.male },
    { gender: "Female", literacy: analytics.female },
  ];

  const comparisonData = [
    {
      category: "Overall Literacy",
      district: analytics.overall,
      state: analytics.stateOverall,
    },
  ];

  const gapData = [
    { gender: "Male", literacy: analytics.male },
    { gender: "Female", literacy: analytics.female },
  ];

 return (
  <div
    className="literacy-dashboard"
    style={{
      padding: "25px",
      minHeight: "100vh",
      backgroundImage: `url("${literacyBg}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundAttachment: "fixed",
      backgroundRepeat: "no-repeat",
    }}
  >
      {/* Back Button */}
      <button
        onClick={() => navigate("/literacy")}
        style={{
          padding: "10px 18px",
          border: "none",
          borderRadius: "8px",
          background: "#0F766E",
          color: "white",
          cursor: "pointer",
          marginBottom: "20px",
        }}
      >
        ← Back to Literacy Dashboard
      </button>

      {/* Header */}
      <header className="lit-header">
        <h1>{analytics.districtName} Literacy Analytics</h1>
        <p>
          District-wise literacy performance and gender comparison
        </p>
      </header>

      {/* KPI Cards */}
      <section className="kpi-section">
        <div className="kpi-card">
          <h2>{analytics.overall.toFixed(2)}%</h2>
          <p>Overall Literacy</p>
        </div>

        <div className="kpi-card">
          <h2>{analytics.male.toFixed(2)}%</h2>
          <p>Male Literacy</p>
        </div>

        <div className="kpi-card">
          <h2>{analytics.female.toFixed(2)}%</h2>
          <p>Female Literacy</p>
        </div>
      </section>

      {/* Charts */}
      <section className="charts-section">

        {/* Male vs Female */}
        <div className="chart-card">
          <h2>Male vs Female Literacy</h2>

          <ResponsiveContainer width="100%" height={350}>
            <BarChart
              data={genderData}
              layout="vertical"
            >
              <CartesianGrid strokeDasharray="3 3" />

              <XAxis
                type="number"
                domain={[0, 100]}
                unit="%"
              />

              <YAxis
                type="category"
                dataKey="gender"
              />

              <Tooltip
                formatter={(value) =>
                  `${Number(value).toFixed(2)}%`
                }
              />

              <Bar
                dataKey="literacy"
                name="Literacy Rate"
                fill="#0F766E"
                radius={[0, 8, 8, 0]}
                barSize={45}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* District vs Telangana Average */}
        <div className="chart-card">
          <h2>District vs Telangana Average</h2>

          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={comparisonData}>
              <CartesianGrid strokeDasharray="3 3" />

              <XAxis dataKey="category" />

              <YAxis
                domain={[0, 100]}
                unit="%"
              />

              <Tooltip
                formatter={(value) =>
                  `${Number(value).toFixed(2)}%`
                }
              />

              <Legend />

              <Bar
                dataKey="district"
                name={analytics.districtName}
                fill="#0F766E"
              />

              <Bar
                dataKey="state"
                name="Telangana Average"
                fill="#F59E0B"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Male-Female Literacy Gap */}
        <div className="chart-card">
          <h2>Male–Female Literacy Gap</h2>

          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={gapData}>
              <CartesianGrid strokeDasharray="3 3" />

              <XAxis dataKey="gender" />

              <YAxis
                domain={[0, 100]}
                unit="%"
              />

              <Tooltip
                formatter={(value) =>
                  `${Number(value).toFixed(2)}%`
                }
              />

              <ReferenceLine
                y={analytics.overall}
                stroke="#F59E0B"
                strokeDasharray="5 5"
                label="District Average"
              />

              <Line
                type="monotone"
                dataKey="literacy"
                name="Literacy Rate"
                stroke="#0F766E"
                strokeWidth={3}
                dot={{ r: 7 }}
              />
            </LineChart>
          </ResponsiveContainer>

          <p
            style={{
              textAlign: "center",
              fontWeight: 600,
            }}
          >
            Gender Gap: {analytics.genderGap.toFixed(2)} percentage points
          </p>
        </div>
      </section>
    </div>
  );
}

export default DistrictLiteracyDetails;
