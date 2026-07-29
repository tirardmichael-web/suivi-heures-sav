
import { WorkDay, TracePoint, DetectedStop } from '../types';

const STORAGE_KEY = 'sav-time-tracking';
const SETTINGS_KEY = 'sav-user-settings';
const BACKUP_KEY = 'sav-time-tracking-backup';
const ACTIVE_SESSION_KEY = 'sav-active-session';
const LAST_MODIFIED_KEY = 'sav-last-modified';
const LAST_BACKUP_TIMESTAMP_KEY = 'sav-last-backup-ts';

export interface ActiveSession {
  targetDate: string; // Date verrouillée au début du tracking
  startTime: number;
  trace: TracePoint[];
  stops: DetectedStop[];
  lunchBreakStart?: number; // Timestamp du début de la pause
  totalLunchMinutes: number; // Cumul des minutes de pause
}

export const getActiveSession = (): ActiveSession | null => {
  const data = localStorage.getItem(ACTIVE_SESSION_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
};

export const saveActiveSession = (session: ActiveSession) => {
  localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
};

export const clearActiveSession = () => {
  localStorage.removeItem(ACTIVE_SESSION_KEY);
};

// Gestion de l'état "Non Sauvegardé"
const markAsModified = () => {
  localStorage.setItem(LAST_MODIFIED_KEY, Date.now().toString());
};

export const markAsBackedUp = () => {
  localStorage.setItem(LAST_BACKUP_TIMESTAMP_KEY, Date.now().toString());
};

export const hasUnsavedChanges = (): boolean => {
  const lastMod = parseInt(localStorage.getItem(LAST_MODIFIED_KEY) || '0');
  const lastBackup = parseInt(localStorage.getItem(LAST_BACKUP_TIMESTAMP_KEY) || '0');
  return lastMod > lastBackup;
};

/**
 * Validates a work day entry before saving.
 */
const validateEntry = (entry: WorkDay): boolean => {
  if (!entry.date || !entry.id) return false;
  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const basicTimes = timeRegex.test(entry.departureHome) && timeRegex.test(entry.arrivalHome);
  
  if (entry.type === 'onCall') {
    return basicTimes && typeof entry.pauseDuration === 'number';
  } else {
    return (
      basicTimes &&
      timeRegex.test(entry.arrivalClient || '') &&
      timeRegex.test(entry.departureClient || '') &&
      typeof entry.pauseDuration === 'number'
    );
  }
};

export const getAllEntries = (): WorkDay[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const entries: WorkDay[] = JSON.parse(data);
    return entries.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    console.error('Error reading storage:', error);
    return [];
  }
};

export const saveEntry = (entry: WorkDay): boolean => {
  try {
    if (!validateEntry(entry)) throw new Error('Invalid entry data');
    const entries = getAllEntries();
    const index = entries.findIndex((e) => e.date === entry.date);
    if (index >= 0) {
      entries[index] = entry;
    } else {
      entries.push(entry);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    localStorage.setItem(BACKUP_KEY, JSON.stringify(entries));
    markAsModified();
    return true;
  } catch (error) {
    console.error('Error saving entry:', error);
    return false;
  }
};

export const deleteEntry = (date: string): boolean => {
  try {
    const entries = getAllEntries();
    const filtered = entries.filter((e) => e.date !== date);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    markAsModified();
    return true;
  } catch (error) {
    console.error('Error deleting entry:', error);
    return false;
  }
};

export const clearAllData = (): boolean => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    markAsModified();
    return true;
  } catch (error) {
    return false;
  }
};

export const getFullAppState = () => {
  const entries = getAllEntries();
  const settingsStr = localStorage.getItem(SETTINGS_KEY);
  const settings = settingsStr ? JSON.parse(settingsStr) : null;
  return {
    version: '1.6.0',
    timestamp: new Date().toISOString(),
    entries,
    settings
  };
};

export const restoreFullAppState = (data: any): boolean => {
  try {
    if (!data.entries || !Array.isArray(data.entries)) return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data.entries));
    if (data.settings) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(data.settings));
    }
    markAsModified();
    return true;
  } catch (e) {
    console.error("Restoration failed", e);
    return false;
  }
};
