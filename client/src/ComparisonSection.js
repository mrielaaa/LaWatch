import React, { useState } from 'react';

const ComparisonSection = ({ 
  csvData, 
  selectedDate, 
  selectedParameter, 
  availableDates,
  getParameterValue,
  getParameterUnit,
  findNearestDate,
  getPreviousPeriods 
}) => {
  const [customComparisonDate, setCustomComparisonDate] = useState(null);
  const [customComparisonData, setCustomComparisonData] = useState(null);

  const calculateComparisonData = () => {
    if (!csvData || !selectedDate) return null;
    
    const periods = getPreviousPeriods(selectedDate);
    const comparisons = {};
    
    Object.entries(periods).forEach(([period, date]) => {
      const nearestDate = findNearestDate(date, availableDates);
      if (!nearestDate) return;
      
      const currentData = csvData.filter(row => row.date === selectedDate);
      const previousData = csvData.filter(row => row.date === nearestDate);
      
      if (!currentData.length || !previousData.length) return;
      
      const currentAvg = currentData.reduce((sum, row) => 
        sum + getParameterValue(row, selectedParameter), 0) / currentData.length;
      
      const previousAvg = previousData.reduce((sum, row) => 
        sum + getParameterValue(row, selectedParameter), 0) / previousData.length;
      
      const difference = currentAvg - previousAvg;
      const percentageChange = previousAvg !== 0 ? 
        (difference / previousAvg) * 100 : 0;
      
      comparisons[period] = {
        date: nearestDate,
        currentAvg,
        previousAvg,
        difference,
        percentageChange,
        isIncrease: difference > 0
      };
    });
    
    return comparisons;
  };

  const comparisons = calculateComparisonData();
  if (!comparisons || !csvData || !selectedDate) return null;

  // Calculate today's average
  const currentData = csvData.filter(row => row.date === selectedDate);
  const todayAvg = currentData.reduce((sum, row) => 
    sum + getParameterValue(row, selectedParameter), 0) / currentData.length;

  // Handle custom date comparison
  const handleCustomDateCompare = (date) => {
    setCustomComparisonDate(date);
    const nearestDate = findNearestDate(date, availableDates);
    
    if (!nearestDate || !csvData.some(row => row.date === nearestDate)) {
      setCustomComparisonData(null);
      return;
    }

    const previousData = csvData.filter(row => row.date === nearestDate);
    const previousAvg = previousData.reduce((sum, row) => 
      sum + getParameterValue(row, selectedParameter), 0) / previousData.length;

    const difference = todayAvg - previousAvg;
    const percentageChange = previousAvg !== 0 ? (difference / previousAvg) * 100 : 0;

    setCustomComparisonData({
      date: nearestDate,
      previousAvg,
      difference,
      percentageChange,
      isIncrease: difference > 0
    });
  };

  return (
    <section className="comparison-section">
      <h2>Trend Analysis: {selectedParameter} Changes Over Time</h2>
      
      {/* Today's value */}
      <div className="today-value">
        <span>Current {selectedParameter} Average: </span>
        <strong>{todayAvg.toFixed(6)} {getParameterUnit(selectedParameter)}</strong>
      </div>

      {/* Custom Date Comparison Card */}
      <div className="selected-date-comparison-card">
        <h3>Compare with a specific date:</h3>
        <input 
          type="date" 
          onChange={(e) => handleCustomDateCompare(e.target.value)}
          max={new Date().toISOString().split('T')[0]}
        />
        
        {customComparisonData && (
          <div className="comparison-values">
            <div>
              <span>Average on {customComparisonData.date}: </span>
              <strong>{customComparisonData.previousAvg.toFixed(6)} {getParameterUnit(selectedParameter)}</strong>
            </div>
            <div className={customComparisonData.isIncrease ? 'increase' : 'decrease'}>
              <span>Change: </span>
              <strong>
                {customComparisonData.difference.toFixed(6)} {getParameterUnit(selectedParameter)} (
                {Math.abs(customComparisonData.percentageChange).toFixed(1)}% 
                {customComparisonData.isIncrease ? '↑' : '↓'})
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Standard period comparisons */}
      <div className="comparison-cards">
        {Object.entries(comparisons).map(([period, comparisonData]) => (
          <div key={period} className="comparison-card">
            <h3>A {period} ago ({comparisonData.date})</h3>
            <div className="comparison-values">
              <div>
                <span>Previous Average: </span>
                <strong>{comparisonData.previousAvg.toFixed(6)} {getParameterUnit(selectedParameter)}</strong>
              </div>

              {comparisonData.difference !== 0 && (
                <div className={comparisonData.isIncrease ? 'increase' : 'decrease'}>
                  <span>Change: </span>
                  <strong>
                    {comparisonData.difference.toFixed(6)} {getParameterUnit(selectedParameter)} (
                    {Math.abs(comparisonData.percentageChange).toFixed(1)}% 
                    {comparisonData.isIncrease ? '↑' : '↓'})
                  </strong>
                </div>
              )}
              {comparisonData.difference === 0 && (
                <div className="no-change">
                  <strong>No change (0%)</strong>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ComparisonSection;
