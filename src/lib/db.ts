import type { VisitRecord } from '../types'

const DB_NAME = 'travel-footprints'
const DB_VERSION = 1
const STORE = 'visits'
const LS_KEY = 'travel-footprints:visits:v1'

export type StorageMode = 'indexeddb' | 'localstorage'

let mode: StorageMode = 'indexeddb'
let openPromise: Promise<IDBDatabase> | null = null

export function getStorageMode(): StorageMode {
  return mode
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB'))
      return
    }
    let req: IDBOpenDBRequest
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION)
    } catch (err) {
      reject(err)
      return
    }
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
    req.onerror = () => reject(req.error ?? new Error('无法打开本地数据库'))
    req.onblocked = () => reject(new Error('本地数据库被其它标签页占用'))
  })
}

function getDb(): Promise<IDBDatabase> {
  if (!openPromise) {
    openPromise = openDb().catch((err) => {
      openPromise = null
      throw err
    })
  }
  return openPromise
}

function switchToFallback(err: unknown) {
  if (mode !== 'localstorage') {
    mode = 'localstorage'
    openPromise = null
    console.warn('[travel-footprints] IndexedDB 不可用，已切换到 localStorage：', err)
  }
}

function readLocal(): VisitRecord[] {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as VisitRecord[]) : []
  } catch (err) {
    console.error('[travel-footprints] 读取 localStorage 失败', err)
    return []
  }
}

function writeLocal(records: VisitRecord[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(records))
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('本地数据库操作失败'))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('本地数据库事务失败'))
    tx.onabort = () => reject(tx.error ?? new Error('本地数据库事务被中止'))
  })
}

export async function loadAllRecords(): Promise<VisitRecord[]> {
  if (mode === 'indexeddb') {
    try {
      const db = await getDb()
      const tx = db.transaction(STORE, 'readonly')
      const all = await request(tx.objectStore(STORE).getAll() as IDBRequest<VisitRecord[]>)
      await txDone(tx)
      return all
    } catch (err) {
      switchToFallback(err)
    }
  }
  return readLocal()
}

export async function putRecord(record: VisitRecord): Promise<void> {
  if (mode === 'indexeddb') {
    try {
      const db = await getDb()
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(record)
      await txDone(tx)
      return
    } catch (err) {
      switchToFallback(err)
    }
  }
  const all = readLocal().filter((r) => r.id !== record.id)
  all.push(record)
  writeLocal(all)
}

export async function putRecords(records: VisitRecord[]): Promise<void> {
  if (!records.length) return
  if (mode === 'indexeddb') {
    try {
      const db = await getDb()
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      for (const r of records) store.put(r)
      await txDone(tx)
      return
    } catch (err) {
      switchToFallback(err)
    }
  }
  const byId = new Map(readLocal().map((r) => [r.id, r]))
  for (const r of records) byId.set(r.id, r)
  writeLocal([...byId.values()])
}

export async function deleteRecordPermanently(id: string): Promise<void> {
  if (mode === 'indexeddb') {
    try {
      const db = await getDb()
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(id)
      await txDone(tx)
      return
    } catch (err) {
      switchToFallback(err)
    }
  }
  writeLocal(readLocal().filter((r) => r.id !== id))
}

export async function replaceAllRecords(records: VisitRecord[]): Promise<void> {
  if (mode === 'indexeddb') {
    try {
      const db = await getDb()
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      store.clear()
      for (const r of records) store.put(r)
      await txDone(tx)
      return
    } catch (err) {
      switchToFallback(err)
    }
  }
  writeLocal(records)
}
