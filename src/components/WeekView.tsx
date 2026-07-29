
import React, { useMemo, useState, useRef } from 'react';
import { WorkDay } from '../types';
import { parseDayData, formatMinutesToHHMM, calculatePeriodTotals } from '../utils/calculations';
import HoursSummary from './HoursSummary';

interface WeekViewProps {
  entries: WorkDay[];
  onDayClick: (date: string) => void;
}

// Fonction utilitaire pour formater en YYYY-MM-DD localement (sans conversion UTC)
const formatLocalYYYYMMDD = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const WeekView: React.FC<WeekViewProps> = ({ entries, onDayClick }) => {
  const [selectedWeekOffset, setSelectedWeekOffset] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const weekData = useMemo(() => {
    // 1. On part de maintenant
    const now = new Date();
    // 2. On se place à midi pour éviter les problèmes de changement d'heure/fuseau lors des calculs
    now.setHours(12, 0, 0, 0);

    // 3. On applique le décalage de semaine (offset)
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + (selectedWeekOffset * 7));

    // 4. On cherche le Lundi de la semaine ciblée
    // getDay() : 0 = Dimanche, 1 = Lundi, ... 6 = Samedi
    const dayOfWeek = targetDate.getDay();
    // Si Dimanche (0) -> on recule de 6 jours. Sinon on recule de (jour - 1).
    const distToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const currentWeekStart = new Date(targetDate);
    currentWeekStart.setDate(targetDate.getDate() - distToMonday);
    
    // IMPORTANT : On formate manuellement pour garder la date locale
    // Si on utilisait toISOString(), minuit à Paris deviendrait 23h la veille -> décalage d'un jour
    const startStr = formatLocalYYYYMMDD(currentWeekStart);

    const currentWeekEnd = new Date(currentWeekStart);
    currentWeekEnd.setDate(currentWeekStart.getDate() + 6);
    const endStr = formatLocalYYYYMMDD(currentWeekEnd);

    const weekEntries = entries.filter(e => e.date >= startStr && e.date <= endStr)
      .sort((a, b) => a.date.localeCompare(b.date));

    const totals = calculatePeriodTotals(weekEntries);

    return { entries: weekEntries, totals, startStr, endStr };
  }, [entries, selectedWeekOffset]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartX.current) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchEndX - touchStartX.current;
    
    if (deltaX > 50) setSelectedWeekOffset(v => v - 1);
    else if (deltaX < -50) setSelectedWeekOffset(v => v + 1);
    
    touchStartX.current = null;
  };

  const targetMinutes = 35 * 60;
  const progress = Math.min(100, (weekData.totals.totalReal / targetMinutes) * 100);

  const periodTitle = `${new Date(weekData.startStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} au ${new Date(weekData.endStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;

  return (
    <div 
      className="space-y-6 pb-6 animate-in fade-in duration-500"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="flex items-center justify-between bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
        <button onClick={() => setSelectedWeekOffset(v => v - 1)} className="p-3 hover:bg-gray-100 rounded-full transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg></button>
        <div className="text-center">
          <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Semaine</span>
          <p className="font-black text-gray-800">{periodTitle}</p>
        </div>
        <button onClick={() => setSelectedWeekOffset(v => v + 1)} className="p-3 hover:bg-gray-100 rounded-full transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg></button>
      </div>

      <div className="bg-white p-6 rounded-[32px] shadow-sm border border-gray-100 space-y-6">
        <div className="space-y-2">
          <div className="flex justify-between items-end">
            <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Volume Réel / Objectif</h4>
            <span className="text-xs font-black text-primary">{formatMinutesToHHMM(weekData.totals.totalReal)} / 35H</span>
          </div>
          <div className="h-4 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner flex">
            <div className="h-full bg-success/80 transition-all duration-700" style={{ width: `${progress}%` }}></div>
          </div>
        </div>

        <div className="h-32 flex items-end justify-between px-2 pt-4">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, idx) => {
            const date = new Date(weekData.startStr);
            date.setDate(date.getDate() + idx);
            const dateStr = formatLocalYYYYMMDD(date);
            
            const entry = weekData.entries.find(e => e.date === dateStr);
            const calc = entry ? parseDayData(entry) : null;
            
            const realH = calc ? calc.totalReal / 60 : 0;
            const maxH = 12;
            const hPercent = Math.min(100, (realH / maxH) * 100) + '%';

            return (
              <button 
                key={idx} 
                onClick={() => onDayClick(dateStr)}
                className="flex flex-col items-center flex-1 h-full relative group transition-transform active:scale-95"
              >
                <div className="flex-1 w-5 flex flex-col-reverse rounded-t-lg overflow-hidden bg-gray-50 group-hover:bg-gray-100">
                   <div style={{ height: hPercent }} className={`${idx >= 5 ? 'bg-[#1e3a8a]' : 'bg-primary'}`}></div>
                </div>
                <span className={`text-[10px] font-black mt-2 ${idx >= 5 ? 'text-orange-400' : 'text-gray-300'}`}>{day}</span>
              </button>
            );
          })}
        </div>
      </div>

      <HoursSummary 
        key={weekData.startStr}
        period={`Semaine ${periodTitle}`}
        periodId={`W-${weekData.startStr}`}
        totalReal={weekData.totals.totalReal}
        totalContract={weekData.totals.totalContract}
        effectiveWorkTime={weekData.totals.effectiveWorkTime}
        normalHours={weekData.totals.normalHours}
        overtimeWork={weekData.totals.overtimeWork}
        overtimeTravel={weekData.totals.overtimeTravel}
        onCallHours={weekData.totals.onCallHours}
      />

      <div className="space-y-2.5">
        {weekData.entries.map(entry => {
          const calc = parseDayData(entry);
          const isWeekend = calc.type === 'onCall';
          return (
            <button 
              key={entry.id} 
              onClick={() => onDayClick(entry.date)}
              className={`w-full text-left bg-white p-4 rounded-2xl border flex justify-between items-center transition-all active:scale-[0.98] ${isWeekend ? 'border-[#1e3a8a]/20' : 'border-gray-100'}`}
            >
              <div className="flex flex-col">
                <span className={`text-xs font-black uppercase ${isWeekend ? 'text-[#1e3a8a]' : 'text-gray-700'}`}>
                   {new Date(entry.date).toLocaleDateString('fr-FR', { weekday: 'long' })}
                </span>
                <span className="text-[9px] text-gray-400 font-bold uppercase">{new Date(entry.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
              </div>
              <div className="text-right">
                <span className={`text-sm font-black ${isWeekend ? 'text-[#1e3a8a]' : 'text-gray-900'}`}>
                  {formatMinutesToHHMM(calc.totalReal)}
                </span>
                <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">Volume Réel</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default WeekView;
