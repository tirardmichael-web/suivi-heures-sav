
import React, { useState } from 'react';
import { WorkDay } from '../types';
import { exportCSV, exportJSON, exportPDF, copyToClipboard } from '../utils/export';
import { useSettings } from '../hooks/useSettings';
import { parseDayData, formatMinutesToHHMM, calculatePeriodTotals } from '../utils/calculations';

interface ExportModalProps {
  entries: WorkDay[];
  onClose: () => void;
}

type FilterType = 'all' | 'normal' | 'onCall';

const ExportModal: React.FC<ExportModalProps> = ({ entries, onClose }) => {
  const { settings } = useSettings();
  const [format, setFormat] = useState<'CSV' | 'PDF' | 'JSON'>('PDF');
  const [filter, setFilter] = useState<FilterType>('all');
  const [showTablePreview, setShowTablePreview] = useState(false);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  const filteredEntries = entries
    .filter(e => e.date >= startDate && e.date <= endDate)
    .filter(e => filter === 'all' || e.type === filter)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totals = calculatePeriodTotals(filteredEntries);

  const handleExport = () => {
    if (filteredEntries.length === 0) return alert("Aucune donnée.");
    const title = `Rapport du ${startDate} au ${endDate}`;
    if (format === 'CSV') exportCSV(filteredEntries, `sav_export.csv`);
    else if (format === 'JSON') exportJSON(filteredEntries, `sav_backup.json`);
    else exportPDF(filteredEntries, title, settings.profile);
  };

  const handlePrint = () => {
    window.print();
  };

  const getStatusColorClass = (diff: number) => {
    if (diff > 0.001) return 'text-success';
    if (diff < -0.001) return 'text-danger';
    return 'text-black';
  };

  const getStatusHexColor = (diff: number) => {
    if (diff > 0.001) return '#10b981';
    if (diff < -0.001) return '#ef4444';
    return '#000000';
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300 no-print">
      <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="bg-primary p-6 text-white relative">
          <h2 className="text-xl font-bold">Exporter les données</h2>
          <button onClick={onClose} className="absolute top-6 right-6 p-2 hover:bg-white/20 rounded-full transition-colors">✕</button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-black text-gray-400 mb-1 uppercase">Début</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full p-2 bg-gray-50 border rounded-xl text-xs font-bold" />
            </div>
            <div>
              <label className="block text-[10px] font-black text-gray-400 mb-1 uppercase">Fin</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full p-2 bg-gray-50 border rounded-xl text-xs font-bold" />
            </div>
          </div>

          <div className="flex bg-gray-100 p-1 rounded-xl">
            {(['all', 'normal', 'onCall'] as FilterType[]).map(f => (
              <button key={f} onClick={() => setFilter(f)} className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${filter === f ? 'bg-white text-primary shadow-sm' : 'text-gray-400'}`}>
                {f === 'all' ? 'Tous' : f === 'normal' ? 'Normaux' : 'Astreintes'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['PDF', 'CSV', 'JSON'] as const).map(f => (
              <button key={f} onClick={() => setFormat(f)} className={`py-3 rounded-xl text-xs font-black transition-all ${format === f ? 'bg-primary text-white' : 'bg-gray-50 text-gray-500'}`}>{f}</button>
            ))}
          </div>

          <button onClick={() => setShowTablePreview(!showTablePreview)} className="w-full py-2 border border-dashed border-gray-200 rounded-xl text-[10px] font-black text-gray-400 uppercase tracking-widest hover:bg-gray-50">
            {showTablePreview ? 'Cacher le tableau' : 'Vérifier les données (Tableau)'}
          </button>

          {showTablePreview && (
            <div className="border rounded-2xl overflow-hidden text-[9px] animate-in slide-in-from-top-2">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-gray-400">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Réel</th>
                    <th className="p-2">Écart</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredEntries.map(e => {
                    const c = parseDayData(e);
                    return (
                      <tr key={e.id}>
                        <td className="p-2 font-bold">{e.date.split('-').slice(1).reverse().join('/')}</td>
                        <td className="p-2 font-black">{formatMinutesToHHMM(c.totalReal)}</td>
                        <td className={`p-2 font-black ${getStatusColorClass(c.diffContract)}`}>
                          {c.diffContract > 0.001 ? '+' : ''}{formatMinutesToHHMM(c.diffContract)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex space-x-3 pt-2">
            <button onClick={handleExport} className="flex-1 py-4 bg-primary text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 active:scale-95 transition-all">Télécharger</button>
          </div>
          
          <button onClick={handlePrint} className="w-full py-2 text-gray-400 text-[10px] font-black uppercase tracking-widest hover:text-primary transition-colors">
            Aperçu avant impression 🖨️
          </button>
        </div>
      </div>

      <div className="print-content hidden print:block">
        <h1 style={{fontSize: '24px', fontWeight: 'bold', marginBottom: '10px'}}>Rapport d'activité SAV</h1>
        <p style={{fontSize: '14px', marginBottom: '20px'}}>Période du {startDate} au {endDate} - {settings.profile.firstName} {settings.profile.lastName}</p>
        
        <table style={{width: '100%', borderCollapse: 'collapse', marginBottom: '30px'}}>
          <thead>
            <tr style={{backgroundColor: '#f3f4f6', textAlign: 'left'}}>
              <th style={{padding: '10px', border: '1px solid #e5e7eb'}}>Date</th>
              <th style={{padding: '10px', border: '1px solid #e5e7eb'}}>Type</th>
              <th style={{padding: '10px', border: '1px solid #e5e7eb'}}>Horaires</th>
              <th style={{padding: '10px', border: '1px solid #e5e7eb'}}>Contrat</th>
              <th style={{padding: '10px', border: '1px solid #e5e7eb'}}>Réel</th>
              <th style={{padding: '10px', border: '1px solid #e5e7eb'}}>Écart</th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.map(e => {
              const c = parseDayData(e);
              const diff = c.diffContract;
              return (
                <tr key={e.id}>
                  <td style={{padding: '8px', border: '1px solid #e5e7eb'}}>{e.date}</td>
                  <td style={{padding: '8px', border: '1px solid #e5e7eb'}}>{e.type}</td>
                  <td style={{padding: '8px', border: '1px solid #e5e7eb'}}>{e.departureHome}-{e.arrivalHome}</td>
                  <td style={{padding: '8px', border: '1px solid #e5e7eb'}}>{formatMinutesToHHMM(c.normalHours)}</td>
                  <td style={{padding: '8px', border: '1px solid #e5e7eb', fontWeight: 'bold'}}>{formatMinutesToHHMM(c.totalReal)}</td>
                  <td style={{
                    padding: '8px', 
                    border: '1px solid #e5e7eb', 
                    fontWeight: 'bold', 
                    color: getStatusHexColor(diff)
                  }}>
                    {diff > 0.001 ? '+' : ''}{formatMinutesToHHMM(diff)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{backgroundColor: '#f9fafb', fontWeight: 'bold'}}>
              <td colSpan={3} style={{padding: '10px', border: '1px solid #e5e7eb'}}>TOTAL PÉRIODE</td>
              <td style={{padding: '10px', border: '1px solid #e5e7eb'}}>{formatMinutesToHHMM(totals.totalContract)}</td>
              <td style={{padding: '10px', border: '1px solid #e5e7eb'}}>{formatMinutesToHHMM(totals.totalReal)}</td>
              <td style={{
                padding: '10px', 
                border: '1px solid #e5e7eb',
                color: getStatusHexColor(totals.totalReal - totals.totalContract)
              }}>
                {(totals.totalReal - totals.totalContract > 0.001 ? '+' : '') + formatMinutesToHHMM(totals.totalReal - totals.totalContract)}
              </td>
            </tr>
          </tfoot>
        </table>
        
        <div style={{marginTop: '50px', display: 'flex', justifyContent: 'space-between'}}>
           <div style={{border: '1px solid #e5e7eb', padding: '20px', width: '45%', borderRadius: '10px'}}>
             <p style={{fontSize: '10px', color: '#9ca3af', marginBottom: '40px'}}>SIGNATURE TECHNICIEN</p>
           </div>
           <div style={{border: '1px solid #e5e7eb', padding: '20px', width: '45%', borderRadius: '10px'}}>
             <p style={{fontSize: '10px', color: '#9ca3af', marginBottom: '40px'}}>SIGNATURE RESPONSABLE</p>
           </div>
        </div>
      </div>
    </div>
  );
};

export default ExportModal;
