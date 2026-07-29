
import React, { useState } from 'react';
import { exportJSON } from '../utils/export';
import { getAllEntries, markAsBackedUp } from '../utils/storage';

interface ExitModalProps {
  onClose: () => void;
  hasChanges: boolean;
}

const ExitModal: React.FC<ExitModalProps> = ({ onClose, hasChanges }) => {
  const [isSaved, setIsSaved] = useState(false);

  const handleBackup = () => {
    const entries = getAllEntries();
    const fileName = `SAUVEGARDE_SAV_${new Date().toISOString().split('T')[0]}.json`;
    
    // Téléchargement direct
    exportJSON(entries, fileName);
    markAsBackedUp();
    setIsSaved(true);
  };

  if (isSaved) {
    return (
      <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-primary/95 backdrop-blur-md animate-in fade-in duration-300">
        <div className="bg-white rounded-[32px] w-full max-sm p-8 text-center shadow-2xl animate-in zoom-in-95">
          <div className="w-20 h-20 bg-success/20 rounded-full flex items-center justify-center mx-auto mb-6 text-success animate-bounce-short">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
          </div>
          <h2 className="text-2xl font-black text-gray-800 mb-2">C'est fait !</h2>
          <p className="text-sm font-bold text-gray-400 mb-6 leading-relaxed">
            Le fichier est disponible dans votre dossier <strong>Téléchargements</strong>.
          </p>
          <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 mb-6 text-center">
             <p className="text-[10px] font-black text-blue-800 uppercase tracking-wide mb-1">Session Enregistrée</p>
             <p className="text-[11px] text-blue-600 leading-tight">
               Vous pouvez maintenant fermer l'application.
             </p>
          </div>
          <button onClick={onClose} className="w-full py-4 bg-gray-100 text-gray-400 rounded-2xl font-black text-[10px] uppercase tracking-widest">
            Fermer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className={`bg-white rounded-[40px] w-full max-w-sm overflow-hidden shadow-2xl border-2 animate-in slide-in-from-bottom-10 ${hasChanges ? 'border-red-500' : 'border-gray-100'}`}>
        <div className={`${hasChanges ? 'bg-red-500' : 'bg-primary'} p-8 text-white text-center`}>
            <div className="w-14 h-14 bg-white/20 rounded-[22px] flex items-center justify-center mx-auto mb-3">
                <span className="text-2xl">💾</span>
            </div>
            <h2 className="text-xl font-black uppercase tracking-tight">{hasChanges ? 'Fin de journée ?' : 'Sauvegarde'}</h2>
            <p className={`${hasChanges ? 'text-red-100' : 'text-blue-100'} text-[10px] font-bold mt-1 uppercase tracking-widest opacity-80`}>{hasChanges ? 'Sauvegardez vos heures' : 'Exporter vos données'}</p>
        </div>

        <div className="p-8 space-y-6">
          <p className="text-center text-[11px] font-bold text-gray-500 leading-relaxed">
             {hasChanges 
               ? "Vous avez des modifications non sauvegardées. Le fichier sera enregistré dans votre dossier Téléchargements."
               : "Le fichier de sauvegarde sera enregistré dans votre dossier Téléchargements."
             }
          </p>

          <button 
            onClick={handleBackup}
            className="w-full py-5 bg-primary text-white rounded-[24px] font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/30 active:scale-95 transition-transform flex items-center justify-center space-x-3"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
            <span>Sauvegarder Maintenant</span>
          </button>

          <button onClick={onClose} className="w-full py-2 text-gray-300 hover:text-gray-500 font-black text-[10px] uppercase transition-colors">
              Rester sur l'App
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExitModal;
