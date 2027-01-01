// Keep existing inline drafts readable. A 10 MB image becomes over 13 MB
// when embedded in JSON, which is larger than most localStorage quotas.
const KEY = "forgex-local-draft-v1";
export function draftKeyForModel(modelId?: string) {
  return modelId === "hoodie" ? KEY + ":hoodie" : KEY;
}

const DATABASE_MARKER = "indexeddb";
const STORE = "drafts";

let connection: Promise<IDBDatabase> | undefined;

function openDatabase() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(KEY, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onblocked = () => {
        open.onsuccess = () => open.result.close();
        reject(new Error("Draft storage blocked by another tab"));
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        db.onclose = () => { connection = undefined; };
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
    });
    connection.catch(() => { connection = undefined; });
  }
  return connection;
}

export async function loadLocalDraft(key = KEY): Promise<string | null> {
  const raw = localStorage.getItem(key);
  if (raw !== DATABASE_MARKER) return raw;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key);
    request.onsuccess = () => {
      if (typeof request.result === "string") resolve(request.result);
      else reject(new Error("Missing draft"));
    };
    request.onerror = () => reject(request.error);
  });
}

/** Store an explicitly saved draft, falling back to IndexedDB for large images. */
export function storeLocalDraft(raw: string, key = KEY): Promise<void> | void {
  // Once a large write starts, queue subsequent edits (including an undo to
  // a small design) on the same connection so the latest save wins.
  if (!connection && localStorage.getItem(key) !== DATABASE_MARKER) {
    try {
      localStorage.setItem(key, raw);
      return;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "QuotaExceededError")) throw error;
    }
  }

  return openDatabase().then(db => new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.onabort = () => reject(transaction.error);
    transaction.oncomplete = () => {
      try {
        // Switch the pointer only after the complete replacement is durable.
        localStorage.setItem(key, DATABASE_MARKER);
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    transaction.objectStore(STORE).put(raw, key);
  }));
}
