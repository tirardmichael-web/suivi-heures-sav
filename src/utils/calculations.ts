import { CONTRACT_RULES } from '../constants';
import { DayCalculations, WorkDay, WorkDayType } from '../types';

export const timeToMinutes = (time: string): number => {
  if (!time) return 0;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

export const formatMinutesToHHMM = (minutes: number): string => {
  const absoluteMinutes = Math.max(0, Math.abs(minutes));
  const h = Math.floor(absoluteMinutes / 60);
  const m = Math.floor(absoluteMinutes % 60);
  const sign = minutes < 0 ? '-' : '';
  return `${sign}${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

export const isWeekendDay = (date: string): boolean => {
  if (!date) return false;
  const d = new Date(date + 'T12:00:00');
  const day = d.getDay();
  return day === 0 || day === 6;
};

export const getWeekIdentifier = (dateStr: string): string => {
  const d = new Date(dateStr);
  const dayNum = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - dayNum);
  const year = d.getFullYear();
  const firstDayOfYear = new Date(year, 0, 1);
  const weekNum = Math.ceil((((d.getTime() - firstDayOfYear.getTime()) / 86400000) + 1) / 7);
  return `${year}-W${weekNum.toString().padStart(2, '0')}`;
};

export const getMonthIdentifier = (dateStr: string): string => {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
};

export const getMonthsInRange = (startDate: string, endDate: string): string[] => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const months: string[] = [];
  const current = new Date(start.getFullYear(), start.getMonth(), 1);

  while (current <= end) {
    months.push(`${current.getFullYear()}-${(current.getMonth() + 1).toString().padStart(2, '0')}`);
    current.setMonth(current.getMonth() + 1);
  }
  return months;
};

export const parseDayData = (entry: WorkDay): DayCalculations => {
  const dateObj = new Date(entry.date + 'T12:00:00');
  const dayOfWeek = dateObj.getDay();

  let travelOut = 0;
  let travelBack = 0;
  let extraTravelTime = 0;
  let extraTravelOut = 0;
  let extraTravelBack = 0;
  let effectiveWorkTime = 0;
  let normalHours = 0;
  let overtimeHours = 0;
  let onCallHours = 0;

  if (entry.type === 'onCall') {
    const start = timeToMinutes(entry.departureHome);
    const end = timeToMinutes(entry.arrivalHome);
    const duration = end >= start ? end - start : (24 * 60 - start) + end;
    onCallHours = Math.max(0, duration - entry.pauseDuration);
  } else {
    travelOut = Math.max(0, timeToMinutes(entry.arrivalClient || '') - timeToMinutes(entry.departureHome));
    travelBack = Math.max(0, timeToMinutes(entry.arrivalHome) - timeToMinutes(entry.departureClient || ''));

    extraTravelOut = Math.max(0, travelOut - 45);
    extraTravelBack = Math.max(0, travelBack - 45);
    extraTravelTime = extraTravelOut + extraTravelBack;

    const workDuration = Math.max(0, timeToMinutes(entry.departureClient || '') - timeToMinutes(entry.arrivalClient || ''));
    effectiveWorkTime = Math.max(0, workDuration - entry.pauseDuration);
    
    normalHours = (dayOfWeek >= 1 && dayOfWeek <= 4) ? 435 : (dayOfWeek === 5 ? 360 : 0);
    overtimeHours = Math.max(0, effectiveWorkTime - normalHours);
  }

  const totalReal = effectiveWorkTime + extraTravelTime + onCallHours;
  const diffContract = entry.type === 'normal' ? totalReal - normalHours : onCallHours;

  return {
    type: entry.type,
    travelOut,
    travelBack,
    extraTravelTime,
    extraTravelOut,
    extraTravelBack,
    effectiveWorkTime,
    normalHours,
    overtimeHours,
    onCallHours,
    totalReal,
    diffContract
  };
};

export const calculatePeriodTotals = (entries: WorkDay[]) => {
  return entries.reduce((acc, entry) => {
    const calc = parseDayData(entry);
    acc.normalHours += calc.normalHours;
    acc.effectiveWorkTime += calc.effectiveWorkTime;
    acc.overtimeWork += calc.overtimeHours;
    acc.overtimeTravel += calc.extraTravelTime;
    acc.onCallHours += calc.onCallHours;
    acc.totalReal += calc.totalReal;
    acc.totalContract += calc.normalHours;
    return acc;
  }, {
    normalHours: 0,
    effectiveWorkTime: 0,
    overtimeWork: 0,
    overtimeTravel: 0,
    onCallHours: 0,
    totalReal: 0,
    totalContract: 0
  });
};