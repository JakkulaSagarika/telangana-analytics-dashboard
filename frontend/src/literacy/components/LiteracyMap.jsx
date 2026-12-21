
import { MapContainer, GeoJSON, useMap } from "react-leaflet";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function FitToBounds({ data }) {
  const map = useMap();

  useEffect(() => {
    if (!data) return;

    const layer = L.geoJSON(data);
    const bounds = layer.getBounds();

    map.fitBounds(bounds, {
      padding: [15, 15],
      maxZoom: 8,
    });

    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);

  return null;
}

function LiteracyMap({ literacyData }) {
  const [districts, setDistricts] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    axios
      .get("/api/literacy/districts/")
      .then((res) => setDistricts(res.data))
      .catch((error) => {
        console.error("Error loading Telangana districts:", error);
      });
  }, []);

  const districtMap = {
    "BHADRADRI KOTHAGUDEM": "BHADRADRI",
    "JAYASHANKAR BHUPALPALLY": "JAYASHANKAR",
    "JOGULAMBA GADWAL": "JOGULAMBA",
    "KOMARAM BHEEM ASIFABAD": "KOMARAM BHEEM",
    "MEDCHAL MALKAJGIRI": "MEDCHAL",
    "MEDCHAL-MALKAJGIRI": "MEDCHAL",
    "RAJANNA SIRCILLA": "RAJANNA",
    "YADADRI BHUVANAGIRI": "YADADRI",
    "YADADRI-BHUVANAGIRI": "YADADRI",
    "WARANGAL RURAL": "WARANGAL (R)",
    "WARANGAL URBAN": "WARANGAL (U)",
    "HANUMAKONDA": "WARANGAL (U)",
  };

  function normalize(name) {
    return name
      .toUpperCase()
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getLiteracyRate(district) {
    if (!literacyData || !district) return null;

    const lookupDistrict =
      districtMap[normalize(district)] || district;

    const row = literacyData.find(
      (d) =>
        normalize(d.Districts) === normalize(lookupDistrict)
    );

    if (!row) return null;

    return (
      (Number(row["Literacy Rate Males"]) +
        Number(row["Literacy Rate Females"])) / 2
    );
  }

  function getColor(rate) {
    if (rate === null) return "#E5E7EB";

    if (rate >= 80) return "#065F46";
    if (rate >= 75) return "#0F766E";
    if (rate >= 70) return "#14B8A6";
    if (rate >= 65) return "#5EEAD4";

    return "#CCFBF1";
  }

  function style(feature) {
    const district =
      feature.properties.DISTRICT_N ||
      feature.properties.DISTRICT;

    const rate = getLiteracyRate(district);

    return {
      fillColor: getColor(rate),
      weight: 1.5,
      color: "#FFFFFF",
      opacity: 1,
      fillOpacity: 0.9,
    };
  }

  function onEachFeature(feature, layer) {
    const district =
      feature.properties.DISTRICT_N ||
      feature.properties.DISTRICT;

    const rate = getLiteracyRate(district);

    // Show district details only while hovering
    layer.bindTooltip(
      `
        <div style="text-align:center; padding:4px;">
          <strong>${district}</strong><br/>
          Literacy: ${rate !== null ? rate.toFixed(2) + "%" : "N/A"}
        </div>
      `,
      {
        permanent: false,
        direction: "top",
        className: "district-label",
        sticky: true,
      }
    );

    layer.on({
      mouseover(e) {
        e.target.setStyle({
          weight: 3,
          color: "#14532D",
          fillColor: "#F59E0B",
          fillOpacity: 1,
        });

        e.target.bringToFront();
      },

      mouseout(e) {
        e.target.setStyle(style(feature));
      },

      click() {
        navigate(
          `/literacy/district/${encodeURIComponent(district)}`
        );
      },
    });
  }

  return (
    <MapContainer
      center={[17.5, 79.2]}
      zoom={7}
      minZoom={7}
      maxZoom={10}
      maxBoundsViscosity={1}
      style={{
        height: "650px",
        width: "100%",
        background: "#F8FAF8",
        borderRadius: "15px",
      }}
      zoomControl={true}
      attributionControl={false}
    >
      {districts && <FitToBounds data={districts} />}

      {districts && (
        <GeoJSON
          data={districts}
          style={style}
          onEachFeature={onEachFeature}
        />
      )}
    </MapContainer>
  );
}

export default LiteracyMap;
