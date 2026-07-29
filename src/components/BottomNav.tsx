
import React from 'react';
import { ViewType } from '../types';

interface BottomNavProps {
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
  isTracking?: boolean;
}

const BottomNav: React.FC<BottomNavProps> = ({ currentView, onViewChange, isTracking }) => {
  const navItems = [
    { type: ViewType.DAY, label: 'Jour', icon: 'M12 4v16m8-8H4', aria: 'Vue journalière' },
    { type: ViewType.WEEK, label: 'Semaine', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z', aria: 'Vue hebdomadaire' },
    { type: ViewType.MONTH, label: 'Mois', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z', aria: 'Vue mensuelle' },
    { type: ViewType.CUSTOM, label: 'Période', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z M12 11l4 4m0 0l-4 4m4-4H8', aria: 'Période personnalisée' },
    { type: ViewType.STATS, label: 'Stats', icon: 'M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z', aria: 'Statistiques' },
    { type: ViewType.SETTINGS, label: 'Param.', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z', aria: 'Paramètres' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 pb-safe-area shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-50">
      <div className="max-w-md mx-auto flex justify-around items-center h-16">
        {navItems.map((item) => (
          <button
            key={item.type}
            onClick={() => onViewChange(item.type)}
            aria-label={item.aria}
            aria-current={currentView === item.type ? 'page' : undefined}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-all focus:outline-none focus:bg-gray-50 active:scale-95 relative ${
              currentView === item.type ? 'text-primary' : 'text-gray-400'
            }`}
          >
            {item.type === ViewType.DAY && isTracking && (
              <span className="absolute top-2 right-1/4 w-2 h-2 bg-green-500 rounded-full border border-white animate-pulse z-10"></span>
            )}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={currentView === item.type ? 2.5 : 2} d={item.icon} />
            </svg>
            <span className={`text-[9px] font-black uppercase tracking-tighter ${currentView === item.type ? 'scale-105' : ''}`}>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
};

export default BottomNav;
