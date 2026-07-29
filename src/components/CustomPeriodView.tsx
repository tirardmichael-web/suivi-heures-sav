
import React, { useState, useMemo, useRef } from 'react';
import { WorkDay } from '../types';
import { calculatePeriodTotals, parseDayData, formatMinutesToHHMM } from '../utils/calculations';
import HoursSummary from './HoursSummary';

interface CustomPeriodViewProps {
  entries: WorkDay[];
  onDayClick: (date: string) => void;
}

const CustomPeriodView: React.FC<CustomPeriodViewProps> = ({ entries, onDayClick }) => {
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const touchStartX = useRef<number | null>(null);

  const periodData = useMemo(() => {
    const filtered = entries.filter(e => e.date >= startDate && e.date <= endDate)
      .sort((a, b) => b.date.localeCompare(a.date));
    
    const totals = calculatePeriodTotals(filtered);
    const periodId = `custom-${startDate}-${endDate}`;
    
    return { filtered, totals, periodId };
  }, [entries, startDate, endDate]);

  const shiftPeriod = (direction: number) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diff = end.getTime() - start.getTime();
    
    const newStart = new Date(start.getTime() + (diff * direction));
    const newEnd = new Date(end.getTime() + (diff * direction));
    
    setStartDate(newStart.toISOString().split('T')[0]);
    setEndDate(newEnd.toISOString().split('T')[0]);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartX.current) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchEndX - touchStartX.current;
    
    if (deltaX > 50) shiftPeriod(-1);
    else if (deltaX < -50) shiftPeriod(1);
    
    touchStartX.current = null;
  };

  return (
    <div 
      className="space-y-6 pb-6 animate-in fade-in duration-500"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Date Selectors */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-4">
        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-2">Sélectionner une période</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-[9px] font-black text-gray-500 uppercase tracking-widest">Du</label>
            <input 
              type="date" 
              value={startDate} 
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-primary focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[9px] font-black text-gray-500 uppercase tracking-widest">Au</label>
            <input 
              type="date" 
              value={endDate} 
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-primary focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Totals Summary */}
      <HoursSummary 
        key={periodData.periodId}
        period="Personnalisée"
        periodId={periodData.periodId}
        totalReal={periodData.totals.totalReal}
        totalContract={periodData.totals.totalContract}
        effectiveWorkTime={periodData.totals.effectiveWorkTime}
        normalHours={periodData.totals.normalHours}
        overtimeWork={periodData.totals.overtimeWork}
        overtimeTravel={periodData.totals.overtimeTravel}
        onCallHours={periodData.totals.onCallHours}
        startDate={startDate}
        endDate={endDate}
      />

      {/* Entries List */}
      <div className="space-y-3">
        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Détail des {periodData.filtered.length} jours</h3>
        {periodData.filtered.map(entry => {
          const calc = parseDayData(entry);
          const isWeekend = calc.type === 'onCall';
          return (
            <button 
              key={entry.id} 
              onClick={() => onDayClick(entry.date)}
              className={`w-full text-left bg-white p-4 rounded-2xl border flex justify-between items-center transition-all active:scale-[0.98] hover:shadow-md ${isWeekend ? 'border-[#1e3a8a]/20' : 'border-gray-100'}`}
            >
              <div className="flex flex-col">
                <span className={`text-xs font-black uppercase ${isWeekend ? 'text-[#1e3a8a]' : 'text-gray-700'}`}>
                   {new Date(entry.date).toLocaleDateString('fr-FR', { weekday: 'long' })}
                </span>
                <span className="text-[10px] text-gray-400 font-bold">{new Date(entry.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <div className="text-right">
                <span className={`text-sm font-black ${isWeekend ? 'text-[#1e3a8a]' : 'text-gray-800'}`}>
                  {formatMinutesToHHMM(calc.totalReal)}
                </span>
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Volume Réel</p>
              </div>
            </button>
          );
        })}
        {periodData.filtered.length === 0 && (
          <div className="p-12 text-center text-gray-300 italic text-xs font-bold bg-white/50 rounded-3xl border border-dashed border-gray-200">
            Aucune donnée trouvée pour cette période
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomPeriodView;
