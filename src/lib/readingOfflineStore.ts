export type OfflineReadingBook<T = unknown> = {
  ownerId: string;
  bookId: string;
  title: string;
  slug: string;
  author: string;
  language: string;
  genre: string;
  savedAt: string;
  book: T;
};

const DB_NAME = "studyspace-selected-reading-v1";
const STORE_NAME = "books";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: ["ownerId", "bookId"] });
        store.createIndex("ownerId", "ownerId", { unique: false });
      } else {
        const store = request.transaction?.objectStore(STORE_NAME);
        if (store && !store.indexNames.contains("ownerId")) store.createIndex("ownerId", "ownerId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Offline book storage could not be opened."));
  });
}

export async function listOfflineReadingBooks<T = unknown>(ownerId: string): Promise<OfflineReadingBook<T>[]> {
  if (!ownerId) return [];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).index("ownerId").getAll(ownerId);
    request.onsuccess = () => resolve((request.result as OfflineReadingBook<T>[]).sort((a, b) => a.title.localeCompare(b.title)));
    request.onerror = () => reject(request.error || new Error("Downloaded books could not be listed."));
  });
}

export async function saveOfflineReadingBook<T extends { id: string; title: string; slug: string; author: string; language: string; genre: string }>(ownerId: string, book: T): Promise<void> {
  if (!ownerId || !book?.id) throw new Error("Sign in before saving a book for offline reading.");
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({
      ownerId, bookId: book.id, title: book.title, slug: book.slug,
      author: book.author, language: book.language, genre: book.genre,
      savedAt: new Date().toISOString(), book,
    } satisfies OfflineReadingBook<T>);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("The book could not be saved on this device."));
    tx.onabort = () => reject(tx.error || new Error("Saving the book was cancelled."));
  });
}

export async function removeOfflineReadingBook(ownerId: string, bookId: string): Promise<void> {
  if (!ownerId || !bookId) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete([ownerId, bookId]);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("The downloaded book could not be removed."));
  });
}
