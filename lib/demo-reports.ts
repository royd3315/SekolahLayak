export type DemoReport = {
  id: string;
  school_id: string;
  facility: string;
  description: string;
  created_at: string;
  photo: File;
};

function accessReports<T>(mode: IDBTransactionMode, access: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const opening = indexedDB.open("sekolahlayak-demo", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("reports", { keyPath: "id" });
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const transaction = database.transaction("reports", mode);
      const request = access(transaction.objectStore("reports"));
      transaction.oncomplete = () => {
        database.close();
        resolve(request.result);
      };
      transaction.onabort = () => {
        database.close();
        reject(transaction.error);
      };
    };
  });
}

export const listDemoReports = () => accessReports<DemoReport[]>("readonly", (store) => store.getAll());
export const saveDemoReport = (report: DemoReport) => accessReports("readwrite", (store) => store.add(report));
