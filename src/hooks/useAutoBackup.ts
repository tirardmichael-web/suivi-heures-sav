
import { useEffect } from 'react';
import { getFullAppState, markAsBackedUp } from '../utils/storage';
import { getFolderHandle, writeFileToFolder, isFileSystemApiSupported, verifyPermission } from '../utils/fileSystem';

const LAST_BACKUP_DATE_KEY = 'sav-last-auto-backup-date';

export const useAutoBackup = () => {
  const processAutoBackup = async (dateId: string) => {
    if (!isFileSystemApiSupported()) {
      return;
    }

    const handle = await getFolderHandle();

    if (!handle) {
      return;
    }

    // Mode silencieux (false) pour le backup auto
    const hasPermission = await verifyPermission(handle, false);
    if (!hasPermission) {
      return;
    }

    const data = getFullAppState();
    const now = new Date();
    const formattedTimestamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
    const fileName = `SAUVEGARDE_JOURNALIERE_${formattedTimestamp}.json`;
    const jsonContent = JSON.stringify(data, null, 2);

    const success = await writeFileToFolder(handle, fileName, jsonContent, false);
    if (success) {
      localStorage.setItem(LAST_BACKUP_DATE_KEY, dateId);
      markAsBackedUp(); 
      window.dispatchEvent(new CustomEvent('sav-backup-success', { detail: { folder: handle.name, file: fileName } }));
    }
  };

  useEffect(() => {
    const checkAndBackup = async () => {
      const now = new Date();
      // Format YYYY-MM-DD pour vérifier si on a déjà sauvegardé aujourd'hui
      const todayStr = now.toISOString().split('T')[0];
      const lastBackupDate = localStorage.getItem(LAST_BACKUP_DATE_KEY);

      // Logique journalière :
      // On sauvegarde si la date de dernière sauvegarde n'est pas aujourd'hui
      // ET qu'il est plus de 17h00 (fin de journée typique)
      const isEndOfDay = now.getHours() >= 17;
      
      if (lastBackupDate !== todayStr && isEndOfDay) {
        await processAutoBackup(todayStr);
      }
    };

    checkAndBackup();
    // Vérification toutes les 30 minutes
    const interval = setInterval(checkAndBackup, 1800000); 
    return () => clearInterval(interval);
  }, []);
};

export const performBackupToHandle = async (handle: FileSystemDirectoryHandle): Promise<boolean> => {
    const data = getFullAppState();
    const now = new Date();
    const formattedTimestamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
    const fileName = `SAUVEGARDE_MANUELLE_${formattedTimestamp}.json`;
    const jsonContent = JSON.stringify(data, null, 2);

    // Mode interactif (true) pour le backup manuel : demandera la permission si nécessaire
    const success = await writeFileToFolder(handle, fileName, jsonContent, true);
    if (success) {
      const todayStr = now.toISOString().split('T')[0];
      localStorage.setItem(LAST_BACKUP_DATE_KEY, todayStr);
      
      markAsBackedUp();
      window.dispatchEvent(new CustomEvent('sav-backup-success', { detail: { folder: handle.name, file: fileName } }));
      return true;
    }
    return false;
};

export const fallbackDownload = () => {
  const data = getFullAppState();
  const now = new Date();
  const formattedTimestamp = `${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}_${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}h${String(now.getMinutes()).padStart(2, '0')}`;
  const fileName = `SAUVEGARDE_MANUELLE_${formattedTimestamp}.json`;
  
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  
  const todayStr = now.toISOString().split('T')[0];
  localStorage.setItem(LAST_BACKUP_DATE_KEY, todayStr);
  markAsBackedUp();
  URL.revokeObjectURL(url);
};
