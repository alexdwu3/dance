// Files are stored only in this browser. Never include audio in exported charts.
let database: Promise<IDBDatabase> | undefined;
function openStore() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("dance-editor-audio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("clips");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("Audio storage is busy"));
  }));
}
export async function clip(key: string, file?: File | null) {
  const db = await openStore();
  return new Promise<File | undefined>((resolve, reject) => {
    const tx = db.transaction(
      "clips",
      file === undefined ? "readonly" : "readwrite",
    );
    const store = tx.objectStore("clips");
    const req =
      file === undefined
        ? store.get(key)
        : file === null
          ? store.delete(key)
          : store.put(file, key);
    tx.oncomplete = () => resolve(file === undefined ? req.result : undefined);
    tx.onabort = () => reject(tx.error);
  });
}
export function projectAudio(path: string) {
  if (!path) return;
  const root = new URL("../", location.href);
  const url = new URL(path, root);
  if (url.origin === root.origin && url.pathname.startsWith(root.pathname))
    return url;
}
