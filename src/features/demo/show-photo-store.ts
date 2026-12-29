export type ShowPhotoRecord = {
  id: string;
  showId: string;
  name: string;
  blob: Blob;
};

const DATABASE_NAME = "yew-os-show-photos-v1";
const STORE_NAME = "photos";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Image storage is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("showId", "showId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open image storage."));
  });
}

export async function getShowPhotos(ids: string[]): Promise<ShowPhotoRecord[]> {
  if (ids.length === 0) return [];
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const records: ShowPhotoRecord[] = [];
    let remaining = ids.length;
    for (const id of ids) {
      const request = store.get(id);
      request.onsuccess = () => {
        if (request.result) records.push(request.result as ShowPhotoRecord);
        remaining -= 1;
        if (remaining === 0) resolve(records);
      };
      request.onerror = () => reject(request.error ?? new Error("Could not load show image."));
    }
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not read show images."));
  });
}

export async function saveShowPhotos(showId: string, files: File[]): Promise<ShowPhotoRecord[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const records = files.map((file) => ({ id: crypto.randomUUID(), showId, name: file.name, blob: file }));
    for (const record of records) store.add(record);
    transaction.oncomplete = () => { database.close(); resolve(records); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Could not save show images.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error("Saving show images was cancelled.")); };
  });
}

export async function deleteShowPhotos(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    ids.forEach((id) => store.delete(id));
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Could not delete show images.")); };
  });
}

export async function clearShowPhotos(): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).clear();
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Could not clear show images.")); };
  });
}
