
import React from 'react';

interface OnboardingModalProps {
  onConfigure: () => void;
  onClose: () => void;
}

const OnboardingModal: React.FC<OnboardingModalProps> = ({ onConfigure, onClose }) => {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-primary/90 backdrop-blur-md animate-in fade-in duration-500">
      <div className="bg-white rounded-[40px] w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-10 duration-500">
        <div className="bg-white p-8 pb-0 text-center">
          <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-6 relative">
            <span className="text-5xl animate-bounce-short">🏠</span>
            <div className="absolute -bottom-2 -right-2 bg-success text-white p-2 rounded-full border-4 border-white">
               <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
            </div>
          </div>
          <h2 className="text-2xl font-black text-gray-900 mb-2 leading-tight">Nouveau :<br/>Suivi Automatique</h2>
        </div>

        <div className="p-8 pt-4 space-y-6">
          <div className="text-center space-y-4">
             <p className="text-sm text-gray-500 font-medium leading-relaxed">
               L'application peut désormais détecter <strong>automatiquement</strong> quand vous quittez votre domicile et quand vous rentrez.
             </p>
             
             <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 text-left">
                <p className="text-[10px] font-black text-blue-800 uppercase tracking-widest mb-2">Comment ça marche ?</p>
                <ul className="space-y-2">
                   <li className="flex items-start text-xs text-blue-700">
                      <span className="mr-2">🚀</span> 
                      <span>Départ {'>'} 200m = <strong>Start Chrono</strong></span>
                   </li>
                   <li className="flex items-start text-xs text-blue-700">
                      <span className="mr-2">🏁</span> 
                      <span>Retour Domicile = <strong>Stop & Rapport</strong></span>
                   </li>
                </ul>
             </div>

             <p className="text-xs font-bold text-gray-400 italic">
               Pour activer cette magie, nous devons connaître la position GPS de votre domicile.
             </p>
          </div>

          <button 
            onClick={onConfigure}
            className="w-full py-5 bg-primary text-white rounded-[24px] font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/30 active:scale-95 transition-transform flex items-center justify-center space-x-2"
          >
            <span>📍 Configurer Domicile</span>
          </button>

          <button onClick={onClose} className="w-full py-2 text-gray-300 hover:text-gray-500 font-black text-[10px] uppercase transition-colors">
              Plus tard
          </button>
        </div>
      </div>
    </div>
  );
};

export default OnboardingModal;
