
import React, { useState } from 'react';
import { WorkDay, DetectedStop } from '../types';
import { parseDayData, formatMinutesToHHMM, timeToMinutes } from '../utils/calculations';
import DailyMap from './DailyMap';
import { useSettings } from '../hooks/useSettings';

interface DayViewProps {
  day: WorkDay;
  onEdit: () => void;
  onDelete: () => void;
  onUpdate: (day: WorkDay) => void;
}

const DayView: React.FC<DayViewProps> = ({ day, onEdit, onDelete, onUpdate }) => {
  // Option pour visualiser ou réduire : on initialise à false pour un rendu "réduit" par défaut
  const [showMap, setShowMap] = useState(false);
  const { addClient } = useSettings();
  
  const calc = parseDayData(day);
  const dateStr = new Date(day.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const isWeekend = calc.type === 'onCall';

  const startDay = timeToMinutes(day.departureHome);
  const endDay = timeToMinutes(day.arrivalHome);
  const spanMinutes = endDay >= startDay ? endDay - startDay : (24 * 60 - startDay) + endDay;

  const hasMapData = (day.liveTrace && day.liveTrace.length > 0) || (day.detectedStops && day.detectedStops.length > 0);

  const handleStopClick = (stop: DetectedStop) => {
    const isLunch = window.confirm("S'agit-il de votre pause déjeuner ?\n\nOK = OUI (Icône Couverts)\nAnnuler = NON (Client standard / Autre)");
    let stopName = "";
    
    if (isLunch) {
        const currentName = (stop.name && stop.name.includes('Déjeuner')) ? stop.name.replace('Pause Déjeuner: ', '').replace('Pause Déjeuner', '') : '';
        const detail = prompt("Nom du restaurant ou lieu (optionnel) :", currentName.trim());
        stopName = detail ? `Pause Déjeuner: ${detail}` : "Pause Déjeuner";
    } else {
        const defaultName = (stop.name && !stop.name.includes('Déjeuner')) ? stop.name : "";
        const clientName = prompt("Nom du Client / Chantier :", defaultName);
        if (clientName === null) return; 
        stopName = clientName;
        
        if (stopName) {
           addClient({ name: stopName, lat: stop.lat, lng: stop.lng });
        }
    }

    const updatedStops = day.detectedStops?.map(s => s.id === stop.id ? { ...s, name: stopName } : s) || [];
    const updatedDay = { ...day, detectedStops: updatedStops };
    onUpdate(updatedDay);
  };

  const getDiffColorClass = (diff: number) => {
    if (diff > 0.001) return 'text-success';
    if (diff < -0.001) return 'text-danger';
    return 'text-black';
  };

  return (
    <div className={`bg-white rounded-[32px] shadow-sm border overflow-hidden ${isWeekend ? 'border-[#1e3a8a]/20' : 'border-gray-100'}`}>
      <div className={`p-6 border-b flex justify-between items-start ${isWeekend ? 'bg-[#1e3a8a]/5 border-[#1e3a8a]/10' : 'border-gray-50'}`}>
        <div>
          <h3 className={`text-lg font-black capitalize ${isWeekend ? 'text-[#1e3a8a]' : 'text-gray-800'}`}>{dateStr}</h3>
          <p className={`text-[10px] font-black uppercase tracking-widest ${isWeekend ? 'text-orange-500' : 'text-gray-400'}`}>
            {isWeekend ? '🌙 Astreinte' : 'Journée Normalisée'}
          </p>
        </div>
        <div className="flex space-x-1">
          <button onClick={onEdit} className="p-2 text-gray-300 hover:text-primary transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button>
          <button onClick={onDelete} className="p-2 text-gray-300 hover:text-danger transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {!isWeekend && (day.firstClient || day.lastClient) && (
           <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 space-y-2">
              <div className="flex items-center space-x-2">
                 <span className="text-[10px] font-black text-blue-400 uppercase w-12 shrink-0">Début</span>
                 <div className="h-px bg-blue-200 flex-1"></div>
                 <span className="text-xs font-bold text-gray-700 truncate max-w-[150px]">{day.firstClient || "Non spécifié"}</span>
              </div>
              <div className="flex items-center space-x-2">
                 <span className="text-[10px] font-black text-blue-400 uppercase w-12 shrink-0">Fin</span>
                 <div className="h-px bg-blue-200 flex-1"></div>
                 <span className="text-xs font-bold text-gray-700 truncate max-w-[150px]">{day.lastClient || "Non spécifié"}</span>
              </div>
           </div>
        )}

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center">
              <svg className="w-3 h-3 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"></path></svg>
              Tracé sauvegardé
            </span>
            <button 
              onClick={() => setShowMap(!showMap)}
              className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-tight transition-all active:scale-95 border ${showMap ? 'bg-primary/10 text-primary border-primary/20' : 'bg-gray-50 text-gray-400 border-gray-100'}`}
            >
              {showMap ? 'Réduire' : 'Visualiser'}
            </button>
          </div>
          {showMap && (
            <div className="animate-in fade-in zoom-in-95 duration-500">
              {hasMapData ? (
                <>
                  <DailyMap 
                    path={day.liveTrace || []} 
                    stops={day.detectedStops || []}
                    onStopClick={handleStopClick}
                  />
                  <p className="text-[9px] text-gray-400 text-center mt-2 italic">Touchez un point rouge pour le nommer ou définir une pause.</p>
                </>
              ) : (
                <div className="w-full h-32 bg-gray-50 rounded-2xl border border-dashed border-gray-200 flex flex-col items-center justify-center space-y-2">
                  <svg className="w-8 h-8 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tracé non disponible</p>
                  <p className="text-[8px] text-gray-300 font-bold px-8 text-center uppercase">Aucune donnée GPS enregistrée pour cette journée</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-gray-400 uppercase">Amplitude</span>
              <span className="text-sm font-black text-gray-700">{formatMinutesToHHMM(spanMinutes)}</span>
            </div>
            <div className="text-right flex flex-col items-end">
              <span className="text-[10px] font-black text-primary uppercase">Total Réel</span>
              <span className="text-xl font-black text-primary tracking-tight">{formatMinutesToHHMM(calc.totalReal)}</span>
            </div>
          </div>
          <div className="h-4 w-full bg-gray-100 rounded-full overflow-hidden flex shadow-inner">
            {isWeekend ? (
              <div className="h-full bg-[#1e3a8a]" style={{ width: '100%' }}></div>
            ) : (
              <>
                <div className="h-full bg-blue-300" style={{ width: `${(calc.travelOut / spanMinutes) * 100}%` }}></div>
                <div className="h-full bg-primary" style={{ width: `${(calc.effectiveWorkTime / spanMinutes) * 100}%` }}></div>
                <div className="h-full bg-orange-300/40" style={{ width: `${(day.pauseDuration / spanMinutes) * 100}%` }}></div>
                <div className="h-full bg-blue-300" style={{ width: `${(calc.travelBack / spanMinutes) * 100}%` }}></div>
              </>
            )}
          </div>
        </div>

        {!isWeekend && (
          <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center border border-gray-100">
            <div>
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Base Contrat</p>
              <p className="text-xs font-bold text-gray-600">{formatMinutesToHHMM(calc.normalHours)}</p>
            </div>
            <div className="h-8 w-px bg-gray-200"></div>
            <div className="text-right">
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Écart Journée</p>
              <p className={`text-sm font-black ${getDiffColorClass(calc.diffContract)}`}>
                {(calc.diffContract > 0.001 ? '+' : '') + formatMinutesToHHMM(calc.diffContract)}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-[9px] text-gray-400 font-black uppercase mb-1">Travail Eff.</p>
            <p className="text-sm font-black text-gray-800">{formatMinutesToHHMM(calc.effectiveWorkTime)}</p>
          </div>
          <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100">
            <p className="text-[9px] text-amber-600 font-black uppercase mb-1">H. Sup (+)</p>
            <p className="text-sm font-black text-amber-700">+{formatMinutesToHHMM(calc.overtimeHours)}</p>
          </div>
          <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100">
            <div className="flex justify-between items-center mb-1">
              <p className="text-[9px] text-indigo-600 font-black uppercase">Trajet Extra</p>
              <p className="text-[10px] font-black text-indigo-700">{formatMinutesToHHMM(calc.extraTravelTime)}</p>
            </div>
            <div className="flex flex-col space-y-0.5 border-t border-indigo-200 pt-1.5 mt-1">
               <div className="flex justify-between text-[8px] font-bold text-indigo-500/80 uppercase">
                 <span>☀️ Matin</span>
                 <span className={calc.extraTravelOut > 0 ? 'text-indigo-600 font-black' : ''}>+{formatMinutesToHHMM(calc.extraTravelOut)}</span>
               </div>
               <div className="flex justify-between text-[8px] font-bold text-indigo-500/80 uppercase">
                 <span>🌙 Soir</span>
                 <span className={calc.extraTravelBack > 0 ? 'text-indigo-600 font-black' : ''}>+{formatMinutesToHHMM(calc.extraTravelBack)}</span>
               </div>
            </div>
          </div>
          <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
            <p className="text-[9px] text-blue-500 font-black uppercase mb-1">Pauses</p>
            <p className="text-sm font-black text-blue-700">{formatMinutesToHHMM(day.pauseDuration)}</p>
          </div>
        </div>

        {isWeekend && day.pauses && day.pauses.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {day.pauses.map((p, i) => (
              <span key={i} className="px-3 py-1 bg-gray-50 border border-gray-100 rounded-lg text-[9px] font-black text-gray-400">PAUSE {i+1}: {p}M</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DayView;
