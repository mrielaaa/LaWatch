import React, { useState, useEffect, useCallback } from 'react';
import DateSelector from './DateSelector'; 
import ContaminationMap from './ContaminationMap';
import Papa from 'papaparse';
import dayjs from 'dayjs';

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
            results.data.forEach(row => {
              if (row[dateField]) dates.add(row[dateField]);
            });
            resolve();
          },
          error: (error) => reject(error)
        });
      });
    };

    // Fix getYearFromDate to handle M/D/YYYY format
const getYearFromDate = (dateStr) => {
  if (!dateStr) return '2025';
  return dayjs(dateStr, 'M/D/YYYY').format('YYYY');
};

// Update the date loading in useEffect
const loadAllDates = async () => {
  const dates = new Set();

  const parseCSV = async (file) => {
    const response = await fetch(file);
    const text = await response.text();
    return new Promise((resolve) => {
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          results.data.forEach(row => {
            if (row.date) {
              const dateStr = row.date.trim();
              if (dayjs(dateStr, 'M/D/YYYY', true).isValid()) {
                dates.add(dateStr);
              }
            }
          });
          resolve();
        },
      });
    });
  };

  await parseCSV('2019-July2025_All_Metals.csv');
  
  const sortedDates = Array.from(dates)
    .sort((a, b) => dayjs(a, 'M/D/YYYY').unix() - dayjs(b, 'M/D/YYYY').unix());
  
  setAvailableDates(sortedDates);
  if (sortedDates.length) {
    setSelectedDate(sortedDates[sortedDates.length - 1]);
  }
  setIsLoading(false);
};

    loadAllDates();
  }, []);

  const loadGeoJSONData = useCallback(async (year) => {
    setIsLoading(true);
    try {
      if (year >= 2023 && year <= 2025) {
        const [agri, ind] = await Promise.all([
          fetch(`/agricultural_areas_${year}.geojson`).then(r => r.json()),
          fetch(`/industrial_areas_${year}.geojson`).then(r => r.json())
        ]);
        setGeoJSONData([
          { ...agri, areaType: 'agricultural' },
          { ...ind, areaType: 'industrial' }
        ]);
      } else {
        setGeoJSONData([]);
      }
    } catch (error) {
      console.error('GeoJSON loading error:', error);
      setGeoJSONData([]);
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
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24, marginTop: 5 }}>
          <div style={{ flex: 1 }}>
            <DateSelector 
              availableDates={availableDates} 
              onDateChange={setSelectedDate} 
              isLoading={isLoading}
            />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <div className="legend-container1" style={{
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
              padding: '12px 18px',
              zIndex: 1000,
              fontSize: 15,
              lineHeight: 1.7,
              minWidth: 120
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  border: '3px solid #4CAF50',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 17,
                  height: 17,
                  border: '3px solid #4CAF50',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 24,
                  height: 24,
                  border: '3px solid #4CAF50',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 31,
                  height: 31,
                  border: '3px solid #4CAF50',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 38,
                  height: 38,
                  border: '3px solid #4CAF50',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span>Low</span>
              </div>
            </div>
            <div className="legend-container2" style={{
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
              padding: '12px 18px',
              zIndex: 1000,
              fontSize: 15,
              lineHeight: 1.7,
              minWidth: 120
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  border: '3px solid #FFC107',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 17,
                  height: 17,
                  border: '3px solid #FFC107',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 24,
                  height: 24,
                  border: '3px solid #FFC107',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 31,
                  height: 31,
                  border: '3px solid #FFC107',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 38,
                  height: 38,
                  border: '3px solid #FFC107',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span>Moderate</span>
              </div>
            </div>
            <div className="legend-container3" style={{
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.07)',
              padding: '12px 18px',
              zIndex: 1000,
              fontSize: 15,
              lineHeight: 1.7,
              minWidth: 120
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  border: '3px solid #F44336',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 17,
                  height: 17,
                  border: '3px solid #F44336',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 24,
                  height: 24,
                  border: '3px solid #F44336',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 31,
                  height: 31,
                  border: '3px solid #F44336',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span style={{
                  display: 'inline-block',
                  width: 38,
                  height: 38,
                  border: '3px solid #F44336',
                  borderRadius: '50%',
                  marginRight: 8
                }}></span>
                <span>High</span>
              </div>
            </div>
          </div>
        </div>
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
