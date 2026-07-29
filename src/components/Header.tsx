
import React, { useEffect, useState } from 'react';
import { getFolderHandle, verifyPermission } from '../utils/fileSystem';
import { useSettings } from '../hooks/useSettings';
import { hasUnsavedChanges } from '../utils/storage';

interface HeaderProps {
  onHelp?: () => void;
  onAuthBackup?: () => void;
  onExit?: () => void;
  isTracking?: boolean;
}

const Header: React.FC<HeaderProps> = ({ onHelp, onExit, isTracking }) => {
  const { settings } = useSettings();
  const [status, setStatus] = useState<'disabled' | 'locked' | 'ok'>('disabled');
  const [unsaved, setUnsaved] = useState(false);

  useEffect(() => {
    const checkStatus = async () => {
      // Check auto backup status
      if (!settings.backup.autoBackupEnabled) {
        setStatus('disabled');
      } else {
        const handle = await getFolderHandle();
        if (!handle) {
          setStatus('disabled');
        } else {
          const hasPerm = await verifyPermission(handle, false);
          setStatus(hasPerm ? 'ok' : 'locked');
        }
      }
      // Check unsaved changes
      setUnsaved(hasUnsavedChanges());
    };

    checkStatus();
    // Re-vérifier régulièrement ou sur événements
    const interval = setInterval(() => setUnsaved(hasUnsavedChanges()), 2000);
    window.addEventListener('sav-backup-success', checkStatus);
    return () => {
        window.removeEventListener('sav-backup-success', checkStatus);
        clearInterval(interval);
    };
  }, [settings.backup.autoBackupEnabled]);

  return (
    <header className="bg-primary text-white shadow-md relative">
      <div className="max-w-md mx-auto px-4 py-3 flex justify-between items-center h-14">
        <div className="flex items-center space-x-3">
          <div className="flex flex-col">
            <h1 className="text-sm font-black tracking-tight uppercase">Suivi Heures SAV</h1>
            {isTracking && (
              <div className="flex items-center space-x-1 animate-pulse">
                <span className="w-1.5 h-1.5 bg-green-400 rounded-full"></span>
                <span className="text-[8px] font-black text-green-400 uppercase tracking-widest">Tracking Live</span>
              </div>
            )}
          </div>
          {/* Indicateur discret de backup auto */}
          {status !== 'disabled' && (
             <div className={`w-2 h-2 rounded-full ${status === 'ok' ? 'bg-success' : 'bg-orange-400 animate-pulse'}`} title="Backup Auto" />
          )}
        </div>
        <div className="flex items-center space-x-1">
           {/* Bouton Quitter / Sauvegarder */}
           <button 
             onClick={onExit}
             className={`px-3 py-1.5 rounded-xl flex items-center space-x-1.5 transition-all active:scale-95 shadow-sm border ${unsaved ? 'bg-red-500 border-red-400 text-white animate-pulse' : 'bg-white/10 border-white/20 hover:bg-white/20'}`}
           >
             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
             <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">{unsaved ? 'Sauver' : 'Quitter'}</span>
           </button>

          {onHelp && (
            <button onClick={onHelp} aria-label="Aide" className="p-2 hover:bg-white/20 rounded-full transition-colors active:scale-95">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
