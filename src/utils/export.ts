
import { WorkDay } from '../types';
import { formatMinutesToHHMM, calculatePeriodTotals, parseDayData, getMonthIdentifier } from './calculations';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const downloadFile = (content: string, fileName: string, contentType: string) => {
  const a = document.createElement('a');
  const file = new Blob([content], { type: contentType });
  a.href = URL.createObjectURL(file);
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(a.href);
};

export const exportCSV = (entries: WorkDay[], fileName: string) => {
  const BOM = '\uFEFF';
  const header = [
    'Date',
    'Heure départ domicile',
    'Arrivée premier client',
    'Nom premier client',
    'Pause déjeuner',
    'Départ dernier client',
    'Nom dernier client',
    'Arrivée domicile',
    'HS Travail (min)',
    'HS Trajet >45 (min)',
    'Total HS (min)'
  ].join(';');

  const rows = entries.map(day => {
    const calc = parseDayData(day);
    return [
      day.date,
      day.departureHome,
      day.arrivalClient || '',
      day.firstClient || '', 
      day.pauseDuration,
      day.departureClient || '',
      day.lastClient || '',
      day.arrivalHome,
      calc.overtimeHours,
      calc.extraTravelTime,
      calc.overtimeHours + calc.extraTravelTime
    ].join(';');
  });

  // Group by month for monthly totals
  const monthlyGroups: { [key: string]: WorkDay[] } = {};
  entries.forEach(e => {
    const m = getMonthIdentifier(e.date);
    if (!monthlyGroups[m]) monthlyGroups[m] = [];
    monthlyGroups[m].push(e);
  });

  const summaryRows = Object.entries(monthlyGroups).map(([month, monthEntries]) => {
    const totals = calculatePeriodTotals(monthEntries);
    return [
      `TOTAL ${month}`, '', '', '', '', '', '', '',
      totals.overtimeWork,
      totals.overtimeTravel,
      totals.overtimeWork + totals.overtimeTravel
    ].join(';');
  });

  const totals = calculatePeriodTotals(entries);
  const totalRow = [
    'TOTAL GÉNÉRAL', '', '', '', '', '', '', '',
    totals.overtimeWork,
    totals.overtimeTravel,
    totals.overtimeWork + totals.overtimeTravel
  ].join(';');

  const content = BOM + [header, ...rows, '', ...summaryRows, '', totalRow].join('\n');
  downloadFile(content, fileName, 'text/csv;charset=utf-8;');
};

export const exportJSON = (entries: WorkDay[], fileName: string) => {
  const report = {
    exportDate: new Date().toISOString(),
    entries: entries
  };
  downloadFile(JSON.stringify(report, null, 2), fileName, 'application/json');
};

export const shareBackup = async (data: any, fileName: string): Promise<boolean> => {
  if (!navigator.share) return false;
  
  try {
    const jsonString = JSON.stringify(data, null, 2);
    const file = new File([jsonString], fileName, { type: 'text/plain' });
    
    const shareData = {
      files: [file],
      title: 'Sauvegarde SAV',
      text: 'Export des heures de travail'
    };

    if (navigator.canShare && navigator.canShare(shareData)) {
      await navigator.share(shareData);
      return true;
    }
    return false;
  } catch (e) {
    console.error("Échec du partage natif", e);
    return false;
  }
};

