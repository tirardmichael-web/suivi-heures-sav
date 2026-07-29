import React, { useState, useEffect, useMemo, Suspense, lazy, useRef } from 'react';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import TimeEntry from './components/TimeEntry';
import DayView from './components/DayView';
import ExportModal from './components/ExportModal';
import HelpModal from './components/HelpModal';
import ExitModal from './components/ExitModal';
import OnboardingModal from './components/OnboardingModal';
import LiveRadarMap from './components/LiveRadarMap';
import { ViewType, WorkDay, DetectedStop } from './types';
import { useTimeTracking } from './hooks/useTimeTracking';
import { useNotifications } from './hooks/useNotifications';
import { useAutoBackup, performBackupToHandle } from './hooks/useAutoBackup';
import { selectFolder, getFolderHandle, verifyPermission } from './utils/fileSystem';
import { useSettings } from './hooks/useSettings';
import { findNearestLocation, calculateDistance } from './utils/geolocation';
import { getActiveSession, saveActiveSession, clearActiveSession, ActiveSession, hasUnsavedChanges } from './utils/storage';

const WeekView = lazy(() => import('./components/WeekView'));
const MonthView = lazy(() => import('./components/MonthView'));
const CustomPeriodView = lazy(() => import('./components/CustomPeriodView'));
const Statistics = lazy(() => import('./components/Statistics'));
const Settings = lazy(() => import('./components/Settings'));

const LoadingView = () => (
  <div className="flex flex-col items-center justify-center h-64 space-y-3">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    <p className="text-xs font-bold text-gray-400 animate-pulse">Chargement...</p>
  </div>
);

