import React, { useMemo } from 'react';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

const DateSelector = ({ availableDates = [], onDateChange }) => {
  // Convert all dates to dayjs objects for consistent comparison
  const normalizedDates = useMemo(() => 
    availableDates.map(d => dayjs(d, 'M/D/YYYY')), 
    [availableDates]
  );

  const disabledDate = (current) => {
  const formatted = current.format('M/D/YYYY');

  if (normalizedDates.some(date => date.format('M/D/YYYY') === formatted)) return false;

  // Year-level check: allow year if any date from that year exists
  const hasSameYear = normalizedDates.some(date => date.year() === current.year());

  // Month-level check: allow month if any date from that month and year exists
  const hasSameMonth = normalizedDates.some(date =>
    date.year() === current.year() && date.month() === current.month()
  );

  return !(hasSameYear || hasSameMonth);
};

  return (
    <DatePicker
      format="M/D/YYYY"
      disabledDate={disabledDate}
      onChange={(date) => onDateChange(date?.format('M/D/YYYY'))}
      style={{ width: '100%' }}
      allowClear
    />
  );
};

export default DateSelector;
