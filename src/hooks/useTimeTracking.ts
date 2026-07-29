
import { useState, useEffect, useMemo } from 'react';
import { WorkDay, DayCalculations } from '../types';
import * as storage from '../utils/storage';
import { parseDayData } from '../utils/calculations';

export const useTimeTracking = () => {
  const [entries, setEntries] = useState<WorkDay[]>(() => storage.getAllEntries());
  const [isLoading, setIsLoading] = useState(false);

  const refresh = () => {
    setIsLoading(true);
    const data = storage.getAllEntries();
    setEntries(data);
    setIsLoading(false);
  };

  useEffect(() => {
    // We already initialized from storage, but we might want to refresh if storage changes externally
    // For now, we can leave it empty or remove it if not needed.
  }, []);

  const addOrUpdateEntry = (entry: WorkDay) => {
    const success = storage.saveEntry(entry);
    if (success) refresh();
    return success;
  };

  const removeEntry = (date: string) => {
    const success = storage.deleteEntry(date);
    if (success) refresh();
    return success;
  };

  const clearData = () => {
    const success = storage.clearAllData();
    if (success) setEntries([]);
    return success;
  };

  // Aggregated Stats
  const stats = useMemo(() => {
    const processed = entries.map(e => ({
      ...e,
      calc: parseDayData(e)
    }));

    const totalOvertime = processed.reduce((acc, curr) => acc + curr.calc.overtimeHours, 0);
    const totalExtraTravel = processed.reduce((acc, curr) => acc + curr.calc.extraTravelTime, 0);
    const totalWork = processed.reduce((acc, curr) => acc + curr.calc.effectiveWorkTime, 0);

    // Current Week Stats (simplified: last 7 days for now or actual calendar week)
    const now = new Date();
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay() + 1)).toISOString().split('T')[0];
    
    const weekEntries = processed.filter(e => e.date >= startOfWeek);
    const weekOvertime = weekEntries.reduce((acc, curr) => acc + curr.calc.overtimeHours, 0);

    return {
      totalOvertime,
      totalExtraTravel,
      totalWork,
      weekOvertime,
      count: entries.length
    };
  }, [entries]);

  return {
    entries,
    isLoading,
    addOrUpdateEntry,
    removeEntry,
    clearData,
    refresh,
    stats,
    // Fix: Implement getEntry locally using the reactive entries state to avoid missing property error on storage module
    getEntry: (date: string) => entries.find(e => e.date === date) || null
  };
};
