import { useRef, useState } from "react";

import { useRainfall } from "../context/RainfallContext";

import "../styles/dashboard.css";

import RainfallCalendar from "../components/RainfallCalendar";
import DailyRainfallPanel from "../components/DailyRainfallPanel";


function Dashboard() {

    const {
        selectedYear,
        setSelectedYear,
        availableYears,
        loadingYears,
    } = useRainfall();

    const [dateSelection, setDateSelection] = useState({
        year: selectedYear,
        date: null,
    });

    const dailyPanelRef = useRef(null);

    const selectedDate = dateSelection.year === selectedYear
        ? dateSelection.date
        : null;

    const yearOptions = availableYears
        .map(Number)
        .filter((year) => year >= 2018 && year <= 2022)
        .sort((a, b) => a - b);

    const handleYearChange = (event) => {
        const year = Number(event.target.value);

        setDateSelection({
            year,
            date: null,
        });
        setSelectedYear(year);
    };


    const handleDateSelect = (date) => {

        console.log(
            "Selected date:",
            date,
            "Year:",
            selectedYear
        );

        setDateSelection({
            year: selectedYear,
            date,
        });

        setTimeout(() => {

            if (dailyPanelRef.current) {

                dailyPanelRef.current.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                });

            }

        }, 150);

    };


    return (

        <div className="dashboard-page">

            {/* ==================================================
                BACKGROUND
            ================================================== */}

            <div className="dashboard-background"></div>


            {/* ==================================================
                CONTENT
            ================================================== */}

            <div className="dashboard-content">


                {/* ==================================================
                    INTRO
                ================================================== */}

                <section className="dashboard-intro">

                    <div>

                        <p className="section-eyebrow">
                            TELANGANA RAINFALL ANALYTICS
                        </p>

                        <h2>
                            Rainfall Overview
                        </h2>

                        <p className="dashboard-description">
                            Explore rainfall, humidity and
                            mandal-level patterns across
                            Telangana during {selectedYear}.
                        </p>

                    </div>


                    <select
                        className="dashboard-year"
                        value={selectedYear || ""}
                        onChange={handleYearChange}
                        disabled={loadingYears || !yearOptions.length}
                        aria-label="Select rainfall data year"
                    >
                        {yearOptions.map((year) => (
                            <option key={year} value={year}>
                                {year}
                            </option>
                        ))}
                    </select>

                </section>


                {/* ==================================================
                    RAINFALL CALENDAR
                ================================================== */}

                <section className="dashboard-card calendar-card">

                    <RainfallCalendar
                        selectedDate={selectedDate}
                        onDateSelect={handleDateSelect}
                    />

                </section>


                {/* ==================================================
                    DAILY RAINFALL ANALYSIS
                ================================================== */}

                <section
                    ref={dailyPanelRef}
                    className="dashboard-card daily-card"
                    id="daily-rainfall-analysis"
                >

                    <DailyRainfallPanel
                        selectedDate={selectedDate}
                    />

                </section>


            </div>

        </div>

    );

}


export default Dashboard;