const App: React.FC = () => {
  const { settings, addClient } = useSettings();
  const [currentView, setCurrentView] = useState<ViewType>(ViewType.DAY);
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [showStartConfirm, setShowStartConfirm] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [trackingDate, setTrackingDate] = useState(new Date().toISOString().split('T')[0]);

  
  const touchStartX = useRef<number | null>(null);

  // Tracking State
  const [isTracking, setIsTracking] = useState(false);
  // Carte visible par défaut
  const [showRadarMap, setShowRadarMap] = useState(true);
  const [currentLocationName, setCurrentLocationName] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{lat: number, lng: number} | null>(null);
  const [isAtHome, setIsAtHome] = useState<boolean | null>(null);
  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<any>(null);

  // Session Active (Persistent)
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(getActiveSession());
  const [proposedData, setProposedData] = useState<Partial<WorkDay> | null>(null);

  // Logic pour la détection d'arrêts
  const lastLoggedPos = useRef<{lat: number, lng: number, time: number} | null>(null);
  const stopDetector = useRef<{lat: number, lng: number, startTime: number} | null>(null);

  const { entries, isLoading, addOrUpdateEntry, removeEntry, clearData, refresh } = useTimeTracking();
  const { settings: notifSettings, setSettings: setNotifSettings } = useNotifications();

  useAutoBackup();

  // Check Onboarding (First Use Logic)
  useEffect(() => {
    // Si pas de position domicile définie, on propose l'onboarding
    if (!settings.profile.homeLocation) {
      // Petit délai pour l'animation
      const timer = setTimeout(() => setShowOnboarding(true), 1000);
      return () => clearTimeout(timer);
    }
  }, [settings.profile.homeLocation]);

  useEffect(() => {
    if (activeSession) {
      setIsTracking(true);
      setShowRadarMap(true);
    }
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [entries]);

  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLock.current = await navigator.wakeLock.request('screen');
      }
    } catch (err) { console.warn("Wake Lock refusé", err); }
  };

  const releaseWakeLock = () => {
    if (wakeLock.current) {
      wakeLock.current.release();
      wakeLock.current = null;
    }
  };

  const startNewSession = (date: string = new Date().toISOString().split('T')[0]) => {
    const newSession: ActiveSession = { 
      targetDate: date,
      startTime: Date.now(), 
      trace: [], 
      stops: [], 
      totalLunchMinutes: 0 
    };
    saveActiveSession(newSession);
    setActiveSession(newSession);
    setIsTracking(true);
    setShowRadarMap(true); // Force l'affichage de la carte
  };

  const stopCurrentSession = () => {
    setIsTracking(false);
    if (activeSession) {
      // Sécurité : si le tracé est vide mais qu'on a une position connue (cas statique), on l'ajoute
      const finalTrace = [...activeSession.trace];
      if (finalTrace.length === 0 && userCoords) {
         finalTrace.push({ lat: userCoords.lat, lng: userCoords.lng, timestamp: Date.now() });
      }

      const proposal: Partial<WorkDay> = {
        date: activeSession.targetDate,
        liveTrace: finalTrace,
        detectedStops: activeSession.stops
      };
      setProposedData(proposal);
      setShowEntryForm(true);
    }
  };

  // LOGIQUE DE SURVEILLANCE GEOGRAPHIC (Master Watcher)
  useEffect(() => {
    if (!settings.display.autoTrackEnabled) {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      releaseWakeLock();
      return;
    }

    if (navigator.geolocation) {
      requestWakeLock();
      watchId.current = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          const now = Date.now();
          
          // Mise à jour visuelle (même si la précision est moyenne)
          setUserCoords({ lat: latitude, lng: longitude });

          // FILTRAGE PRÉCISION : Si la précision est > 100m, on ignore ce point pour la logique métier
          if (accuracy > 100) {
             console.log("GPS Ignored (Low Accuracy):", accuracy);
             return;
          }

          // Définition de la proximité domicile (200m)
          const currentlyAtHome = settings.profile.homeLocation 
            ? calculateDistance(latitude, longitude, settings.profile.homeLocation.lat, settings.profile.homeLocation.lng) < 200
            : false;

          // 1. Logique AUTOMATIQUE (Geofencing)
          if (settings.profile.homeLocation) {
            if (isAtHome !== null) {
              // On vient de QUITTER la maison -> START AUTO
              if (isAtHome && !currentlyAtHome && !isTracking) {
                console.log("AUTO-START: Maison quittée");
                startNewSession();
              }
              // On vient de REJOINDRE la maison -> STOP AUTO
              if (!isAtHome && currentlyAtHome && isTracking) {
                console.log("AUTO-STOP: Maison rejointe");
                stopCurrentSession();
              }
            }
            setIsAtHome(currentlyAtHome);
          }

          // 2. Si le tracking est actif, on enregistre le journal
          if (isTracking) {
            const currentSession = getActiveSession();
            if (!currentSession) return;

            // Sécurité : initialiser le tableau si manquant
            if (!currentSession.stops) currentSession.stops = [];

            let updated = false;

            // Logique de tracé (50m ou 1min)
            if (!lastLoggedPos.current || 
                calculateDistance(latitude, longitude, lastLoggedPos.current.lat, lastLoggedPos.current.lng) > 50 ||
                now - lastLoggedPos.current.time > 60000) {
              currentSession.trace.push({ lat: latitude, lng: longitude, timestamp: now });
              lastLoggedPos.current = { lat: latitude, lng: longitude, time: now };
              updated = true;
            }

            // --- LOGIQUE DETECTION ARRETS ---
            // Seuil augmenté à 400m pour absorber les déplacements sur grands sites et la dérive indoor
            const STOP_DRIFT_THRESHOLD = 400; 
            const STOP_TIME_THRESHOLD = 300000; // 5 minutes

            // Initialisation du détecteur au premier point ou après un mouvement significatif
            if (!stopDetector.current) {
              stopDetector.current = { lat: latitude, lng: longitude, startTime: now };
            } else {
              const distSinceStopStart = calculateDistance(latitude, longitude, stopDetector.current.lat, stopDetector.current.lng);
              
              if (distSinceStopStart < STOP_DRIFT_THRESHOLD) {
                // On est immobile (dans la tolérance étendue)
                const duration = now - stopDetector.current.startTime;
                
                if (duration > STOP_TIME_THRESHOLD) {
                  // > 5 minutes : C'est un arrêt confirmé
                  
                  // On regarde si on a déjà un arrêt actif récent à cet endroit
                  const lastStopIndex = currentSession.stops.length - 1;
                  const lastStop = lastStopIndex >= 0 ? currentSession.stops[lastStopIndex] : null;

                  const isSameStop = lastStop && calculateDistance(stopDetector.current.lat, stopDetector.current.lng, lastStop.lat, lastStop.lng) < STOP_DRIFT_THRESHOLD;

                  if (isSameStop) {
                    // C'est le MÊME arrêt qui se prolonge
                    currentSession.stops[lastStopIndex] = {
                      ...lastStop,
                      departureTime: now // On met à jour le timestamp de fin
                    };
                    // Force React re-render en créant une nouvelle ref de tableau
                    currentSession.stops = [...currentSession.stops];
                    updated = true;
                  } else {
                    // C'est un NOUVEL arrêt
                    currentSession.stops.push({ 
                      id: `stop-${now}`, 
                      lat: stopDetector.current.lat, 
                      lng: stopDetector.current.lng, 
                      arrivalTime: stopDetector.current.startTime,
                      departureTime: now, 
                      name: currentSession.lunchBreakStart ? "Pause (Déjeuner)" : undefined
                    });
                    updated = true;
                  }
                }
              } else {
                stopDetector.current = { lat: latitude, lng: longitude, startTime: now };
              }
            }

            if (updated) {
              saveActiveSession(currentSession);
              // On crée une copie pour forcer le re-render React
              setActiveSession({ ...currentSession });
            }

            const locations = [
              ...(settings.profile.homeLocation ? [{ ...settings.profile.homeLocation, name: 'Domicile', type: 'home' as const }] : []),
              ...settings.clients.map(c => ({ ...c, type: 'client' as const }))
            ];
            const nearest = findNearestLocation(latitude, longitude, locations);
            setCurrentLocationName(nearest ? nearest.name : "En déplacement...");
          } else {
            setCurrentLocationName(currentlyAtHome ? "À la maison (Veille)" : "Hors zone (Veille)");
          }
        },
        (err) => console.error("GPS Error", err),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    }

    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      releaseWakeLock();
    };
  }, [settings.display.autoTrackEnabled, isTracking, settings.profile.homeLocation, settings.clients, isAtHome]);

  const handleManualStart = () => {
    if (activeSession) setIsTracking(true);
    else setShowStartConfirm(true);
  };

  const confirmManualStart = () => {
    startNewSession(trackingDate);
    setShowStartConfirm(false);
  };

  const toggleLunchBreak = () => {
    if (!activeSession || !isTracking) return;
    const now = Date.now();
    const updatedSession = { ...activeSession };
    if (!updatedSession.lunchBreakStart) {
      updatedSession.lunchBreakStart = now;
      if (userCoords) updatedSession.stops.push({ id: `lunch-${now}`, lat: userCoords.lat, lng: userCoords.lng, arrivalTime: now, name: "Pause Déjeuner (Début)" });
    } else {
      const durationMs = now - updatedSession.lunchBreakStart;
      const minutes = Math.round(durationMs / 60000);
      updatedSession.totalLunchMinutes = (updatedSession.totalLunchMinutes || 0) + minutes;
      if (userCoords) {
        const lastLunchStop = updatedSession.stops.find(s => s.id === `lunch-${updatedSession.lunchBreakStart}`);
        if (lastLunchStop) { lastLunchStop.name = `Pause Déjeuner (${minutes} min)`; lastLunchStop.departureTime = now; }
      }
      updatedSession.lunchBreakStart = undefined;
    }
    saveActiveSession(updatedSession);
    setActiveSession(updatedSession);
  };

  const handleSaveEntry = (entry: WorkDay) => {
    addOrUpdateEntry(entry);
    setShowEntryForm(false);
    setProposedData(null);
    clearActiveSession();
    setActiveSession(null);
  };

  const handleStopNaming = (stop: DetectedStop) => {
    // Demander d'abord le type d'arrêt
    const isLunch = window.confirm("S'agit-il de votre pause déjeuner ?\n\nOK = OUI (Icône Couverts)\nAnnuler = NON (Client standard)");

    let stopName = "";
    
    if (isLunch) {
        const detail = prompt("Nom du restaurant ou lieu (optionnel) :");
        stopName = detail ? `Pause Déjeuner: ${detail}` : "Pause Déjeuner";
    } else {
        const clientName = prompt("Nom du Client / Chantier :");
        if (!clientName) return; // Annulation si pas de nom
        stopName = clientName;
        // Ajouter aux favoris seulement si c'est un client
        addClient({ name: clientName, lat: stop.lat, lng: stop.lng });
    }

    if (activeSession) {
      const updatedStops = activeSession.stops.map(s => s.id === stop.id ? { ...s, name: stopName } : s);
      const updatedSession = { ...activeSession, stops: updatedStops };
      saveActiveSession(updatedSession);
      setActiveSession(updatedSession);
    }
  };

  const handleAuthFromHeader = async () => {
    try {
      const handle = await getFolderHandle();
      if (!handle) { await selectFolder(); return; }
      const hasPerm = await verifyPermission(handle, true);
      if (hasPerm) await performBackupToHandle(handle);
    } catch (error) { console.error("Backup auth failed", error); }
  };

  const onTouchStart = (e: React.TouchEvent) => { 
    // Si on touche la carte (Leaflet), on annule le geste de swipe global pour ne pas changer de date
    if ((e.target as HTMLElement).closest('.leaflet-container')) {
      touchStartX.current = null;
      return;
    }
    touchStartX.current = e.touches[0].clientX; 
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartX.current || currentView !== ViewType.DAY || showEntryForm) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchEndX - touchStartX.current;
    if (Math.abs(deltaX) > 50) {
      const current = new Date(selectedDate);
      if (deltaX > 50) current.setDate(current.getDate() - 1);
      else current.setDate(current.getDate() + 1);
      setSelectedDate(current.toISOString().split('T')[0]);
    }
    touchStartX.current = null;
  };

  const currentDayEntry = useMemo(() => entries.find(e => e.date === selectedDate), [entries, selectedDate]);

  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto bg-gray-50 relative pb-20 font-sans shadow-2xl overflow-x-hidden">
      <div className="no-print sticky top-0 z-50">
        <Header onHelp={() => setShowHelpModal(true)} onAuthBackup={handleAuthFromHeader} onExit={() => setShowExitModal(true)} isTracking={isTracking} />
      </div>
      <main className="flex-1 overflow-y-auto">
        {isLoading ? <LoadingView /> : showEntryForm ? (
          <div className="p-4 no-print">
            <TimeEntry onSave={handleSaveEntry} onCancel={() => { setShowEntryForm(false); setProposedData(null); }} initialData={proposedData || { date: selectedDate }} />
          </div>
        ) : (
          <Suspense fallback={<LoadingView />}>
            {currentView === ViewType.DAY ? (
              <div className="p-4 space-y-4 animate-in fade-in duration-500 no-print min-h-[70vh] flex flex-col" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                
                {/* Carte de Tracking - Toujours visible si activé */}
                {settings.display.autoTrackEnabled && (
                  <div className={`p-5 rounded-[40px] border-2 transition-all duration-500 shadow-xl flex flex-col space-y-4 ${isTracking ? 'bg-white border-success shadow-success/10' : 'bg-white border-gray-100 shadow-sm'}`}>
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-4">
                        <div className={`w-14 h-14 rounded-3xl flex items-center justify-center transition-all ${isTracking ? 'bg-success text-white' : 'bg-gray-100 text-gray-400'}`}>
                          {activeSession?.lunchBreakStart ? <span className="text-2xl animate-bounce-short">🥪</span> : <svg className={`w-7 h-7 ${isTracking ? 'animate-pulse' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>}
                        </div>
                        <div>
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center">
                            {isTracking ? "Journal Auto Actif" : "Surveillance Maison"}
                            {isTracking && <span className="ml-2 flex h-2 w-2 rounded-full bg-success animate-ping"></span>}
                          </p>
                          <h4 className="text-base font-black text-gray-800 leading-tight">
                            {currentLocationName || "Recherche GPS..."}
                          </h4>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {isTracking && (
                          <button onClick={() => setShowRadarMap(!showRadarMap)} className={`p-3.5 rounded-2xl transition-all shadow-lg active:scale-90 ${showRadarMap ? 'bg-primary text-white' : 'bg-gray-50 text-gray-400 border border-gray-100'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"></path></svg>
                          </button>
                        )}
                        <button onClick={isTracking ? stopCurrentSession : handleManualStart} className={`px-8 py-3.5 rounded-[22px] text-[11px] font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 ${isTracking ? 'bg-danger text-white' : 'bg-success text-white'}`}>
                          {isTracking ? 'Stop' : 'Start'}
                        </button>
                      </div>
                    </div>
                    
                    {isTracking && (
                      <button onClick={toggleLunchBreak} className={`w-full py-4 rounded-2xl flex items-center justify-center space-x-3 transition-all font-black text-[10px] uppercase tracking-widest border-2 shadow-inner ${activeSession?.lunchBreakStart ? 'bg-amber-100 border-amber-300 text-amber-700 animate-pulse' : 'bg-blue-50 border-blue-100 text-blue-600'}`}>
                        <span className="text-xl">{activeSession?.lunchBreakStart ? '🥪' : '☕'}</span>
                        <span>{activeSession?.lunchBreakStart ? 'Finir pause (Journal)' : 'Pause Déjeuner (Journal)'}</span>
                      </button>
                    )}

                    {/* La carte s'affiche si tracking actif OU si demandé explicitement (toujours vrai par défaut maintenant) */}
                    {showRadarMap && (
                      <div className="animate-in zoom-in-95 duration-300">
                        <LiveRadarMap 
                          userCoords={userCoords} 
                          threshold={200} // Seuil visuel domicile 
                          path={activeSession?.trace || []} 
                          stops={activeSession?.stops || []} 
                          onStopClick={handleStopNaming} 
                          locations={[...(settings.profile.homeLocation ? [{ ...settings.profile.homeLocation, name: 'Domicile', type: 'home' as const }] : []), ...settings.clients.map(c => ({ ...c, type: 'client' as const }))]} 
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
                  <button onClick={() => { const current = new Date(selectedDate); current.setDate(current.getDate() - 1); setSelectedDate(current.toISOString().split('T')[0]); }} className="p-3 hover:bg-gray-50 text-gray-400 rounded-xl transition-all active:scale-90"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg></button>
                  <div className="flex flex-col items-center">
                    <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="sr-only" id="date-picker-hidden" />
                    <label htmlFor="date-picker-hidden" className="text-sm font-black text-gray-800 cursor-pointer">{new Date(selectedDate).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</label>
                  </div>
                  <button onClick={() => { const current = new Date(selectedDate); current.setDate(current.getDate() + 1); setSelectedDate(current.toISOString().split('T')[0]); }} className="p-3 hover:bg-gray-50 text-gray-400 rounded-xl transition-all active:scale-90"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path></svg></button>
                </div>

                <div className="flex-1">
                  {currentDayEntry ? (
                    <DayView 
                      day={currentDayEntry} 
                      onEdit={() => { setProposedData(currentDayEntry); setShowEntryForm(true); }} 
                      onDelete={() => {
                        if (window.confirm("Voulez-vous vraiment supprimer cette saisie ?")) {
                          removeEntry(selectedDate);
                        }
                      }}
                      onUpdate={(updatedDay) => addOrUpdateEntry(updatedDay)}
                    />
                  ) : (
                    <div className="bg-white rounded-[32px] shadow-sm p-10 border border-gray-100 text-center space-y-6 flex-1 flex flex-col justify-center">
                      <div className="mx-auto w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center text-primary"><svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg></div>
                      <div>
                        <h3 className="text-xl font-black text-gray-800">Aucune saisie</h3>
                        <p className="text-xs font-bold text-gray-400 mt-2 leading-relaxed px-4">Saisissez manuellement vos heures pour valider cette journée.</p>
                      </div>
                      <button onClick={() => setShowEntryForm(true)} className="bg-primary text-white px-8 py-5 rounded-3xl font-black shadow-xl w-full active:scale-95 uppercase text-xs tracking-widest">Saisie Manuelle ✍️</button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 no-print">
                {currentView === ViewType.WEEK && <WeekView entries={entries} onDayClick={(d) => { setSelectedDate(d); setCurrentView(ViewType.DAY); }} />}
                {currentView === ViewType.MONTH && <MonthView entries={entries} onDayClick={(d) => { setSelectedDate(d); setCurrentView(ViewType.DAY); }} />}
                {currentView === ViewType.CUSTOM && <CustomPeriodView entries={entries} onDayClick={(d) => { setSelectedDate(d); setCurrentView(ViewType.DAY); }} />}
                {currentView === ViewType.STATS && <Statistics entries={entries} />}
                {currentView === ViewType.SETTINGS && <Settings notificationSettings={notifSettings} setNotificationSettings={setNotifSettings} onClearData={clearData} onOpenExport={() => setShowExportModal(true)} onRestore={refresh} />}
              </div>
            )}
          </Suspense>
        )}
      </main>

      {showStartConfirm && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-[40px] w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95">
             <div className="bg-success p-8 text-white text-center">
                <div className="w-16 h-16 bg-white/20 rounded-[24px] flex items-center justify-center mx-auto mb-4"><span className="text-3xl">🚀</span></div>
                <h3 className="text-xl font-black uppercase tracking-tight">Départ Chantier</h3>
                <p className="text-green-50 text-xs font-bold mt-1 opacity-80">Activation forcée du journal</p>
             </div>
             <div className="p-8 space-y-6">
                <div className="space-y-3">
                   <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">📅 Date du relevé</label>
                   <input type="date" value={trackingDate} onChange={(e) => setTrackingDate(e.target.value)} className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl font-black text-gray-800 focus:border-success focus:outline-none" />
                </div>
                <div className="flex space-x-3">
                   <button onClick={() => setShowStartConfirm(false)} className="flex-1 py-4 bg-gray-100 text-gray-400 rounded-2xl font-black text-[10px] uppercase">Annuler</button>
                   <button onClick={confirmManualStart} className="flex-[2] py-4 bg-success text-white rounded-2xl font-black text-[10px] uppercase shadow-lg tracking-widest">Activer</button>
                </div>
             </div>
          </div>
        </div>
      )}

      {showOnboarding && (
        <OnboardingModal 
          onClose={() => setShowOnboarding(false)} 
          onConfigure={() => { setShowOnboarding(false); setCurrentView(ViewType.SETTINGS); }}
        />
      )}

      {!showEntryForm && <BottomNav currentView={currentView} onViewChange={setCurrentView} isTracking={isTracking} />}
      {showExportModal && <ExportModal entries={entries} onClose={() => setShowExportModal(false)} />}
      {showHelpModal && <HelpModal onClose={() => setShowHelpModal(false)} />}
      {showExitModal && <ExitModal hasChanges={hasUnsavedChanges()} onClose={() => setShowExitModal(false)} />}
    </div>
  );
};

export default App;