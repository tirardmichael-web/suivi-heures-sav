
import { useState, useEffect } from 'react';
import { UserSettings, ViewType, DayDefault } from '../types';

const SETTINGS_KEY = 'sav-user-settings';

const DEFAULT_DAY: DayDefault = {
  departureHome: '07:15',
  arrivalClient: '08:00',
  departureClient: '17:15',
  arrivalHome: '18:00',
  pauseDuration: 120
};

const DEFAULT_SETTINGS: UserSettings = {
  profile: {
    firstName: '',
    lastName: '',
    title: 'Technicien SAV',
    acceptOnCall: true,
    availability: 'both',
    avgCommuteTime: 30
  },
  clients: [],
  defaults: {
    monday: { ...DEFAULT_DAY },
    tuesday: { ...DEFAULT_DAY },
    wednesday: { ...DEFAULT_DAY },
    thursday: { ...DEFAULT_DAY },
    friday: { ...DEFAULT_DAY, departureClient: '16:00', arrivalHome: '16:45' },
    saturday: { ...DEFAULT_DAY, pauseDuration: 0 },
    sunday: { ...DEFAULT_DAY, pauseDuration: 0 },
    onCall: {
      defaultPause: 0,
      alertThreshold: 10
    }
  },
  backup: {
    autoBackupEnabled: false,
    hasFolderSelected: false
  },
  onCall: {
    notificationEnabled: false,
    notificationDelay: 'next_10h',
    showWeekendsInWeek: true,
    showBadge: true,
    separateInExport: false
  },
  display: {
    theme: 'auto',
    timeFormat: '24h',
    initialView: ViewType.DAY,
    autoTrackEnabled: false
  }
};

export const useSettings = () => {
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (!saved) return DEFAULT_SETTINGS;
    
    try {
      const parsed = JSON.parse(saved);
      return { 
        ...DEFAULT_SETTINGS, 
        ...parsed,
        backup: { ...DEFAULT_SETTINGS.backup, ...(parsed.backup || {}) },
        defaults: { ...DEFAULT_SETTINGS.defaults, ...(parsed.defaults || {}) },
        clients: parsed.clients || []
      };
    } catch (e) {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  const updateProfile = (profile: Partial<UserSettings['profile']>) => {
    setSettings(s => ({ ...s, profile: { ...s.profile, ...profile } }));
  };

  const updateBackup = (backup: Partial<UserSettings['backup']>) => {
    setSettings(s => ({ ...s, backup: { ...s.backup, ...backup } }));
  };

  const updateDisplay = (display: Partial<UserSettings['display']>) => {
    setSettings(s => ({ ...s, display: { ...s.display, ...display } }));
  };

  const addClient = (client: any) => {
    setSettings(s => ({ ...s, clients: [...s.clients, client] }));
  };

  const removeClient = (name: string) => {
    setSettings(s => ({ ...s, clients: s.clients.filter(c => c.name !== name) }));
  };

  const setAllDefaults = (newDefaults: UserSettings['defaults']) => {
    setSettings(s => ({ ...s, defaults: newDefaults }));
  };

  return {
    settings,
    updateProfile,
    updateBackup,
    updateDisplay,
    addClient,
    removeClient,
    setAllDefaults
  };
};
