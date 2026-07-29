
export const createGoogleCalendarUrl = (time: string) => {
  // Calculer la prochaine occurrence (demain ou aujourd'hui)
  const [hours, minutes] = time.split(':').map(Number);
  const now = new Date();
  const startDate = new Date();
  startDate.setHours(hours, minutes, 0, 0);

  // Si l'heure est passée, on met à demain
  if (startDate < now) {
    startDate.setDate(startDate.getDate() + 1);
  }

  // Format YYYYMMDDTHHMMSS
  const formatTime = (date: Date) => date.toISOString().replace(/-|:|\\.\\d\\d\\d/g, "");
  
  const startStr = formatTime(startDate);
  // Durée 15 min
  const endDate = new Date(startDate.getTime() + 15 * 60000);
  const endStr = formatTime(endDate);

  const title = encodeURIComponent("🚀 Lancer App SAV");
  const details = encodeURIComponent("Pensez à activer le tracking GPS pour votre journée de travail.\\n\\nOuvrir l'application : " + window.location.origin);
  const recurrence = "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR";

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startStr}/${endStr}&details=${details}&recur=${recurrence}&sf=true&output=xml`;
};

export const downloadIcsFile = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const now = new Date();
  const startDate = new Date();
  startDate.setHours(hours, minutes, 0, 0);

  if (startDate < now) {
    startDate.setDate(startDate.getDate() + 1);
  }

  const formatTime = (date: Date) => date.toISOString().replace(/-|:|\\.\\d\\d\\d/g, "").split("T")[0] + "T" + date.toTimeString().split(" ")[0].replace(/:/g, "");

  const startStr = formatTime(startDate);
  const endDate = new Date(startDate.getTime() + 15 * 60000);
  const endStr = formatTime(endDate);

  const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//SuiviSAV//NONSGML v1.0//FR
BEGIN:VEVENT
UID:${Date.now()}@suivisav.app
DTSTAMP:${formatTime(now)}
DTSTART;TZID=Europe/Paris:${startStr}
DTEND;TZID=Europe/Paris:${endStr}
RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR
SUMMARY:🚀 Lancer App SAV
DESCRIPTION:Pensez à activer le tracking GPS pour votre journée de travail.
URL:${window.location.origin}
BEGIN:VALARM
TRIGGER:-PT5M
DESCRIPTION:Rappel Démarrage SAV
ACTION:DISPLAY
END:VALARM
END:VEVENT
END:VCALENDAR`;

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'rappel_sav.ics');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
