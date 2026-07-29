
import { useState, useEffect } from 'react';

export interface NotificationSettings {
  enabled: boolean;
  time: string; // "HH:MM"
  days: number[]; // [1,2,3,4,5]
}

const STORAGE_KEY = 'sav-notification-settings';

export const useNotifications = () => {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  
  const [settings, setSettings] = useState<NotificationSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : { enabled: false, time: '18:00', days: [1, 2, 3, 4, 5] };
  });

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  };

  const showReminder = () => {
    if (permission === 'granted') {
      new Notification('Suivi Heures SAV', {
        body: "N'oubliez pas de saisir vos heures d'aujourd'hui !",
        icon: 'https://picsum.photos/192/192',
        badge: 'https://picsum.photos/96/96'
      });
    }
  };

  const scheduleCheck = () => {
    // In a real PWA, this would use Periodic Sync or a server-side push.
    // For this client-side demo, we check if a reminder is needed while the app is open.
    const check = () => {
      const now = new Date();
      const currentDay = now.getDay();
      const currentTime = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');

      if (settings.enabled && settings.days.includes(currentDay) && currentTime === settings.time) {
        // Check if today is already logged in localStorage
        const entries = JSON.parse(localStorage.getItem('sav-time-tracking') || '[]');
        const todayStr = now.toISOString().split('T')[0];
        const hasToday = entries.some((e: any) => e.date === todayStr);

        if (!hasToday) {
          showReminder();
        }
      }
    };

    const interval = setInterval(check, 60000); // Check every minute
    return () => clearInterval(interval);
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    if (settings.enabled && permission === 'granted') {
      scheduleCheck();
    }
  }, [settings, permission]);

  const testNotification = () => {
    showReminder();
  };

  return {
    permission,
    settings,
    setSettings,
    requestPermission,
    testNotification
  };
};
