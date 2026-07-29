
import React, { useState, useEffect } from 'react';
import { formatMinutesToHHMM, timeToMinutes, getMonthsInRange } from '../utils/calculations';

interface HoursSummaryProps {
  totalReal: number;
  totalContract: number;
  effectiveWorkTime: number;
  overtimeWork: number;
  overtimeTravel: number;
  onCallHours: number;
  normalHours: number;
  period: string;
  periodId: string;
  isMonthly?: boolean;
  startDate?: string;
  endDate?: string;
}

const Row = ({ label, minutes, color, icon, bold, subtitle }: { label: string, minutes: number, color: string, icon?: string, bold?: boolean, subtitle?: string }) => (
  <div className={`flex justify-between items-center py-3 border-b border-gray-50 last:border-0 ${bold ? 'pt-5 border-t-2 border-gray-100 mt-2' : ''}`}>
    <div className="flex items-center space-x-3">
      {icon && <span className="text-sm opacity-70">{icon}</span>}
      <div className="flex flex-col">
        <span className={`text-[10px] font-black uppercase tracking-tight ${bold ? 'text-gray-900' : 'text-gray-400'}`}>{label}</span>
        {subtitle && <span className="text-[8px] font-bold text-gray-300 uppercase italic">{subtitle}</span>}
      </div>
    </div>
    <div className="text-right">
      <span className={`text-sm font-black ${color}`}>{formatMinutesToHHMM(minutes)}</span>
    </div>
  </div>
);

const HoursSummary: React.FC<HoursSummaryProps> = ({ 
  totalReal,
  totalContract,
  effectiveWorkTime,
  overtimeWork,
  overtimeTravel,
  onCallHours, 
  period,
  periodId,
  isMonthly = false,
  startDate,
  endDate
}) => {
  const storageKey = `paid-hours-${periodId}`;
  
  // Initialize paid minutes based on the mode
  const [paidMinutes, setPaidMinutes] = useState<number>(() => {
    if (isMonthly) {
      const saved = localStorage.getItem(storageKey);
      return saved ? parseInt(saved, 10) : 0;
    } else if (startDate && endDate) {
      const months = getMonthsInRange(startDate, endDate);
      return months.reduce((acc, monthId) => {
        const saved = localStorage.getItem(`paid-hours-${monthId}`);
        return acc + (saved ? parseInt(saved, 10) : 0);
      }, 0);
    }
    return 0;
  });

  useEffect(() => {
    if (isMonthly) {
      localStorage.setItem(storageKey, paidMinutes.toString());
    }
  }, [paidMinutes, storageKey, isMonthly]);

  const workDeficit = Math.max(0, totalContract - effectiveWorkTime);
  const totalExtras = totalReal - totalContract;
  const diffReliquat = totalExtras - paidMinutes;

  return (
    <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
      <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center">
          <svg className="w-3.5 h-3.5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
          Détail {period}
        </h3>
        <span className="text-[9px] font-black bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full uppercase">Analyse Analytique</span>
      </div>
      
      <div className="p-6 space-y-1">
        <div className="mb-4">
          <Row label="Base Contractuelle" minutes={totalContract} color="text-gray-500" icon="📄" />
          <Row label="Travail Effectif" minutes={effectiveWorkTime} color="text-gray-800" icon="🛠️" subtitle="Temps passé en intervention" />
          
          {workDeficit > 0 && (
            <div className="flex justify-between items-center py-2 px-3 bg-red-50 rounded-xl border border-red-100 mt-2">
              <span className="text-[9px] font-black text-red-600 uppercase tracking-widest">⚠️ Manquant Travail</span>
              <span className="text-xs font-black text-red-700">-{formatMinutesToHHMM(workDeficit)}</span>
            </div>
          )}
        </div>

        <div className="bg-amber-50/30 rounded-2xl p-4 border border-amber-100/50 space-y-1">
          <p className="text-[8px] font-black text-amber-400 uppercase tracking-widest mb-2">Compensation & Suppléments</p>
          <Row label="Dépassement Travail (HS)" minutes={overtimeWork} color="text-amber-600" icon="📈" />
          <div className="bg-indigo-50/30 rounded-xl p-2 mt-1 border border-indigo-100/30">
            <Row label="Trajets Extra-muros" minutes={overtimeTravel} color="text-indigo-600" icon="🚗" subtitle="Au-delà de 45 min" />
          </div>
          <Row label="Astreintes (Weekend)" minutes={onCallHours} color="text-[#1e3a8a]" icon="🌙" />
        </div>
        
        <Row 
          label="Volume Travail Réel" 
          minutes={totalReal} 
          color="text-primary text-lg" 
          bold 
          subtitle="Total utilisé pour le calcul du reliquat"
        />

        <div className={`mt-8 p-5 rounded-3xl border space-y-4 shadow-inner ${isMonthly ? 'bg-blue-50/40 border-blue-100/50' : 'bg-gray-50/40 border-gray-100/50 opacity-80'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-blue-800">
              <span className="text-lg">{isMonthly ? '💰' : '📊'}</span>
              <div className="flex flex-col">
                <label className="text-[10px] font-black uppercase tracking-widest">Régularisé Paie</label>
                <span className="text-[7px] font-bold text-blue-400 uppercase leading-none">
                  {isMonthly ? 'Saisir depuis votre fiche de paie' : 'Uniquement modifiable au mois'}
                </span>
              </div>
            </div>
            <div className="relative">
              <input 
                type="time" 
                value={formatMinutesToHHMM(paidMinutes)} 
                onChange={(e) => setPaidMinutes(timeToMinutes(e.target.value))}
                disabled={!isMonthly}
                className={`p-3 bg-white border rounded-xl font-black text-xs w-28 text-center shadow-sm outline-none pr-8 ${isMonthly ? 'border-blue-200 text-blue-700 focus:ring-4 focus:ring-blue-100' : 'border-gray-200 text-gray-400 cursor-not-allowed'}`}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] opacity-30">h</span>
            </div>
          </div>

          <div className={`pt-4 border-t flex justify-between items-center ${isMonthly ? 'border-blue-200/50' : 'border-gray-200/50'}`}>
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest">Reliquat à percevoir</span>
              <p className="text-[8px] text-blue-400 font-bold leading-none mt-1 uppercase italic">Gain net (HS + Trajets + Astr.)</p>
            </div>
            <div className="text-right">
              <span className={`text-xl font-black ${diffReliquat > 0 ? 'text-amber-600' : diffReliquat < 0 ? 'text-red-500' : 'text-success'}`}>
                {diffReliquat > 0 ? '+' : ''}{formatMinutesToHHMM(diffReliquat)}
              </span>
            </div>
          </div>
          
          <div className="bg-white/40 p-3 rounded-xl border border-blue-100/50">
             <p className="text-[8px] font-bold text-blue-400 leading-relaxed italic text-center">
               {isMonthly 
                 ? "Note : Le reliquat correspond à la somme des dépassements non encore réglés."
                 : "Note : Les régularisations se font uniquement lors de la réception de la fiche de paie mensuelle."}
             </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HoursSummary;
