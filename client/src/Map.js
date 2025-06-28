import React, { useState, useEffect, useCallback } from 'react';
import DateSelector from './DateSelector'; 
import ContaminationMap from './ContaminationMap';
import Papa from 'papaparse';
import zincCSV from './zinc.csv';
import leadCSV from './lead.csv';
import ironCSV from './iron.csv';
import arsenicCSV from './arsenic.csv';
import chromiumCSV from './chromium.csv';
import modelWithCalibratedCSV from './model_with_calibrated.csv';
import untilJuly5CSV from './Until_July_5.csv';

const getYearFromDate = (dateStr) => {
  // Assumes dateStr is in YYYY-MM-DD or similar format
  if (!dateStr) return '2025'; // default to most recent
  const d = new Date(dateStr);
  return d.getFullYear().toString();
};

const Map = () => {
  const [geoJSONData, setGeoJSONData] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [availableDates, setAvailableDates] = useState([]);
  const [activeAreaTypes, setActiveAreaTypes] = useState({
    agricultural: false,
    industrial: false
  });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState('2025');
  const [satelliteEnabled, setSatelliteEnabled] = useState(false);

  // Load available dates and set initial year
  useEffect(() => {
    const dates = new Set();

    const parseCSV = async (file, dateField = 'date') => {
      const response = await fetch(file);
      const text = await response.text();
      return new Promise((resolve, reject) => {
        Papa.parse(text, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
          complete: (results) => {
            // For metals, each row is a date, columns are stations
            if (['zinc.csv', 'lead.csv', 'iron.csv', 'arsenic.csv', 'chromium.csv'].some(f => file.includes(f))) {
              results.data.forEach(row => {
                if (row.date) dates.add(row.date);
              });
            } else {
              results.data.forEach(row => {
                if (row[dateField]) dates.add(row[dateField]);
              });
            }
            resolve();
          },
          error: (error) => reject(error)
        });
      });
    };

    const loadAllDates = async () => {
      await Promise.all([
        parseCSV('/contamination_prediction.csv'),
        parseCSV(zincCSV),
        parseCSV(leadCSV),
        parseCSV(ironCSV),
        parseCSV(arsenicCSV),
        parseCSV(chromiumCSV),
        parseCSV(modelWithCalibratedCSV),
        parseCSV(untilJuly5CSV)
      ]);
      const sortedDates = Array.from(dates).sort((a, b) => new Date(a) - new Date(b));
      setAvailableDates(sortedDates);
      if (sortedDates.length) {
        setSelectedYear(getYearFromDate(sortedDates[sortedDates.length - 1]));
      }
      setIsLoading(false);
    };

    loadAllDates();
  }, []);

  // Load GeoJSON only for selected year
  const loadGeoJSONData = useCallback(async (year) => {
    setIsLoading(true);
    try {
      const [agri, ind] = await Promise.all([
        fetch(`/agricultural_areas_${year}.geojson`).then(r => r.json()),
        fetch(`/industrial_areas_${year}.geojson`).then(r => r.json())
      ]);
      setGeoJSONData([
        { ...agri, areaType: 'agricultural' },
        { ...ind, areaType: 'industrial' }
      ]);
    } catch (error) {
      console.error('Loading error:', error);
    }
    setIsLoading(false);
  }, []);

  // Reload GeoJSON when year changes
  useEffect(() => {
    if (selectedYear) {
      loadGeoJSONData(selectedYear);
    }
  }, [selectedYear, loadGeoJSONData]);

  // Update year when date changes
  useEffect(() => {
    if (selectedDate) {
      setSelectedYear(getYearFromDate(selectedDate));
    }
  }, [selectedDate]);

  const handleAreaTypeToggle = useCallback((type) => {
    setActiveAreaTypes(prev => ({
      ...prev,
      [type]: !prev[type]
    }));
  }, []);

  return (
    <div className="app" style={{ position: 'relative' }}>
      {isLoading && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(255,255,255,0.8)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          zIndex: 1000
        }}>
          <div>Loading map data...</div>
        </div>
      )}
      <div className="map-controls" style={{
        padding: '10px',
        backgroundColor: '#f8f9fa',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        zIndex: 500,
        position: 'relative'
      }}>
        <DateSelector 
          availableDates={availableDates} 
          onDateChange={setSelectedDate} 
          isLoading={isLoading}
        />
        <div className="area-type-toggles" style={{ marginTop: '10px' }}>
          <label style={{ marginRight: '15px', display: 'inline-flex', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={activeAreaTypes.agricultural}
              onChange={() => handleAreaTypeToggle('agricultural')}
              style={{ marginRight: '5px' }}
            />
            Agricultural Areas
          </label>
          <label style={{ marginRight: '15px', display: 'inline-flex', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={activeAreaTypes.industrial}
              onChange={() => handleAreaTypeToggle('industrial')}
              style={{ marginRight: '5px' }}
            />
            Industrial Areas
          </label>
        </div>
      </div>
      <ContaminationMap 
        geoJSONData={geoJSONData} 
        selectedDate={selectedDate}
        activeAreaTypes={activeAreaTypes}
        satelliteEnabled={satelliteEnabled}
      />
    </div>
  );
};

export default Map;
