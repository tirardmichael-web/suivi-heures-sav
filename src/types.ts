
export enum ViewType {
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
  CUSTOM = 'CUSTOM',
  STATS = 'STATS',
  SETTINGS = 'SETTINGS'
}

export type WorkDayType = 'normal' | 'onCall';

export interface LocationPoint {
  lat: number;
  lng: number;
  name: string;
  address?: string;
}

export interface DayDefault {
  departureHome: string;
  arrivalClient: string;
  departureClient: string;
  arrivalHome: string;
  pauseDuration: number;
}

export interface TracePoint {
  lat: number;
  lng: number;
  timestamp: number;
}

export interface DetectedStop {
  id: string;
  lat: number;
  lng: number;
  name?: string;
  arrivalTime: number;
  departureTime?: number;
}

export interface WorkDay {
  id: string;
  date: string;
  type: WorkDayType;
  departureHome: string;
  arrivalClient?: string;
  firstClient?: string; // Nouveau : Premier client
  pauseDuration: number;
  pauses?: number[];
  departureClient?: string;
  lastClient?: string; // Nouveau : Dernier client
  arrivalHome: string;
  notes?: string;
  locationLog?: { time: string; lat: number; lng: number; type: 'departure' | 'arrival'; locationName: string }[];
  liveTrace?: TracePoint[];
  detectedStops?: DetectedStop[];
}

export interface DayCalculations {
  type: WorkDayType;
  travelOut: number;
  travelBack: number;
  extraTravelTime: number;
  extraTravelOut: number;
  extraTravelBack: number;
  effectiveWorkTime: number;
  normalHours: number;
  overtimeHours: number;
  onCallHours: number;
  totalReal: number;
  diffContract: number;
}

export interface UserSettings {
  profile: {
    firstName: string;
    lastName: string;
    title: string;
    acceptOnCall: boolean;
    availability: 'sat' | 'sun' | 'both';
    avgCommuteTime: number;
    homeLocation?: { lat: number; lng: number };
  };
  clients: LocationPoint[];
  defaults: {
    monday: DayDefault;
    tuesday: DayDefault;
    wednesday: DayDefault;
    thursday: DayDefault;
    friday: DayDefault;
    saturday: DayDefault;
    sunday: DayDefault;
    onCall: {
      defaultPause: number;
      alertThreshold: number;
    }
  };
  backup: {
    autoBackupEnabled: boolean;
    hasFolderSelected: boolean;
    lastBackupDate?: string;
  };
  onCall: {
    notificationEnabled: boolean;
    notificationDelay: 'next_10h' | 'next_18h' | 'monday';
    showWeekendsInWeek: boolean;
    showBadge: boolean;
    separateInExport: boolean;
  };
  display: {
    theme: 'light' | 'dark' | 'auto';
    timeFormat: '24h' | '12h';
    initialView: ViewType;
    autoTrackEnabled: boolean;
  };
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}
