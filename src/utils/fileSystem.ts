
const DB_NAME = 'sav_backup_db';
const STORE_NAME = 'handles';
const KEY = 'backup_folder';

export const isAndroid = (): boolean => {
  return /Android/i.test(navigator.userAgent);
};

export const isFileSystemApiSupported = (): boolean => {
  // Sur Android, on désactive volontairement l'API FileSystem car elle est trop restrictive
  if (isAndroid()) return false;
  return 'showDirectoryPicker' in window;
};

const getDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveFolderHandle = async (handle: FileSystemDirectoryHandle) => {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  await tx.objectStore(STORE_NAME).put(handle, KEY);
};

export const getFolderHandle = async (): Promise<FileSystemDirectoryHandle | null> => {
  if (!isFileSystemApiSupported()) return null;
  try {
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    return await new Promise((resolve) => {
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve(req.result || null);
    });
  } catch {
    return null;
  }
};

export const verifyPermission = async (handle: FileSystemDirectoryHandle, request: boolean = false): Promise<boolean> => {
  try {
    const options = { mode: 'readwrite' };
    // @ts-expect-error: FileSystem API is not yet in standard TS types
    const state = await handle.queryPermission(options);
    if (state === 'granted') return true;
    
    if (request || state === 'prompt') {
      // @ts-expect-error: FileSystem API is not yet in standard TS types
      const newState = await handle.requestPermission(options);
      return newState === 'granted';
    }
    
    return false;
  } catch {
    return false;
  }
};

export const selectFolder = async (): Promise<FileSystemDirectoryHandle | null> => {
  if (!isFileSystemApiSupported()) return null;
  try {
    // @ts-expect-error: FileSystem API is not yet in standard TS types
    const handle = await window.showDirectoryPicker({
      id: 'sav-backups',
      mode: 'readwrite'
    });
    await saveFolderHandle(handle);
    return handle;
  } catch {
    return null;
  }
};

export const writeFileToFolder = async (handle: FileSystemDirectoryHandle, fileName: string, content: string, requestPermissionMode: boolean = false): Promise<boolean> => {
  try {
    const hasPermission = await verifyPermission(handle, requestPermissionMode);
    if (!hasPermission) return false;

    const fileHandle = await handle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    return true;
  } catch {
    return false;
  }
};
