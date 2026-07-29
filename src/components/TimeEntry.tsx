
import React, { useState, useMemo } from 'react';
import { WorkDay, WorkDayType, DayDefault } from '../types';
import { formatMinutesToHHMM, timeToMinutes, isWeekendDay } from '../utils/calculations';
import { useSettings } from '../hooks/useSettings';

interface TimeEntryProps {
  onSave: (entry: WorkDay) => void;
  onCancel: () => void;
  initialData?: Partial<WorkDay>;
}

interface PauseItem {
  id: string;
  duration: number; // minutes
}

const WEEK_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const TimeEntry: React.FC<TimeEntryProps> = ({ onSave, onCancel, initialData }) => {
  const { settings } = useSettings();
  
  const [pauses, setPauses] = useState<PauseItem[]>(() => {
    if (initialData?.pauses && isWeekendDay(initialData.date || '')) {
       return initialData.pauses.map((d, i) => ({ id: `p-${i}`, duration: d }));
    }
    return [];
  });

  const getDayDefault = (dateStr: string): DayDefault => {
    const d = new Date(dateStr + 'T12:00:00');
    const dayIndex = d.getDay();
    const dayName = WEEK_DAYS[dayIndex];
    return (settings.defaults as any)[dayName] || (settings.defaults as any).monday;
  };

  const [formData, setFormData] = useState<WorkDay>(() => {
    const date = initialData?.date || new Date().toISOString().split('T')[0];
    const isWeekend = isWeekendDay(date);
    const defaults = getDayDefault(date);
    
    // On priorise toujours les defaults de l'utilisateur pour les heures
    // sauf si c'est une édition de journée existante (qui a déjà des heures saisies)
    const isEdit = !!initialData?.id && (!!initialData?.departureHome);

    return {
      id: initialData?.id || Date.now().toString(),
      date,
      type: isWeekend ? 'onCall' : 'normal',
      departureHome: isEdit ? (initialData?.departureHome || defaults.departureHome) : defaults.departureHome,
      arrivalClient: isEdit ? (initialData?.arrivalClient || (isWeekend ? undefined : defaults.arrivalClient)) : (isWeekend ? undefined : defaults.arrivalClient),
      firstClient: initialData?.firstClient || '',
      pauseDuration: isEdit ? (initialData?.pauseDuration || defaults.pauseDuration) : defaults.pauseDuration,
      departureClient: isEdit ? (initialData?.departureClient || (isWeekend ? undefined : defaults.departureClient)) : (isWeekend ? undefined : defaults.departureClient),
      lastClient: initialData?.lastClient || '',
      arrivalHome: isEdit ? (initialData?.arrivalHome || defaults.arrivalHome) : defaults.arrivalHome,
      pauses: initialData?.pauses,
      // On garde les données de traçage pour la carte info
      liveTrace: initialData?.liveTrace,
      detectedStops: initialData?.detectedStops,
    };
  });

  const isWeekend = useMemo(() => isWeekendDay(formData.date), [formData.date]);



  const applyTypeDay = () => {
    const defaults = getDayDefault(formData.date);
    setFormData(prev => ({
      ...prev,
      departureHome: defaults.departureHome,
      arrivalClient: isWeekend ? undefined : defaults.arrivalClient,
      pauseDuration: defaults.pauseDuration,
      departureClient: isWeekend ? undefined : defaults.departureClient,
      arrivalHome: defaults.arrivalHome,
      type: isWeekend ? 'onCall' : 'normal'
    }));
    if (isWeekend) setPauses([]);
  };

  const addPause = () => {
    const newPause = { id: Date.now().toString(), duration: 30 };
    setPauses(prev => {
      const updated = [...prev, newPause];
      if (isWeekend) {
        setFormData(f => ({
          ...f,
          pauseDuration: updated.reduce((acc, p) => acc + p.duration, 0),
          pauses: updated.map(p => p.duration)
        }));
      }
      return updated;
    });
  };

  const removePause = (id: string) => {
    setPauses(prev => {
      const updated = prev.filter(p => p.id !== id);
      if (isWeekend) {
        setFormData(f => ({
          ...f,
          pauseDuration: updated.reduce((acc, p) => acc + p.duration, 0),
          pauses: updated.map(p => p.duration)
        }));
      }
      return updated;
    });
  };

  const updatePause = (id: string, duration: number) => {
    setPauses(prev => {
      const updated = prev.map(p => p.id === id ? { ...p, duration } : p);
      if (isWeekend) {
        setFormData(f => ({
          ...f,
          pauseDuration: updated.reduce((acc, p) => acc + p.duration, 0),
          pauses: updated.map(p => p.duration)
        }));
      }
      return updated;
    });
  };

  const errors = useMemo(() => {
    const newErrors: string[] = [];
    const t1 = timeToMinutes(formData.departureHome);
    const t4 = timeToMinutes(formData.arrivalHome);
    if (t4 < t1 && t4 !== 0) newErrors.push("L'heure de retour doit être après l'heure de départ.");
    if (!isWeekend) {
      const t2 = timeToMinutes(formData.arrivalClient || '');
      const t3 = timeToMinutes(formData.departureClient || '');
      if (t2 < t1) newErrors.push("L'arrivée chez le client doit être après le départ.");
      if (t3 < t2) newErrors.push("Le départ du client doit être après l'arrivée.");
      if (t4 < t3) newErrors.push("Le retour doit être après le départ client.");
    }
    return newErrors;
  }, [formData, isWeekend]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'date') {
      const newIsWeekend = isWeekendDay(value);
      const defaults = getDayDefault(value);
      const newType: WorkDayType = newIsWeekend ? 'onCall' : 'normal';
      
      setFormData(prev => ({ 
        ...prev, 
        date: value,
        type: newType,
        pauseDuration: defaults.pauseDuration,
        departureHome: defaults.departureHome,
        arrivalHome: defaults.arrivalHome,
        arrivalClient: newIsWeekend ? undefined : defaults.arrivalClient,
        departureClient: newIsWeekend ? undefined : defaults.departureClient,
        pauses: newIsWeekend ? [] : undefined
      }));
      if (newIsWeekend) setPauses([]);
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (errors.length === 0) onSave(formData);
  };

  return (
    <div className="bg-white rounded-[40px] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-700 border border-gray-100">
      <datalist id="clients-list">
        {settings.clients.map((c, i) => (
          <option key={i} value={c.name} />
        ))}
      </datalist>

      <div className={`p-8 text-white transition-all duration-700 ${isWeekend ? 'bg-[#1e3a8a]' : 'bg-primary'}`}>
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center space-x-3">
              <span className="text-3xl filter drop-shadow-lg">{isWeekend ? '🌙' : '✍️'}</span>
              <h2 className="text-2xl font-black tracking-tight">{isWeekend ? 'Astreinte' : 'Saisie Manuelle'}</h2>
            </div>
            <p className="text-[10px] uppercase opacity-60 font-black tracking-[0.3em] mt-2">Mode Saisie Totale</p>
          </div>
          <button type="button" onClick={applyTypeDay} title="Reset horaires types" className="bg-white/10 hover:bg-white/20 p-3 rounded-2xl backdrop-blur-md transition-all active:scale-90">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-8 space-y-8">
        <div className="space-y-6">
          <div className="relative">
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">📅 Date du relevé</label>
            <input type="date" name="date" value={formData.date} onChange={handleChange} className="w-full p-4 bg-gray-50/50 border border-gray-100 rounded-[20px] font-black text-gray-700 focus:outline-none focus:border-primary transition-colors" />
          </div>

          {!isWeekend ? (
            <div className="grid grid-cols-1 gap-6">
              {/* Matin */}
              <div className="space-y-3 p-4 bg-blue-50/30 rounded-3xl border border-blue-50">
                <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest block mb-2">Matin & Premier Trajet</span>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider">🏠 Départ</label>
                    <input type="time" name="departureHome" value={formData.departureHome} onChange={handleChange} className="w-full p-4 bg-white border border-gray-100 rounded-2xl font-black text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider">🏢 Arrivée 1er</label>
                    <input type="time" name="arrivalClient" value={formData.arrivalClient} onChange={handleChange} className="w-full p-4 bg-white border border-gray-100 rounded-2xl font-black text-sm" />
                  </div>
                </div>
                <div className="pt-2">
                   <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider block mb-1">Premier Client (Optionnel)</label>
                   <input 
                      type="text" 
                      name="firstClient" 
                      list="clients-list"
                      placeholder="Ex: Chantier A..."
                      value={formData.firstClient || ''} 
                      onChange={handleChange} 
                      className="w-full p-3 bg-white border border-gray-100 rounded-xl text-xs font-bold focus:ring-1 focus:ring-primary" 
                    />
                </div>
              </div>

              {/* Pause */}
              <div className="p-4 bg-orange-50/30 rounded-3xl border border-orange-100 flex items-center justify-between">
                <div className="flex flex-col">
                  <label className="text-[10px] font-black text-orange-800 uppercase tracking-widest">Pause Déjeuner</label>
                  <span className="text-[8px] font-bold text-orange-400 uppercase">Saisie Manuelle</span>
                </div>
                <input type="time" value={formatMinutesToHHMM(formData.pauseDuration)} onChange={(e) => setFormData(p => ({ ...p, pauseDuration: timeToMinutes(e.target.value) }))} className="p-2.5 bg-white border border-orange-100 rounded-xl font-black text-xs w-24 text-center text-orange-700" />
              </div>

              {/* Soir */}
              <div className="space-y-3 p-4 bg-blue-50/30 rounded-3xl border border-blue-50">
                <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest block mb-2">Fin de journée & Retour</span>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider">🏢 Départ Dernier</label>
                    <input type="time" name="departureClient" value={formData.departureClient} onChange={handleChange} className="w-full p-4 bg-white border border-gray-100 rounded-2xl font-black text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider">🏠 Retour</label>
                    <input type="time" name="arrivalHome" value={formData.arrivalHome} onChange={handleChange} className="w-full p-4 bg-white border border-gray-100 rounded-2xl font-black text-sm" />
                  </div>
                </div>
                <div className="pt-2">
                   <label className="text-[9px] font-black text-gray-400 uppercase tracking-wider block mb-1">Dernier Client (Optionnel)</label>
                   <input 
                      type="text" 
                      name="lastClient" 
                      list="clients-list"
                      placeholder="Ex: Chantier B..."
                      value={formData.lastClient || ''} 
                      onChange={handleChange} 
                      className="w-full p-3 bg-white border border-gray-100 rounded-xl text-xs font-bold focus:ring-1 focus:ring-primary" 
                    />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="p-5 bg-[#1e3a8a]/5 rounded-3xl border border-blue-100 space-y-2">
                  <label className="text-[10px] font-black text-[#1e3a8a] uppercase tracking-widest">🏠 Heure Début</label>
                  <input type="time" name="departureHome" value={formData.departureHome} onChange={handleChange} className="w-full bg-transparent border-none p-0 text-2xl font-black text-[#1e3a8a] focus:ring-0" />
                </div>
                <div className="p-5 bg-[#1e3a8a]/5 rounded-3xl border border-blue-100 space-y-2">
                  <label className="text-[10px] font-black text-[#1e3a8a] uppercase tracking-widest">🏠 Heure Fin</label>
                  <input type="time" name="arrivalHome" value={formData.arrivalHome} onChange={handleChange} className="w-full bg-transparent border-none p-0 text-2xl font-black text-[#1e3a8a] focus:ring-0" />
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center px-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">☕ Cumul Pauses</label>
                  <button type="button" onClick={addPause} className="px-4 py-2 bg-blue-50 text-[#1e3a8a] rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-sm">+ Pause</button>
                </div>
                <div className="space-y-2">
                  {pauses.map((p) => (
                    <div key={p.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-2xl border border-gray-100 animate-in slide-in-from-right-4">
                      <input type="time" value={formatMinutesToHHMM(p.duration)} onChange={(e) => updatePause(p.id, timeToMinutes(e.target.value))} className="flex-1 bg-white border border-gray-200 rounded-lg p-2 text-xs font-bold" />
                      <button type="button" onClick={() => removePause(p.id)} className="p-2 text-red-400 hover:text-red-600 font-black text-lg">✕</button>
                    </div>
                  ))}
                  {pauses.length === 0 && <p className="text-[10px] text-center text-gray-300 italic py-2">Aucune pause enregistrée</p>}
                </div>
              </div>
            </div>
          )}
        </div>

        {errors.length > 0 && (
          <div className="space-y-1 bg-red-50 p-3 rounded-2xl border border-red-100">
            {errors.map((err, i) => (
              <p key={i} className="text-[10px] font-bold text-red-500 text-center">✕ {err}</p>
            ))}
          </div>
        )}

        <div className="flex space-x-4">
          <button type="button" onClick={onCancel} className="flex-1 py-5 bg-gray-50 text-gray-400 rounded-[24px] font-black text-[10px] uppercase tracking-widest">Annuler</button>
          <button type="submit" disabled={errors.length > 0} className={`flex-[2] py-5 text-white rounded-[24px] font-black text-[10px] uppercase tracking-[0.2em] shadow-2xl transition-all active:scale-95 ${isWeekend ? 'bg-[#1e3a8a]' : 'bg-primary'}`}>Enregistrer 💾</button>
        </div>
      </form>
    </div>
  );
};

export default TimeEntry;
