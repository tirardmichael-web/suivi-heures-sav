
import React from 'react';

interface HelpModalProps {
  onClose: () => void;
}

const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
        <div className="bg-primary p-6 text-white shrink-0">
          <h2 className="text-xl font-bold">Guide Utilisateur</h2>
          <p className="text-blue-100 text-sm mt-1">Maîtrisez votre assistant SAV intelligent</p>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
          {/* Section Tracking & Géo */}
          <section>
            <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest mb-3 flex items-center">
              <span className="mr-2">🛰️</span> Intelligence Géo
            </h3>
            <div className="space-y-3">
              <div className="p-3 bg-success/5 rounded-xl border border-success/10">
                <p className="text-xs font-bold text-success mb-1">Radar Live (0 Token)</p>
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  Le mode <strong>Start</strong> active le suivi GPS local. L'app détecte si vous êtes chez un client ou à la maison. 
                  <span className="block mt-1 italic text-gray-400">Note: Les calculs sont faits sur votre téléphone, pas sur le cloud. Gratuit et privé.</span>
                </p>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                <p className="text-xs font-bold text-blue-800 mb-1">Position Domicile</p>
                <p className="text-[11px] text-blue-700 leading-relaxed">
                  Configurez votre domicile dans les <strong>Paramètres</strong>. C'est le point de référence pour calculer le dépassement des 45 min de trajet.
                </p>
              </div>
              <div className="p-3 bg-orange-50 rounded-xl border border-orange-100">
                <p className="text-xs font-bold text-orange-800 mb-1">Assistant de Localisation</p>
                <p className="text-[11px] text-orange-700 leading-relaxed">
                  Une fois vos clients enregistrés, l'app vous suggérera automatiquement le nom du chantier lors de la saisie si vous étiez à proximité.
                </p>
              </div>
            </div>
          </section>

          {/* Section Règles Métier */}
          <section>
            <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest mb-3 flex items-center">
              <span className="mr-2">📐</span> Règles Métier
            </h3>
            <div className="space-y-3">
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-xs font-bold text-gray-700 mb-1">Trajets (Forfait 45min)</p>
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  Conformément au contrat : les 45 premières minutes de trajet aller (et 45 min retour) sont à votre charge. L'app calcule automatiquement le "Trajet Extra" au-delà de ce seuil.
                </p>
              </div>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                <p className="text-xs font-bold text-gray-700 mb-1">Heures Supp. (HS)</p>
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  Calculées par jour : au-delà de 7h15 (Lun-Jeu) ou 6h00 (Ven). Le total hebdomadaire consolide ces heures pour votre rapport de paie.
                </p>
              </div>
            </div>
          </section>

          {/* Section Astuces */}
          <section>
            <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest mb-3 flex items-center">
              <span className="mr-2">💡</span> Fonctions Utiles
            </h3>
            <ul className="space-y-3 text-[11px] text-gray-600 list-none px-1">
              <li className="flex items-start">
                <span className="mr-2">👉</span>
                <span><strong>Navigation :</strong> Balayez (swipe) l'écran vers la gauche ou la droite pour changer de jour ou de semaine.</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">👉</span>
                <span><strong>Reliquat :</strong> Dans le résumé, saisissez les heures déjà payées sur votre fiche de paie pour voir ce qu'il vous reste à percevoir (heures au coffre).</span>
              </li>
              <li className="flex items-start">
                <span className="mr-2">👉</span>
                <span><strong>Sauvegarde :</strong> Activez le backup auto pour que l'app génère un fichier JSON chaque dimanche soir dans votre dossier choisi.</span>
              </li>
            </ul>
          </section>

          <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 text-center space-y-1">
            <p className="text-[10px] text-blue-400 font-black uppercase tracking-widest">Développeur</p>
            <p className="text-sm font-black text-primary">Stramm Fusion</p>
            <p className="text-xs font-bold text-gray-700">📞 06 51 23 73 49</p>
            <p className="text-[10px] font-black text-gray-400 uppercase">Contact : Mickaël</p>
          </div>

          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center">
            <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Version Application</p>
            <p className="text-xs font-bold text-gray-700">1.6.0 (Tracking & Swipe Update)</p>
          </div>
        </div>

        <div className="p-6 pt-0 shrink-0">
          <button 
            onClick={onClose}
            className="w-full py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all active:scale-95"
          >
            C'est compris !
          </button>
        </div>
      </div>
    </div>
  );
};

export default HelpModal;