export const exportPDF = (entries: WorkDay[], title: string, profile: { firstName: string, lastName: string, title: string }) => {
  const doc = new jsPDF();

  const getWeekNumber = (d: Date) => {
    const date = new Date(d.getTime());
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + 3 - (date.getDay() + 6) % 7);
    const week1 = new Date(date.getFullYear(), 0, 4);
    return 1 + Math.round(((date.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  };

  const getPDFColor = (diff: number): [number, number, number] => {
    if (diff > 0.001) return [16, 185, 129]; // Vert (Succès)
    if (diff < -0.001) return [239, 68, 68]; // Rouge (Danger)
    return [0, 0, 0]; // Noir (Exactement 0)
  };

  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 40, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('RELEVÉ D\'HEURES SAV', 15, 20);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${profile.firstName} ${profile.lastName.toUpperCase()} - ${profile.title}`, 15, 28);
  doc.text(title, 15, 34);

  const weeks: { [key: number]: WorkDay[] } = {};
  entries.forEach(e => {
    const w = getWeekNumber(new Date(e.date));
    if (!weeks[w]) weeks[w] = [];
    weeks[w].push(e);
  });

  let currentY = 50;
  Object.keys(weeks).sort().forEach((wKey) => {
    const weekEntries = weeks[parseInt(wKey)];
    doc.setFontSize(11);
    doc.setTextColor(31, 41, 55);
    doc.setFont('helvetica', 'bold');
    doc.text(`Semaine ${wKey}`, 15, currentY);

    const body: any[][] = weekEntries.map(day => {
      const calc = parseDayData(day);
      return [
        new Date(day.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }),
        day.departureHome,
        day.arrivalClient || '',
        day.firstClient || '',
        day.pauseDuration,
        day.departureClient || '',
        day.lastClient || '',
        day.arrivalHome,
        { content: formatMinutesToHHMM(calc.overtimeHours), styles: { textColor: [217, 119, 6], fontStyle: 'bold' } },
        { content: formatMinutesToHHMM(calc.extraTravelTime), styles: { textColor: [79, 70, 229], fontStyle: 'bold' } }
      ];
    });

    const weekTotals = calculatePeriodTotals(weekEntries);
    body.push([
      { content: 'TOTAL SEMAINE', styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } },
      '', '', '', '', '', '', '',
      { content: formatMinutesToHHMM(weekTotals.overtimeWork), styles: { fontStyle: 'bold', fillColor: [255, 251, 235], textColor: [217, 119, 6] } },
      { content: formatMinutesToHHMM(weekTotals.overtimeTravel), styles: { fontStyle: 'bold', fillColor: [238, 242, 255], textColor: [79, 70, 229] } }
    ]);

    (doc as any).autoTable({
      startY: currentY + 5,
      head: [['Date', 'Dép.', 'Arr.', 'Client 1', 'P.', 'Dép.', 'Client N', 'Arr.', 'HS', 'Traj.']],
      body: body,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235], fontSize: 6 },
      styles: { fontSize: 6, cellPadding: 1, valign: 'middle' },
      columnStyles: { 
        3: { cellWidth: 20 }, 
        6: { cellWidth: 20 },
        8: { cellWidth: 12 },
        9: { cellWidth: 12 }
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;
    if (currentY > 260) { doc.addPage(); currentY = 20; }
  });

  const totals = calculatePeriodTotals(entries);
  const totalDiff = totals.totalReal - totals.totalContract;

  // Monthly summary if multiple months
  const monthlyGroups: { [key: string]: WorkDay[] } = {};
  entries.forEach(e => {
    const m = getMonthIdentifier(e.date);
    if (!monthlyGroups[m]) monthlyGroups[m] = [];
    monthlyGroups[m].push(e);
  });

  const monthlySummaryRows = Object.entries(monthlyGroups).map(([month, monthEntries]) => {
    const mTotals = calculatePeriodTotals(monthEntries);
    return [
      `Total ${month}`, 
      { content: formatMinutesToHHMM(mTotals.overtimeWork), styles: { textColor: [217, 119, 6], fontStyle: 'bold' } }, 
      { content: formatMinutesToHHMM(mTotals.overtimeTravel), styles: { textColor: [79, 70, 229], fontStyle: 'bold' } }
    ];
  });

  (doc as any).autoTable({
    startY: currentY,
    head: [['Période / Mois', 'HS Travail', 'HS Trajet (>45m)']],
    body: monthlySummaryRows,
    theme: 'striped',
    headStyles: { fillColor: [107, 114, 128], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    margin: { left: 15 },
    tableWidth: 100
  });

  currentY = (doc as any).lastAutoTable.finalY + 10;

  (doc as any).autoTable({
    startY: currentY,
    body: [
      ['Total Contractuel', formatMinutesToHHMM(totals.totalContract)],
      [{ content: 'Total HS Travail', styles: { textColor: [217, 119, 6] } }, { content: formatMinutesToHHMM(totals.overtimeWork), styles: { textColor: [217, 119, 6], fontStyle: 'bold' } }],
      [{ content: 'Total HS Trajet (>45min)', styles: { textColor: [79, 70, 229] } }, { content: formatMinutesToHHMM(totals.overtimeTravel), styles: { textColor: [79, 70, 229], fontStyle: 'bold' } }],
      ['Total Réel (Travail + Trajet + Astr.)', formatMinutesToHHMM(totals.totalReal)],
      [
        { content: 'RELIQUAT / ÉCART TOTAL', styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } }, 
        { 
          content: (totalDiff > 0.001 ? '+' : '') + formatMinutesToHHMM(totalDiff), 
          styles: { fontStyle: 'bold', fillColor: [243, 244, 246], textColor: getPDFColor(totalDiff) } 
        }
      ]
    ],
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 1: { halign: 'right' } },
    tableWidth: 120,
    margin: { left: 15 }
  });

  doc.save(`SAV_REPORT_${profile.lastName.toUpperCase()}_${new Date().getTime()}.pdf`);
};

export const copyToClipboard = async (text: string): Promise<boolean> => {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};
