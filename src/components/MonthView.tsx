
import React, { useMemo, useState, useRef } from 'react';
import { WorkDay } from '../types';
import { calculatePeriodTotals, isWeekendDay, getMonthIdentifier } from '../utils/calculations';
import HoursSummary from './HoursSummary';

interface MonthViewProps {
  entries: WorkDay[];
  onDayClick: (date: string) => void;
}

const MonthView: React.FC<MonthViewProps> = ({ entries, onDayClick }) => {
  const [date, setDate] = useState(new Date());
  const touchStartX = useRef<number | null>(null);

  const monthData = useMemo(() => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    const monthEntries = entries.filter(e => {
      const d = new Date(e.date);
      return d.getFullYear() === year && d.getMonth() === month;
    });

    const totals = calculatePeriodTotals(monthEntries);
    const onCallDays = monthEntries.filter(e => isWeekendDay(e.date)).length;
    const periodId = getMonthIdentifier(date.toISOString());

    return { totals, firstDay, lastDay, year, month, entriesCount: monthEntries.length, onCallDays, periodId };
  }, [entries, date]);

  const changeMonth = (offset: number) => {
    const newDate = new Date(date);
    newDate.setMonth(newDate.getMonth() + offset);
    setDate(newDate);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartX.current) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchEndX - touchStartX.current;
    
    if (deltaX > 50) changeMonth(-1);
    else if (deltaX < -50) changeMonth(1);
    
    touchStartX.current = null;
  };

  const daysInMonth = monthData.lastDay.getDate();
  const startingDay = (monthData.firstDay.getDay() + 6) % 7; 
  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div 
      className="space-y-6 pb-6"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="flex items-center justify-between bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
        <button onClick={() => changeMonth(-1)} className="p-3 hover:bg-gray-100 rounded-full transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
        </button>
        <div className="text-center">
          <p className="font-black text-gray-800 capitalize text-lg tracking-tight">{date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>
        </div>
        <button onClick={() => changeMonth(1)} className="p-3 hover:bg-gray-100 rounded-full transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
        </button>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
        <div className="grid grid-cols-7 gap-2 mb-4">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => (
            <div key={d} className="text-center text-[10px] font-black text-gray-300 py-1 uppercase">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: startingDay }).map((_, i) => (
            <div key={`empty-${i}`} className="aspect-square"></div>
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dateStr = `${monthData.year}-${(monthData.month + 1).toString().padStart(2, '0')}-${dayNum.toString().padStart(2, '0')}`;
            const entry = entries.find(e => e.date === dateStr);
            const isWeekend = (startingDay + i) % 7 >= 5;
            const isToday = dateStr === todayStr;

            return (
              <button 
                key={dayNum} 
                onClick={() => onDayClick(dateStr)}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center text-xs font-black relative transition-all active:scale-90 hover:shadow-md ${
                  entry 
                    ? (isWeekend ? 'bg-[#1e3a8a] text-white' : 'bg-primary text-white') 
                    : isToday 
                      ? 'border-2 border-primary text-primary shadow-sm' 
                      : isWeekend 
                        ? 'bg-blue-50/50 text-blue-200 hover:bg-blue-100' 
                        : 'bg-gray-50 text-gray-300 hover:bg-gray-100'
                }`}
              >
                {dayNum}
                {entry && isWeekend && (
                  <span className="absolute -top-1 -right-1 text-[8px]" aria-label="Astreinte">🌙</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <HoursSummary 
        key={monthData.periodId}
        period={date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
        periodId={monthData.periodId}
        totalReal={monthData.totals.totalReal}
        totalContract={monthData.totals.totalContract}
        effectiveWorkTime={monthData.totals.effectiveWorkTime}
        normalHours={monthData.totals.normalHours}
        overtimeWork={monthData.totals.overtimeWork}
        overtimeTravel={monthData.totals.overtimeTravel}
        onCallHours={monthData.totals.onCallHours}
        isMonthly={true}
        startDate={monthData.firstDay.toISOString().split('T')[0]}
        endDate={monthData.lastDay.toISOString().split('T')[0]}
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white p-5 rounded-3xl border border-gray-100 flex flex-col items-center">
           <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Jours Ouvrés</span>
           <span className="text-2xl font-black text-gray-800">{monthData.entriesCount - monthData.onCallDays}</span>
        </div>
        <div className="bg-[#1e3a8a]/5 p-5 rounded-3xl border border-[#1e3a8a]/10 flex flex-col items-center">
           <span className="text-[10px] font-black text-[#1e3a8a] uppercase tracking-widest mb-1">Astreintes</span>
           <span className="text-2xl font-black text-[#1e3a8a]">{monthData.onCallDays}</span>
        </div>
      </div>
    </div>
  );
};

export default MonthView;
