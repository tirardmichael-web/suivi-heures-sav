
import React, { useState, useRef, useEffect } from 'react';
import { UserSettings, DayDefault, LocationPoint } from '../types';
import { useSettings } from '../hooks/useSettings';
import { NotificationSettings } from '../hooks/useNotifications';
import { formatMinutesToHHMM, timeToMinutes } from '../utils/calculations';
import { getFullAppState, restoreFullAppState } from '../utils/storage';
import { getFolderHandle, selectFolder, verifyPermission, isAndroid, isFileSystemApiSupported } from '../utils/fileSystem';
import { performBackupToHandle, fallbackDownload } from '../hooks/useAutoBackup';
import { getCurrentPosition } from '../utils/geolocation';
import { createGoogleCalendarUrl, downloadIcsFile } from '../utils/calendar';
import { AVAILABLE_AI_MODELS, DEFAULT_AI_MODEL } from '../constants';

interface SettingsProps {
  notificationSettings: NotificationSettings;
  setNotificationSettings: React.Dispatch<React.SetStateAction<NotificationSettings>>;
  onClearData: () => void;
  onOpenExport: () => void;
  onRestore: () => void;
}

const DAYS_MAP = [
  { key: 'monday', label: 'Lundi', icon: '📅' },
  { key: 'tuesday', label: 'Mardi', icon: '📅' },
  { key: 'wednesday', label: 'Mercredi', icon: '📅' },
  { key: 'thursday', label: 'Jeudi', icon: '📅' },
  { key: 'friday', label: 'Vendredi', icon: '🚀' },
  { key: 'saturday', label: 'Samedi', icon: '🌙' },
  { key: 'sunday', label: 'Dimanche', icon: '🌙' },
] as const;

const Section = ({ title, children, icon, accent }: { title: string, children?: React.ReactNode, icon?: React.ReactNode, accent?: string }) => (
  <div className={`bg-white rounded-3xl border shadow-sm overflow-hidden mb-4 ${accent || 'border-gray-100'}`}>
    <div className={`px-5 py-4 flex items-center justify-between border-b ${accent ? 'bg-opacity-5' : 'bg-gray-50/50'}`}>
      <div className="flex items-center space-x-2">
        <span className={accent ? '' : 'text-primary'}>{icon}</span>
        <h3 className={`text-xs font-black uppercase tracking-widest ${accent ? '' : 'text-gray-400'}`}>{title}</h3>
      </div>
    </div>
    <div className="p-5 space-y-4">
      {children}
    </div>
  </div>
);

