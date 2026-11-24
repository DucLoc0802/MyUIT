import type { StoreName } from './types';
import { beginLocalWrite } from '../lib/update-safety.ts';

export const LOCAL_STORES: StoreName[] = [
  'profile',
  'preferences',
  'academic_plans',
  'registration_plans',
  'timetable_imports',
  'events',
  'goals',
  'study_tasks',
  'study_notes',
];
const listeners = new Set<
  (event: { store: StoreName; key?: string }) => void
>();
let channel: BroadcastChannel | undefined;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  channel = new BroadcastChannel('myuit_local_sync');
  channel.onmessage = (event) => {
    if (LOCAL_STORES.includes(event.data?.store))
      listeners.forEach((listener) => listener(event.data));
  };
}
export function subscribeLocalData(
  listener: (event: { store: StoreName; key?: string }) => void,
) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function changed(store: StoreName) {
  const event = { store };
  listeners.forEach((listener) => listener(event));
  channel?.postMessage(event);
  if (typeof window !== 'undefined')
    window.dispatchEvent(
      new CustomEvent('myuit:local-change', { detail: event }),
    );
}
let opening: Promise<IDBDatabase> | null = null;
function openDB() {
  if (typeof indexedDB === 'undefined')
    return Promise.reject(
      new Error(
        'Trình duyệt không hỗ trợ IndexedDB. Dữ liệu chưa được lưu; hãy bật bộ nhớ trình duyệt.',
      ),
    );
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open('myuit_local_v1', 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of LOCAL_STORES) {
        if (db.objectStoreNames.contains(name)) continue;
        const store = db.createObjectStore(name, { keyPath: 'id' });
        if (name === 'registration_plans') {
          store.createIndex('term', 'term');
          store.createIndex('status', 'status');
        }
        if (name === 'events') {
          store.createIndex('date', 'date');
          store.createIndex('type', 'type');
          store.createIndex('registrationPlanId', 'registrationPlanId');
        }
        if (name === 'goals') store.createIndex('status', 'status');
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      if (!LOCAL_STORES.every((name) => db.objectStoreNames.contains(name))) {
        db.close();
        opening = null;
        reject(
          new Error(
            'Cấu trúc dữ liệu cục bộ chưa được hỗ trợ. Dữ liệu được giữ nguyên; hãy liên hệ hỗ trợ trước khi nâng cấp.',
          ),
        );
        return;
      }
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      if (!blocked) opening = null;
      reject(request.error ?? new Error('Không mở được dữ liệu cục bộ.'));
    };
    request.onblocked = () => {
      blocked = true;
      opening = null;
      reject(
        new Error(
          'Bộ nhớ đang được mở ở tab khác. Đóng tab cũ và thử lại; dữ liệu vẫn được giữ.',
        ),
      );
    };
  });
  return opening;
}
function requested<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export interface LocalTransaction {
  get<T>(store: StoreName, id: string): Promise<T | null>;
  all<T>(store: StoreName): Promise<T[]>;
  put<T extends { id: string }>(store: StoreName, value: T): Promise<void>;
  delete(store: StoreName, id: string): Promise<void>;
  clear(store: StoreName): Promise<void>;
}
export class LocalDatabase {
  // Callbacks may await IndexedDB requests only, never network/timers. Resolve
  // after oncomplete; a successful request alone does not prove durable commit.
  static async transaction<T>(
    stores: StoreName[],
    mode: IDBTransactionMode,
    work: (tx: LocalTransaction) => Promise<T>,
  ): Promise<T> {
    const db = await openDB();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      const release = mode === 'readwrite' ? beginLocalWrite() : () => {};
      let result: T, failure: unknown;
      const touched = new Set<StoreName>();
      const context: LocalTransaction = {
        get: async <V>(store: StoreName, id: string) =>
          ((await requested(tx.objectStore(store).get(id))) as V | undefined) ??
          null,
        all: <V>(store: StoreName) =>
          requested(tx.objectStore(store).getAll()) as Promise<V[]>,
        put: async (store, value) => {
          touched.add(store);
          await requested(tx.objectStore(store).put(value));
        },
        delete: async (store, id) => {
          touched.add(store);
          await requested(tx.objectStore(store).delete(id));
        },
        clear: async (store) => {
          touched.add(store);
          await requested(tx.objectStore(store).clear());
        },
      };
      tx.oncomplete = () => {
        release();
        resolve(result);
        touched.forEach(changed);
      };
      tx.onabort = () => {
        release();
        reject(
          failure ??
            tx.error ??
            new Error('Giao dịch lưu bị hủy. Dữ liệu cũ được giữ nguyên.'),
        );
      };
      tx.onerror = () => {
        failure ??= tx.error;
      };
      void work(context).then(
        (value) => {
          result = value;
        },
        (error) => {
          failure = error;
          try {
            tx.abort();
          } catch {
            reject(error);
          }
        },
      );
    });
  }
  static get<T>(store: StoreName, id: string) {
    return this.transaction([store], 'readonly', (tx) => tx.get<T>(store, id));
  }
  static getAll<T>(store: StoreName) {
    return this.transaction([store], 'readonly', (tx) => tx.all<T>(store));
  }
  static async put<T extends { id: string }>(store: StoreName, value: T) {
    await this.transaction([store], 'readwrite', (tx) => tx.put(store, value));
    return value;
  }
  static delete(store: StoreName, id: string) {
    return this.transaction([store], 'readwrite', (tx) => tx.delete(store, id));
  }
  static clear(store: StoreName) {
    return this.transaction([store], 'readwrite', (tx) => tx.clear(store));
  }
  static clearAll() {
    return this.transaction(LOCAL_STORES, 'readwrite', async (tx) => {
      for (const store of LOCAL_STORES) await tx.clear(store);
    });
  }
  static exportAllData() {
    return this.transaction(LOCAL_STORES, 'readonly', async (tx) => {
      const data = {} as Record<StoreName, unknown[]>;
      for (const store of LOCAL_STORES) data[store] = await tx.all(store);
      return data;
    });
  }
  static importAllData(
    data: Record<Exclude<StoreName, 'study_tasks' | 'study_notes'>, unknown[]> &
      Partial<Record<'study_tasks' | 'study_notes', unknown[] | undefined>>,
  ) {
    return this.transaction(LOCAL_STORES, 'readwrite', async (tx) => {
      for (const store of LOCAL_STORES) {
        if (
          (store === 'study_tasks' || store === 'study_notes') &&
          data[store] === undefined
        )
          continue;
        const records = data[store];
        if (!Array.isArray(records))
          throw new Error('Thiếu kho dữ liệu trong bản sao lưu.');
        await tx.clear(store);
        for (const value of records) {
          if (
            !value ||
            typeof value !== 'object' ||
            !('id' in value) ||
            typeof value.id !== 'string'
          )
            throw new Error('Bản ghi sao lưu không hợp lệ.');
          await tx.put(store, value as { id: string });
        }
      }
    });
  }
}
