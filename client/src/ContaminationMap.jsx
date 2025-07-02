import React, { useState, useMemo, useEffect } from 'react';
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Popup, LayersControl } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import dayjs from 'dayjs';
import Papa from 'papaparse';
import csvFile from './2019-July2025_All_Metals.csv';
import './ContaminationMap.css';
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

//Station coordinates
const STATION_COORDINATES = {
  'Central West Bay': [14.417014, 121.174044],
  'East Bay': [14.271983, 121.336441],
  'Central Bay': [14.385799, 121.280192],
  'Northern West Bay': [14.488326, 121.138938],
  'South Bay': [14.238274, 121.232659],
  'San Pedro (West Bay)': [14.370276, 121.094390],
  'Sta. Rosa (West Bay)': [14.325385, 121.133773],
  'Fish Sanctuary (Central Bay)': [14.291274, 121.269698],
  'Pagsanjan (East Bay)': [14.312355, 121.384512]
};

//Match your actual CSV columns
const METAL_KEYS = [
  'iron',              
  'chromium_predicted',
  'lead_predicted',
  'zinc_predicted',
  'arsenic_predicted'
];
const WATER_QUALITY_KEYS = ['turbidity_calibrated', 'chla_calibrated', 'tss_calibrated'];

//Water quality standards
const metalStandards = {
  Iron: {
    classA: 5,
    classB: 5,
    classC: 7.5,
    classD: 35,
    low: 7.5,
    moderate: 35,
    unit: 'mg/L'
  },
  Lead: {
    classA: 0.02,
    classB: 0.02,
    classC: 0.1,
    classD: 0.2,
    low: 0.1,
    moderate: 0.2,
    unit: 'mg/L'
  },
  Chromium: {
    classA: 0.02,
    classB: 0.02,
    classC: 0.02,
    classD: 0.04,
    low: 0.04,
    moderate: 0.04,
    unit: 'mg/L'
  },
  Arsenic: {
    classA: 0.02,
    classB: 0.02,
    classC: 0.04,
    classD: 0.08,
    low: 0.04,
    moderate: 0.08,
    unit: 'mg/L'
  },
  Zinc: {
    classA: 4,
    classB: 4,
    classC: 4,
    classD: 8,
    low: 8,
    moderate: 8,
    unit: 'mg/L'
  },
  Turbidity: {
    unit: 'NTU'
  },
  Chla: {
    unit: 'μg/L'
  },
  TSS: {
    unit: 'mg/L'
  }
};

const WATER_QUALITY_COLORS = {
  turbidity_calibrated: '#2196F3', // blue
  chla_calibrated: '#00BFFF',      // deep sky blue
  tss_calibrated: '#1976D2',       // darker blue
};

// Reference min/max for each heavy metal
const METAL_MIN_MAX = {
  iron: { min: 0.1152, max: 7.5 },
  chromium_predicted: { min: 0.0005, max: 0.0349 },
  lead_predicted: { min: 0.0021, max: 0.0373 },
  arsenic_predicted: { min: 0.0014, max: 0.0059 },
  zinc_predicted: { min: 0.0189, max: 0.0285 }
};

// Category thresholds for each metal
const METAL_THRESHOLDS = {
  iron: { low: 7.5, high: 35 },
  chromium_predicted: { low: 0.04, high: 0.04 },
  lead_predicted: { low: 0.1, high: 0.2 },
  zinc_predicted: { low: 8, high: 8 },
  arsenic_predicted: { low: 0.04, high: 0.08 }
};

const getScaledRadius = (value, min, max) => {
  const minRadius = 10;
  const maxRadius = 38;
  if (value <= min) return minRadius;
  if (value >= max) return maxRadius;
  return minRadius + ((value - min) / (max - min)) * (maxRadius - minRadius);
};

// Define radii for each category
const CATEGORY_RADII = {
  low:    { min: 10,  max: 38 },
  moderate: { min: 10, max: 38 },
  high:   { min: 10, max: 38 }
};