const Settings: React.FC<SettingsProps> = ({ 
  onClearData,
  onOpenExport,
  onRestore
}) => {
  const { settings, updateProfile, setAllDefaults, updateBackup, updateDisplay, addClient, removeClient } = useSettings();
  const [showSaveToast, setShowSaveToast] = useState<string | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [reminderTime, setReminderTime] = useState("07:00");
  const [openRouterKey, setOpenRouterKey] = useState<string>(() => localStorage.getItem('sav-openrouter-key') || '');
  const [openRouterModel, setOpenRouterModel] = useState<string>(() => localStorage.getItem('sav-openrouter-model') || DEFAULT_AI_MODEL);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [localDefaults, setLocalDefaults] = useState<UserSettings['defaults']>(settings.defaults);

  useEffect(() => {
    const checkFolder = async () => {
      if (!isFileSystemApiSupported()) return;
      const handle = await getFolderHandle();
      if (handle) {
        setFolderName(handle.name);
      }
    };
    checkFolder();
  }, [settings.backup.autoBackupEnabled]);

  const triggerToast = (msg: string = "Réglages mis à jour ✨") => {
    setShowSaveToast(msg);
    setTimeout(() => setShowSaveToast(null), 2000);
  };

  const handleSelectFolder = async () => {
    try {
      const handle = await selectFolder();
      if (handle) {
        setFolderName(handle.name);
        updateBackup({ hasFolderSelected: true, autoBackupEnabled: true });
        triggerToast(`Dossier "${handle.name}" configuré !`);
      }
    } catch (e) { console.error(e); }
  };

  const handleBackupAction = async () => {
    const handle = await getFolderHandle();
    if (handle && !isAndroid()) {
      const hasPerm = await verifyPermission(handle, true);
      if (hasPerm) {
        const success = await performBackupToHandle(handle);
        if (success) {
          triggerToast("Sauvegardé dans le dossier ! ✅");
          return;
        }
      }
    }

    // Par défaut sur Android : téléchargement
    fallbackDownload();
    triggerToast("Sauvegarde effectuée ! 📥");
  };

  const saveHomeLocation = async () => {
    setIsLocating(true);
    try {
      const pos = await getCurrentPosition();
      updateProfile({ homeLocation: { lat: pos.coords.latitude, lng: pos.coords.longitude } });
      triggerToast("Domicile enregistré ! 🏠");
    } catch (e) { alert("Erreur GPS."); }
    finally { setIsLocating(false); }
  };

  const handleAddClient = async () => {
    const name = prompt("Nom du client ou chantier ?");
    if (!name) return;
    setIsLocating(true);
    try {
      const pos = await getCurrentPosition();
      addClient({ name, lat: pos.coords.latitude, lng: pos.coords.longitude });
      triggerToast(`${name} ajouté ! 🏢`);
    } catch (e) { alert("Erreur GPS."); }
    finally { setIsLocating(false); }
  };

  const saveAllDefaults = () => {
    setAllDefaults(localDefaults);
    triggerToast("Horaires types enregistrés ! ⚡");
    setExpandedDay(null);
  };

  const handleGoogleCalendar = () => {
    const url = createGoogleCalendarUrl(reminderTime);
    window.open(url, '_blank');
  };

  const handleIcsDownload = () => {
    downloadIcsFile(reminderTime);
    triggerToast("Fichier Calendrier téléchargé ! 📅");
  };

  return (
    <div className="space-y-4 pb-24 animate-in fade-in duration-500 relative">
      <input type="file" ref={fileInputRef} onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            try {
              if (restoreFullAppState(JSON.parse(ev.target?.result as string))) {
                triggerToast("Restauration réussie !");
                onRestore();
              }
            } catch { alert("Fichier invalide"); }
          };
          reader.readAsText(file);
        }
      }} accept=".json" className="hidden" />

      {/* Profil */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 mb-4">
        <div className="flex items-center space-x-4 mb-4">
          <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center text-primary text-xl font-black shrink-0">
            {settings.profile.firstName?.[0] || 'T'}
          </div>
          <div className="flex-1">
            <input type="text" placeholder="Prénom" value={settings.profile.firstName} onChange={(e) => updateProfile({ firstName: e.target.value })} className="text-xl font-black text-gray-800 bg-transparent border-none p-0 focus:ring-0 w-full" />
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Profil Utilisateur</p>
          </div>
        </div>
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100">
           <div className="flex flex-col">
             <span className="text-[10px] font-black text-gray-400 uppercase">Ma Position Domicile</span>
             <span className="text-[11px] font-bold text-gray-700">
               {settings.profile.homeLocation ? "Enregistrée ✅" : "Non configurée ❌"}
             </span>
           </div>
           <button onClick={saveHomeLocation} disabled={isLocating} className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-[10px] font-black uppercase text-primary active:scale-95">
             {isLocating ? '...' : 'Fixer ici'}
           </button>
        </div>
      </div>

      {/* Trajets Automatiques */}
      <Section title="Monitoring GPS" icon={<span className="text-success">🛰️</span>}>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-black text-gray-700">Mode Auto (Domicile)</span>
              <span className="text-[9px] text-gray-400 font-bold uppercase">Start/Stop selon position</span>
            </div>
            <button onClick={() => updateDisplay({ autoTrackEnabled: !settings.display.autoTrackEnabled })} className={`w-12 h-6 rounded-full transition-colors relative ${settings.display.autoTrackEnabled ? 'bg-success' : 'bg-gray-200'}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.display.autoTrackEnabled ? 'left-7' : 'left-1'}`}></div>
            </button>
          </div>

          <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-2xl">
             <p className="text-[10px] text-blue-700 leading-tight">
               Si activé, l'app lance l'enregistrement dès que vous quittez la zone de votre domicile et l'arrête à votre retour. 
               <br/><br/>
               <span className="font-black uppercase text-[9px]">⚠️ Requis :</span> Votre <strong>position domicile</strong> doit être fixée ci-dessus.
             </p>
          </div>

          <div className="pt-4 border-t border-gray-50 space-y-3">
             <div className="flex justify-between items-center">
               <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Mes Clients / Chantiers</span>
               <button onClick={handleAddClient} className="text-[10px] font-black text-primary uppercase">+ Ajouter</button>
             </div>
             <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
               {settings.clients.length === 0 ? (
                 <p className="text-[10px] text-gray-300 italic text-center py-2">Aucun client enregistré</p>
               ) : (
                 settings.clients.map(client => (
                   <div key={client.name} className="flex justify-between items-center p-2 bg-gray-50 rounded-xl border border-gray-100">
                     <span className="text-xs font-bold text-gray-600">🏢 {client.name}</span>
                     <button onClick={() => removeClient(client.name)} className="text-red-400 p-1">✕</button>
                   </div>
                 ))
               )}
             </div>
          </div>
        </div>
      </Section>

      {/* Nouveau : Assistant de Démarrage (Calendrier) */}
      <Section title="Rappel de Lancement" icon={<span className="text-orange-500">⏰</span>} accent="border-orange-100">
         <div className="space-y-4">
           <p className="text-[10px] text-gray-500 leading-relaxed">
             Pour des raisons de sécurité, le téléphone ne permet pas à l'application de se lancer "toute seule". 
             La solution recommandée est d'ajouter un <strong>rappel récurrent</strong> dans votre calendrier.
           </p>

           <div className="flex items-center space-x-3 bg-orange-50 p-3 rounded-2xl border border-orange-100">
              <input 
                type="time" 
                value={reminderTime} 
                onChange={(e) => setReminderTime(e.target.value)} 
                className="bg-white px-3 py-2 rounded-xl text-lg font-black text-orange-600 border border-orange-200 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
              <div className="flex flex-col">
                <span className="text-[9px] font-black uppercase text-orange-400">Heure du rappel</span>
                <span className="text-[10px] font-bold text-orange-700">Du Lundi au Vendredi</span>
              </div>
           </div>

           <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={handleGoogleCalendar}
                className="flex flex-col items-center justify-center p-3 bg-white border border-gray-200 rounded-2xl active:scale-95 transition-all shadow-sm"
              >
                 <span className="text-xl mb-1">📅</span>
                 <span className="text-[9px] font-black text-gray-600 uppercase">Google Agenda</span>
              </button>
              <button 
                onClick={handleIcsDownload}
                className="flex flex-col items-center justify-center p-3 bg-white border border-gray-200 rounded-2xl active:scale-95 transition-all shadow-sm"
              >
                 <span className="text-xl mb-1">🍏/✉️</span>
                 <span className="text-[9px] font-black text-gray-600 uppercase">Apple / Outlook</span>
              </button>
           </div>
         </div>
      </Section>

      {/* OpenRouter API */}
      <Section title="Intelligence Artificielle (OpenRouter)" icon={<span className="text-emerald-500">🌐</span>} accent="border-emerald-100">
        <div className="space-y-4">
          <p className="text-[10px] text-gray-500 leading-relaxed">
            L'analyse statistique IA utilise l'API <strong>OpenRouter</strong>. Vous pouvez choisir le modèle IA souhaité et enregistrer votre clé API.
          </p>

          <div className="flex flex-col space-y-2">
            <label className="text-[10px] font-black uppercase text-gray-400">Modèle IA OpenRouter</label>
            <select
              value={openRouterModel}
              onChange={(e) => {
                const newModel = e.target.value;
                setOpenRouterModel(newModel);
                localStorage.setItem('sav-openrouter-model', newModel);
                triggerToast("Modèle IA mis à jour ! 🤖");
              }}
              className="p-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:border-emerald-500"
            >
              {AVAILABLE_AI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="text-[9px] text-gray-400 italic font-mono">ID: {openRouterModel}</p>
          </div>

          <div className="flex flex-col space-y-2">
            <label className="text-[10px] font-black uppercase text-gray-400">Clé API OpenRouter</label>
            <input 
              type="password" 
              placeholder="sk-or-v1-..." 
              value={openRouterKey}
              onChange={(e) => setOpenRouterKey(e.target.value)}
              className="p-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-mono font-bold text-gray-800 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button 
            onClick={() => {
              localStorage.setItem('sav-openrouter-key', openRouterKey.trim());
              localStorage.setItem('sav-openrouter-model', openRouterModel);
              triggerToast("Paramètres OpenRouter enregistrés ! 🌐");
            }}
            className="w-full py-3 bg-emerald-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-md active:scale-95 transition-all"
          >
            Enregistrer la configuration OpenRouter
          </button>
        </div>
      </Section>

      {/* Horaires Types */}
      <Section title="Horaires Types" icon={<span className="text-blue-500">⚡</span>}>
        <div className="space-y-2">
          {DAYS_MAP.map((day) => {
            const isExpanded = expandedDay === day.key;
            const dayData = (localDefaults as any)[day.key];
            return (
              <div key={day.key} className={`border rounded-2xl overflow-hidden ${isExpanded ? 'border-primary' : 'border-gray-100'}`}>
                <button onClick={() => setExpandedDay(isExpanded ? null : day.key)} className="w-full px-4 py-3 flex justify-between items-center bg-gray-50/50">
                  <div className="flex items-center space-x-3">
                    <span className="text-sm">{day.icon}</span>
                    <span className="text-[10px] font-black uppercase text-gray-700">{day.label}</span>
                  </div>
                  <span className="text-[9px] font-bold text-gray-400">{dayData.departureHome} - {dayData.arrivalHome}</span>
                </button>
                {isExpanded && (
                  <div className="p-4 bg-white border-t border-gray-100 grid grid-cols-2 gap-3">
                      <input type="time" value={dayData.departureHome} onChange={(e) => setLocalDefaults(p => ({...p, [day.key]: {...(p as any)[day.key], departureHome: e.target.value}}))} className="p-3 bg-gray-50 border rounded-xl text-xs font-black" />
                      <input type="time" value={dayData.arrivalHome} onChange={(e) => setLocalDefaults(p => ({...p, [day.key]: {...(p as any)[day.key], arrivalHome: e.target.value}}))} className="p-3 bg-gray-50 border rounded-xl text-xs font-black" />
                  </div>
                )}
              </div>
            );
          })}
          <button onClick={saveAllDefaults} className="w-full py-4 bg-primary text-white rounded-2xl font-black text-[10px] uppercase mt-2">Enregistrer 💾</button>
        </div>
      </Section>

      {/* Sauvegarde */}
      <Section title="Sauvegarde" icon={<span className="text-purple-500">💾</span>}>
        {isAndroid() ? (
          <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl space-y-2">
             <p className="text-[10px] font-black text-gray-500 uppercase flex items-center">
               <span className="mr-1.5">📂</span> Emplacement
             </p>
             <p className="text-[10px] text-gray-500 leading-tight">
               Le fichier sera enregistré directement dans votre dossier <strong>Téléchargements</strong>.
             </p>
          </div>
        ) : (
          <div className="flex items-center justify-between mb-4">
            <div className="flex flex-col">
              <span className="text-xs font-black text-gray-700">Backup Auto (17h+)</span>
              <span className="text-[9px] text-gray-400 font-bold uppercase">JSON dans dossier PC</span>
            </div>
            <button onClick={() => updateBackup({ autoBackupEnabled: !settings.backup.autoBackupEnabled })} className={`w-12 h-6 rounded-full transition-colors relative ${settings.backup.autoBackupEnabled ? 'bg-success' : 'bg-gray-200'}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.backup.autoBackupEnabled ? 'left-7' : 'left-1'}`}></div>
            </button>
          </div>
        )}

        <div className="space-y-3">
            {!isAndroid() && settings.backup.autoBackupEnabled && (
              <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100 flex justify-between items-center">
                   <div className="flex flex-col overflow-hidden mr-2">
                     <span className="text-[10px] font-black text-gray-400 uppercase">Dossier</span>
                     <span className="text-[11px] font-bold text-gray-700 truncate">{folderName || "Non choisi"}</span>
                   </div>
                   <button onClick={handleSelectFolder} className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-[10px] font-black uppercase text-primary shrink-0 active:scale-95">
                     {folderName ? 'Changer' : 'Choisir'}
                   </button>
              </div>
            )}
            
            <button 
              onClick={handleBackupAction}
              className="w-full py-5 bg-primary text-white rounded-[24px] font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/30 active:scale-95 transition-all flex items-center justify-center space-x-3"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
              <span>Sauvegarder Maintenant</span>
            </button>
        </div>
      </Section>

      <div className="space-y-2">
        <button onClick={onOpenExport} className="w-full py-4 bg-white border border-gray-100 rounded-2xl font-black text-[10px] uppercase text-gray-600">Export Rapport</button>
        <button onClick={() => fileInputRef.current?.click()} className="w-full py-4 bg-white border border-gray-100 rounded-2xl font-black text-[10px] uppercase text-blue-500">Importer Sauvegarde</button>
        <button onClick={() => { if(confirm("Réinitialiser toutes les données ?")) onClearData(); }} className="w-full py-4 bg-red-50 text-red-500 border border-red-100 rounded-2xl font-black text-[10px] uppercase">Réinitialiser l'App</button>
      </div>

      {showSaveToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-6 py-3 rounded-full text-xs font-black shadow-2xl z-[100] animate-in fade-in slide-in-from-bottom-4">
          {showSaveToast}
        </div>
      )}
    </div>
  );
};

export default Settings;
