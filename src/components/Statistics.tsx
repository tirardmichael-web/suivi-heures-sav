
import React, { useMemo, useState } from 'react';
import { 
  BarChart, Bar, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, Area
} from 'recharts';
import { WorkDay } from '../types';
import { 
  parseDayData, 
  formatMinutesToHHMM, 
  calculatePeriodTotals, 
  getWeekIdentifier, 
  getMonthIdentifier
} from '../utils/calculations';
import { AVAILABLE_AI_MODELS, DEFAULT_AI_MODEL } from '../constants';

interface StatisticsProps {
  entries: WorkDay[];
}

const Statistics: React.FC<StatisticsProps> = ({ entries }) => {
  const [isAstreinteExpanded, setIsAstreinteExpanded] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(() => localStorage.getItem('sav-openrouter-model') || DEFAULT_AI_MODEL);

  const statsData = useMemo(() => {
    if (entries.length === 0) return null;

    const sortedEntries = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const totals = calculatePeriodTotals(entries);

    // Grouping by Month
    const monthsMap = new Map();
    sortedEntries.forEach(e => {
      const mid = getMonthIdentifier(e.date);
      const calc = parseDayData(e);
      if (!monthsMap.has(mid)) monthsMap.set(mid, { name: mid, normal: 0, hs: 0, trajet: 0, astreinte: 0, count: 0, onCallCount: 0 });
      const m = monthsMap.get(mid);
      // On sépare les heures normales des heures supplémentaires pour le graphique empilé
      // mais ici m.normal représente la part 'normale' travaillée (jusqu'à 7h15)
      m.normal += Math.min(calc.normalHours, calc.effectiveWorkTime) / 60;
      m.hs += calc.overtimeHours / 60;
      m.trajet += calc.extraTravelTime / 60;
      m.astreinte += calc.onCallHours / 60;
      m.count++;
      if (e.type === 'onCall') m.onCallCount++;
    });

    // Grouping by Week for workload analysis
    const weeksMap = new Map();
    sortedEntries.forEach(e => {
      const wid = getWeekIdentifier(e.date);
      const calc = parseDayData(e);
      if (!weeksMap.has(wid)) weeksMap.set(wid, { name: wid, total: 0, hasOnCall: false });
      const w = weeksMap.get(wid);
      
      // FIX: On n'ajoute plus calc.normalHours. 
      // calc.totalReal contient déjà: Travail Effectif + Trajet Extra (>45min) + Astreinte
      w.total += calc.totalReal / 60;
      
      if (e.type === 'onCall') w.hasOnCall = true;
    });

    const monthlyStats = Array.from(monthsMap.values());
    const weeklyStats = Array.from(weeksMap.values());

    // Insights logic
    const insights = [];
    const currentMonth = monthlyStats[monthlyStats.length - 1];
    const prevMonth = monthlyStats[monthlyStats.length - 2];

    if (currentMonth) {
      const onCallDiff = prevMonth ? currentMonth.onCallCount - prevMonth.onCallCount : 0;
      insights.push({
        type: 'info',
        text: `Vous avez effectué ${currentMonth.onCallCount} astreintes ce mois-ci${onCallDiff !== 0 ? ` (${onCallDiff > 0 ? '+' : ''}${onCallDiff} vs mois dernier)` : ''}.`,
        icon: '🌙'
      });
      
      if (currentMonth.onCallCount >= 3) {
        insights.push({
          type: 'warning',
          text: `Attention : ${currentMonth.onCallCount} weekends travaillés. Repos récupérateur conseillé.`,
          icon: '⚠️'
        });
      }
    }

    const over48hWeeks = weeklyStats.filter(w => w.total > 48);
    if (over48hWeeks.length > 0) {
      insights.push({
        type: 'danger',
        text: `Charge critique : ${over48hWeeks.length} semaine(s) dépassent les 48h de travail effectif.`,
        icon: '🚨'
      });
    } else {
      insights.push({
        type: 'success',
        text: "Charge hebdomadaire réelle maîtrisée (< 48h).",
        icon: '✅'
      });
    }

    return { totals, monthlyStats, weeklyStats, insights };
  }, [entries]);

  const runAiAnalysis = async () => {
    if (!statsData || isAiLoading) return;
    setIsAiLoading(true);
    try {
      const apiKey = process.env.OPENROUTER_API_KEY || localStorage.getItem('sav-openrouter-key');
      if (!apiKey) {
        setAiAnalysis("Aucune clé API OpenRouter trouvée. Veuillez configurer votre clé API OpenRouter dans la rubrique Paramètres ou dans le fichier .env.");
        setIsAiLoading(false);
        return;
      }

      const prompt = `Analyse ces statistiques de travail réel pour un technicien SAV itinérant :
      - Travail effectif total: ${formatMinutesToHHMM(statsData.totals.effectiveWorkTime)}
      - Heures supp. trajet (>45min): ${formatMinutesToHHMM(statsData.totals.overtimeTravel)}
      - Heures supp. travail: ${formatMinutesToHHMM(statsData.totals.overtimeWork)}
      - Heures d'astreinte: ${formatMinutesToHHMM(statsData.totals.onCallHours)}
      - Charge moyenne hebdo (travail + trajets payés): ${(statsData.weeklyStats.reduce((acc,w)=>acc+w.total,0)/statsData.weeklyStats.length).toFixed(1)}h
      
      Fournis 3 recommandations concrètes sur l'équilibre vie pro/vie perso, la fatigue liée aux trajets et la gestion des astreintes.`;

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "HTTP-Referer": window.location.origin,
          "X-Title": "Suivi Heures SAV"
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            {
              role: "system",
              content: "Tu es un expert en santé au travail et gestion de carrière pour les techniciens itinérants (SAV). Ton ton est professionnel, bienveillant et encourageant. Tu réponds en français. Tes conseils doivent être basés sur les données fournies et les limites légales de temps de travail (48h max/semaine)."
            },
            {
              role: "user",
              content: prompt
            }
          ]
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData?.error?.message || `Erreur OpenRouter (${response.status})`);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      setAiAnalysis(content || "Désolé, je n'ai pas pu générer d'analyse pour le moment.");
    } catch (e: any) {
      console.error("AI Analysis Error:", e);
      setAiAnalysis(`Erreur lors de l'analyse IA via OpenRouter (${e?.message || 'Vérifiez votre clé API ou votre connexion'}).`);
    } finally {
      setIsAiLoading(false);
    }
  };

  if (!statsData) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <div className="w-16 h-16 mb-4 bg-gray-100 rounded-full flex items-center justify-center">
          <svg className="w-8 h-8 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
        </div>
        <p className="font-black text-[10px] uppercase tracking-widest">En attente de données...</p>
      </div>
    );
  }

  const distributionData = [
    { name: 'Travail Eff.', value: statsData.totals.effectiveWorkTime, color: '#10b981' },
    { name: 'Trajet Payé (>45m)', value: statsData.totals.overtimeTravel, color: '#4f46e5' },
    { name: 'Astreinte', value: statsData.totals.onCallHours, color: '#1e3a8a' },
  ].filter(d => d.value > 0);

  const getChargeColor = (hours: number) => {
    if (hours > 48) return 'text-danger';
    if (hours > 40) return 'text-orange-500';
    return 'text-success';
  };

  const avgWeeklyCharge = statsData.weeklyStats.length > 0 
    ? statsData.weeklyStats.reduce((acc, w) => acc + w.total, 0) / statsData.weeklyStats.length 
    : 0;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      {/* KPI Section */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex flex-col items-center relative overflow-hidden">
          <p className="text-[10px] text-gray-400 font-black uppercase mb-1">Charge Moy. Hebdo</p>
          <p className={`text-2xl font-black ${getChargeColor(avgWeeklyCharge)}`}>
            {avgWeeklyCharge.toFixed(1)}h
          </p>
          <span className="text-[7px] font-black text-gray-300 uppercase absolute bottom-2">Volume Réel Rémunéré</span>
        </div>
        <div className="bg-[#1e3a8a] p-5 rounded-3xl shadow-lg shadow-blue-900/10 flex flex-col items-center">
          <p className="text-[10px] text-blue-200 font-black uppercase mb-1 tracking-widest">Total Astreintes</p>
          <div className="flex items-baseline space-x-1">
            <span className="text-2xl font-black text-white">{formatMinutesToHHMM(statsData.totals.onCallHours)}</span>
            <span className="text-[10px] font-bold text-blue-300">({statsData.monthlyStats.reduce((acc,m)=>acc+m.onCallCount,0)}j)</span>
          </div>
        </div>
      </div>

      {/* AI Assistant Section */}
      <div className="bg-gradient-to-br from-primary to-blue-700 p-6 rounded-[32px] text-white shadow-xl shadow-blue-500/20 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md shrink-0">
              <span className="text-xl">✨</span>
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest">IA Assistant SAV</h3>
              <p className="text-[8px] font-black opacity-60 uppercase tracking-tighter">Powered by OpenRouter</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={selectedModel}
              onChange={(e) => {
                const newM = e.target.value;
                setSelectedModel(newM);
                localStorage.setItem('sav-openrouter-model', newM);
              }}
              className="bg-white/20 text-white border border-white/20 text-[10px] font-bold py-1.5 px-2.5 rounded-xl focus:outline-none focus:bg-blue-900 focus:text-white backdrop-blur-md cursor-pointer"
            >
              {AVAILABLE_AI_MODELS.map((m) => (
                <option key={m.id} value={m.id} className="bg-gray-900 text-white">
                  {m.label}
                </option>
              ))}
            </select>

            <button 
              onClick={runAiAnalysis}
              disabled={isAiLoading}
              className={`px-3 py-1.5 bg-white text-primary rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-90 shrink-0 ${isAiLoading ? 'opacity-50' : 'hover:bg-blue-50 shadow-lg'}`}
            >
              {isAiLoading ? 'Analyse...' : 'Analyser 🚀'}
            </button>
          </div>
        </div>

        {aiAnalysis ? (
          <div className="bg-white/10 rounded-2xl p-4 border border-white/10 animate-in fade-in slide-in-from-top-2">
            <p className="text-xs leading-relaxed italic whitespace-pre-wrap">{aiAnalysis}</p>
          </div>
        ) : (
          <p className="text-[11px] font-bold opacity-70 text-center py-2">
            Cliquez sur "Analyser 🚀" pour obtenir une analyse IA avec le modèle <span className="underline font-mono">{AVAILABLE_AI_MODELS.find(m => m.id === selectedModel)?.label || selectedModel}</span>.
          </p>
        )}
      </div>

      {/* Insights Section */}
      <div className="bg-white p-5 rounded-3xl border border-gray-100 space-y-3">
        <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center">
          <span className="mr-2">💡</span> Analyse de Charge
        </h3>
        <div className="space-y-2">
          {statsData.insights.map((insight, idx) => (
            <div key={idx} className={`flex items-start space-x-3 p-3 rounded-2xl text-[11px] font-bold ${
              insight.type === 'danger' ? 'bg-red-50 text-red-700 border border-red-100' :
              insight.type === 'warning' ? 'bg-orange-50 text-orange-700 border border-orange-100' :
              insight.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' :
              'bg-blue-50 text-blue-700 border border-blue-100'
            }`}>
              <span className="text-sm shrink-0">{insight.icon}</span>
              <p className="leading-tight pt-0.5">{insight.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly Evolution - Stacked Bar */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
        <div className="flex justify-between items-start mb-6">
          <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">Volume Mensuel Rémunéré</h3>
          <span className="text-[8px] font-black text-gray-300 uppercase text-right">Exclut les 45min<br/>de trajet forfaitaire</span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statsData.monthlyStats}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
              <XAxis dataKey="name" fontSize={9} tickLine={false} axisLine={false} />
              <YAxis fontSize={9} tickLine={false} axisLine={false} />
              <Tooltip 
                cursor={{fill: '#f9fafb'}}
                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', fontSize: '10px' }} 
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: '900', paddingTop: '20px' }} />
              <Bar dataKey="normal" name="Travail Normal" stackId="a" fill="#10b981" />
              <Bar dataKey="hs" name="H. Sup Travail" stackId="a" fill="#d97706" />
              <Bar dataKey="trajet" name="H. Sup Trajet" stackId="a" fill="#4f46e5" />
              <Bar dataKey="astreinte" name="Astreintes" stackId="a" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed On-Call Analysis Section */}
      <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden">
        <button 
          onClick={() => setIsAstreinteExpanded(!isAstreinteExpanded)}
          className="w-full px-6 py-4 flex justify-between items-center bg-[#1e3a8a]/5 hover:bg-[#1e3a8a]/10 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <span className="text-lg">🌙</span>
            <h3 className="text-xs font-black text-[#1e3a8a] uppercase tracking-widest">Analyse Astreintes</h3>
          </div>
          <svg className={`w-5 h-5 text-[#1e3a8a] transition-transform ${isAstreinteExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
        </button>

        {isAstreinteExpanded && (
          <div className="p-6 space-y-8 animate-in slide-in-from-top-2">
            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Évolution des Astreintes</h4>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={statsData.monthlyStats}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="name" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="left" orientation="left" stroke="#1e3a8a" fontSize={8} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" fontSize={8} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Area yAxisId="left" type="monotone" dataKey="astreinte" name="Heures total" fill="#1e3a8a20" stroke="#1e3a8a" strokeWidth={2} />
                    <Bar yAxisId="right" dataKey="onCallCount" name="Nb jours" fill="#d97706" radius={[2, 2, 0, 0]} barSize={12} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col items-center">
              <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Répartition Temps Payé</h4>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {distributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any) => `${(Number(value) / 60).toFixed(1)}h`} />
                    <Legend iconType="circle" layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: '9px', fontWeight: '900' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Export Section */}
      <div className="flex space-x-3">
        <button 
          onClick={() => window.print()}
          className="flex-1 p-4 bg-gray-100 rounded-2xl flex items-center justify-center space-x-2 text-[10px] font-black text-gray-500 uppercase tracking-widest active:scale-95 transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
          <span>Imprimer Rapport</span>
        </button>
      </div>
    </div>
  );
};

export default Statistics;