// Interpolate radius within each category
const getCategoryRadius = (value, thresholds) => {
  if (value < thresholds.low) {
    // Low category
    const min = 0;
    const max = thresholds.low;
    const { min: minR, max: maxR } = CATEGORY_RADII.low;
    return minR + ((value - min) / (max - min)) * (maxR - minR);
  } else if (value < thresholds.high) {
    // Moderate category
    const min = thresholds.low;
    const max = thresholds.high;
    const { min: minR, max: maxR } = CATEGORY_RADII.moderate;
    return minR + ((value - min) / (max - min)) * (maxR - minR);
  } else {
    // High category
    const min = thresholds.high;
    const max = thresholds.high * 2; // or use max value from your data if available
    const { min: minR, max: maxR } = CATEGORY_RADII.high;
    // Clamp to max radius if value exceeds expected max
    return Math.min(maxR, minR + ((value - min) / (max - min)) * (maxR - minR));
  }
};

const ContaminationMap = ({ geoJSONData = [], selectedDate, activeAreaTypes = {}, satelliteEnabled = false }) => {
  const [activeLayers, setActiveLayers] = useState({
    metals: METAL_KEYS.reduce((acc, metal) => ({ ...acc, [metal]: false }), {}),
    waterQuality: WATER_QUALITY_KEYS.reduce((acc, param) => ({ ...acc, [param]: false }), {})
  });

  const [csvData, setCsvData] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [baseLayer, setBaseLayer] = useState('streets');
  const [availableDates, setAvailableDates] = useState([]);
  const [setSelectedDate] = useState('');

  //Load and parse CSV data
  useEffect(() => {
    const fetchData = async () => {
      const response = await fetch(csvFile);
      const text = await response.text();
      
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: (results) => {
          setCsvData(results.data);
          const uniqueDates = Array.from(
            new Set(results.data.map(row => dayjs(row.date, ['YYYY-MM-DD', 'M/D/YYYY'], true).format('YYYY-MM-DD')))
          ).filter(Boolean).sort();
          setAvailableDates(uniqueDates);
        },
        error: (error) => {
          console.error('Error parsing CSV:', error);
        }
      });
    };

    fetchData();
  }, []);

  //Determine contamination level and color
  const getContaminationLevel = (param, value) => {
    const paramName = param.replace('_predicted', '').replace('_calibrated', '');
    const standards = metalStandards[paramName.charAt(0).toUpperCase() + paramName.slice(1)];
    
    if (!standards || !standards.low) return { level: 'Unknown', color: '#4575b4' };
    
    if (value <= standards.low) {
      return { level: 'Low', color: '#4CAF50' };
    } else if (value <= standards.moderate) {
      return { level: 'Moderate', color: '#FFC107' };
    } else {
      return { level: 'High', color: '#F44336' };
    }
  };

  //Adjust color intensity based on value
  const getIntensityAdjustedColor = (baseColor, value, maxValue) => {
    if (maxValue === 0) return baseColor;
    
    const ratio = Math.min(value / maxValue, 1);
    const hsl = hexToHSL(baseColor);
    
    
    hsl.l = 50 - (ratio * 30);
    return HSLToHex(hsl);
  };

  //Helper functions for color conversion
  const hexToHSL = (hex) => {
    let r = parseInt(hex.substring(1, 3), 16) / 255;
    let g = parseInt(hex.substring(3, 5), 16) / 255;
    let b = parseInt(hex.substring(5, 7), 16) / 255;

    let max = Math.max(r, g, b);
    let min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
      h = s = 0;
    } else {
      let d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }

    return { h: h * 360, s: s * 100, l: l * 100 };
  };

  const HSLToHex = (hsl) => {
    let h = hsl.h / 360;
    let s = hsl.s / 100;
    let l = hsl.l / 100;

    let r, g, b;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;

      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }

    const toHex = (x) => {
      const hex = Math.round(x * 255).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    };

    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  };

  //Filter zones
  const filteredZones = useMemo(() => {
    return (geoJSONData || [])
      .filter(geoJSON => {
        if (geoJSON.areaType === 'agricultural' && activeAreaTypes.agricultural) return true;
        if (geoJSON.areaType === 'industrial' && activeAreaTypes.industrial) return true;
        return false;
      });
  }, [geoJSONData, activeAreaTypes]);

  //Filter and process stations
  const filteredStations = useMemo(() => {
    return csvData
      .filter(row => {
        if (!selectedDate) return true;
        try {
          const rowDate = dayjs(row.date, ['YYYY-MM-DD', 'M/D/YYYY'], true).format('YYYY-MM-DD');
          const selDate = dayjs(selectedDate, ['YYYY-MM-DD', 'M/D/YYYY'], true).format('YYYY-MM-DD');
          return rowDate === selDate;
        } catch (e) {
          return false;
        }
      })
      .map(row => {
        const stationKey = Object.keys(STATION_COORDINATES).find(
          key => key.trim().toLowerCase() === (row.station || '').trim().toLowerCase()
        );
        
        //Ensure numeric values
        const processedRow = { ...row };
        METAL_KEYS.forEach(key => {
          processedRow[key] = Number(processedRow[key]) || 0;
        });
        WATER_QUALITY_KEYS.forEach(key => {
          processedRow[key] = Number(processedRow[key]) || 0;
        });

        return {
          ...processedRow,
          coordinates: stationKey ? STATION_COORDINATES[stationKey] : null,
          stationName: stationKey || row.station || 'Unknown Station'
        };
      })
      .filter(row => row.coordinates);
  }, [csvData, selectedDate]);

  const maxValues = useMemo(() => {
    const allRows = [...filteredStations];
    const metals = {};
    const waterQuality = {};

    METAL_KEYS.forEach(metal => {
      metals[metal] = Math.max(
        ...allRows.map(row => Number(row[metal]) || 0),
        1 
      );
    });

    WATER_QUALITY_KEYS.forEach(param => {
      waterQuality[param] = Math.max(
        ...allRows.map(row => Number(row[param]) || 0),
        1
      );
    });

    return { metals, waterQuality };
  }, [filteredStations]);

  //Highlight style for hover
  const highlightStyle = {
    weight: 4,
    color: '#2563eb', 
    fillOpacity: 0.45,
    dashArray: '',
  };

  //Returns true if any metal or water quality layer is active
  const hasActiveLayers = () => {
    return (
      Object.values(activeLayers.metals).some(Boolean) ||
      Object.values(activeLayers.waterQuality).some(Boolean)
    );
  };

  const OCEAN_METAL_COLORS = {
    iron: '#9DAAAA', 
    chromium_predicted: '#C0350F', 
    lead_predicted:     '#634081', 
    zinc_predicted:     '#6BAED6', 
    arsenic_predicted:  '#DEC0AE', 
  };

  const getMetalStyle = (row, metal) => {
    const value = row[metal];
    const baseColor = OCEAN_METAL_COLORS[metal] || '#1976D2';
    const maxValue = maxValues.metals[metal] || 1;
    const adjustedColor = getIntensityAdjustedColor(baseColor, value, maxValue);

    const { level } = getContaminationLevel(metal, value);
    let outlineColor = '#4CAF50';
    if (level === 'Moderate') outlineColor = '#FFC107';
    if (level === 'High') outlineColor = '#F44336';

    // Use category thresholds for scaling
    const thresholds = METAL_THRESHOLDS[metal] || { low: 0.01, high: 5 };
    const radius = getCategoryRadius(value, thresholds);

    return {
      fillColor: adjustedColor,
      fillOpacity: 0.8,
      color: outlineColor,
      weight: 2,
      radius
    };
  };

  const getWaterQualityStyle = (row, param) => {
    const value = row[param];
    const baseColor = WATER_QUALITY_COLORS[param] || '#2196F3';
    const maxValue = maxValues.waterQuality[param] || 1;
    const adjustedColor = getIntensityAdjustedColor(baseColor, value, maxValue);

    return {
      fillColor: adjustedColor,
      fillOpacity: 0.7,
      weight: 1,
      radius: 24
    };
  };

  const createStationPopup = (row) => {
    const activeMetals = METAL_KEYS.filter(metal => activeLayers.metals[metal]);
    const activeWaterQuality = WATER_QUALITY_KEYS.filter(param => activeLayers.waterQuality[param]);
    
    return (
      <div className="contamination-popup">
        <h3>{row.stationName}</h3>
        <p>Coordinates: {row.coordinates[0].toFixed(6)}, {row.coordinates[1].toFixed(6)}</p>
        
        {activeMetals.length > 0 && (
          <div className="metal-grid">
            <h4>Heavy Metals</h4>
            {activeMetals.map(metal => {
              const metalName = metal.replace('_predicted', '');
              const { level, color } = getContaminationLevel(metal, row[metal]);
              const standards = metalStandards[metalName.charAt(0).toUpperCase() + metalName.slice(1)];
              
              return (
                <div key={metal} className="metal-card" style={{ borderColor: color }}>
                  <h5 style={{ color }}>
                    {metalName.toUpperCase()}: {row[metal].toFixed(4)} {standards?.unit || ''}
                  </h5>
                  <div>Level: <strong style={{ color }}>{level}</strong></div>
                  <div className="classification">
                    {row[`${metalName}_predicted_class`] && (
                      <div>Class: {row[`${metalName}_predicted_class`]}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        
        {activeWaterQuality.length > 0 && (
          <div className="water-quality">
            <h4>Water Quality</h4>
            {activeWaterQuality.map(param => {
              const paramName = param.replace('_calibrated', '');
              const { level, color } = getContaminationLevel(param, row[param]);
              const standards = metalStandards[paramName.charAt(0).toUpperCase() + paramName.slice(1)];
              
              return (
                <div key={param} className="quality-row">
                  <div>
                    <strong style={{ color }}>{paramName.toUpperCase()}:</strong> {row[param].toFixed(2)} {standards?.unit || ''}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // After filteredZones is computed
  useEffect(() => {
    console.log('Filtered zones:', filteredZones.map(z => ({
      areaType: z.areaType,
      featuresCount: z.features?.length,
      firstFeatureName: z.features?.[0]?.properties?.name
    })));
  }, [filteredZones]);

  useEffect(() => {
    if (selectedDate) {
      const selDate = dayjs(selectedDate, 'M/D/YYYY').format('YYYY-MM-DD');
      const matches = filteredStations.filter(row => dayjs(row.date, 'M/D/YYYY').format('YYYY-MM-DD') === selDate);
      console.log('Matching filteredStations:', matches);
    }
  }, [selectedDate, filteredStations]);

  return (
    <>
      <div className="custom-layer-control">
        <div className="control-section">
          <h4>Heavy Metals</h4>
          {
            [
              { label: 'IRON', keys: ['iron', 'iron_predicted'] },
              { label: 'CHROMIUM', keys: ['chromium_predicted'] },
              { label: 'LEAD', keys: ['lead_predicted'] },
              { label: 'ZINC', keys: ['zinc_predicted'] },
              { label: 'ARSENIC', keys: ['arsenic_predicted'] }
            ].map(({ label, keys }) => (
              <div key={label} className="layer-toggle">
                <input
                  type="checkbox"
                  checked={keys.some(k => activeLayers.metals[k])}
                  onChange={() => setActiveLayers(prev => ({
                    ...prev,
                    metals: {
                      ...prev.metals,
                      ...Object.fromEntries(keys.map(k => [k, !keys.some(kk => prev.metals[kk])]))
                    }
                  }))}
                  style={{ accentColor: OCEAN_METAL_COLORS[keys[0]] || '#1976D2' }}
                />
                <label style={{ color: OCEAN_METAL_COLORS[keys[0]] || '#1976D2', marginLeft: '5px' }}>
                  {label}
                </label>
              </div>
            ))
          }
        </div>

        <div className="control-section">
          <h4>Water Quality</h4>
          {WATER_QUALITY_KEYS.map(param => {
            const paramName = param.replace('_calibrated', '');
            const standards = metalStandards[paramName.charAt(0).toUpperCase() + paramName.slice(1)];
            const sampleValue = 1; 
            const { color } = getContaminationLevel(param, sampleValue);
            
            return (
              <div key={param} className="layer-toggle">
                <input
                  type="checkbox"
                  checked={!!activeLayers.waterQuality[param]}
                  onChange={() => setActiveLayers(prev => ({
                    ...prev,
                    waterQuality: { ...prev.waterQuality, [param]: !prev.waterQuality[param] }
                  }))}
                  style={{ accentColor: WATER_QUALITY_COLORS[param] || '#2196F3' }}
                />
                <label style={{ color: WATER_QUALITY_COLORS[param] || '#2196F3', marginLeft: '5px' }}>
                  {paramName.toUpperCase()}
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ height: '100vh', width: '100%', backgroundColor: 'white' }}>
        <MapContainer center={[14.385799, 121.280192]} zoom={11} style={{ height: '100%', width: '100%' }}>
          {satelliteEnabled ? (
    <TileLayer
      url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      maxZoom={20}
    />
  ) : (
    <TileLayer
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      maxZoom={19}
    />
  )}
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name="Topography">
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Satellite">
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
              />
            </LayersControl.BaseLayer>
          </LayersControl>

          {filteredZones.map((geoJSON, index) => (
            <GeoJSON
              key={`zone-${geoJSON.areaType}-${geoJSON.name || index}`}
              data={geoJSON}
              style={() => ({
                fillColor: geoJSON.areaType === 'agricultural' ? '#a3e635' : '#60a5fa',
                fillOpacity: 0.25,
                weight: 2,
                color: geoJSON.areaType === 'agricultural' ? '#65a30d' : '#2563eb',
                dashArray: '3',
              })}
              onEachFeature={(feature, layer) => {
                const name = feature.properties?.name || '';
                const areaType = geoJSON.areaType === 'agricultural' ? 'Agricultural Area' : 'Industrial Area';
                layer.bindTooltip(
                  `<strong>${name}</strong><br/>${areaType}`,
                  { sticky: true }
                );
                layer.on({
                  mouseover: (e) => {
                    e.target.setStyle({
                      weight: 4,
                      color: '#2563eb',
                      fillOpacity: 0.45,
                      dashArray: '',
                    });
                    e.target.openTooltip();
                  },
                  mouseout: (e) => {
                    e.target.setStyle({
                      fillColor: geoJSON.areaType === 'agricultural' ? '#a3e635' : '#60a5fa',
                      fillOpacity: 0.25,
                      weight: 2,
                      color: geoJSON.areaType === 'agricultural' ? '#65a30d' : '#2563eb',
                      dashArray: '3',
                    });
                    e.target.closeTooltip();
                  },
                });
              }}
              pointToLayer={() => null}
            />
          ))}

          {selectedDate && hasActiveLayers() && filteredStations.map((row, idx) => (
            <React.Fragment key={idx}>
              {METAL_KEYS.filter(metal => activeLayers.metals[metal]).map(metal => (
                <CircleMarker
                  key={`metal-${metal}-${idx}`}
                  center={row.coordinates}
                  {...getMetalStyle(row, metal)}
                >
                  <Popup>{createStationPopup(row)}</Popup>
                </CircleMarker>
              ))}
              
              {WATER_QUALITY_KEYS.filter(param => activeLayers.waterQuality[param]).map(param => (
                <CircleMarker
                  key={`wq-${param}-${idx}`}
                  center={row.coordinates}
                  {...getWaterQualityStyle(row, param)}
                >
                  <Popup>{createStationPopup(row)}</Popup>
                </CircleMarker>
              ))}
            </React.Fragment>
          ))}
        </MapContainer>
      </div>
    </>
  );
};

export default ContaminationMap;
