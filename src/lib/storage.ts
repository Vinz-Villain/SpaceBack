import * as SQLite from 'expo-sqlite';
import { CompressionRecord, PresetId } from '../types';

const DB_NAME = 'spaceback.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  dbInstance = await SQLite.openDatabaseAsync(DB_NAME);
  await dbInstance.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS compression_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assetId TEXT NOT NULL,
      newAssetId TEXT,
      filename TEXT NOT NULL,
      category TEXT NOT NULL,
      presetId TEXT NOT NULL,
      originalBytes INTEGER NOT NULL,
      compressedBytes INTEGER NOT NULL,
      savedBytes INTEGER NOT NULL,
      deletedOriginal INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS processed_assets (
      assetId TEXT PRIMARY KEY,
      reason TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    );
  `);
  return dbInstance;
}

export async function insertCompressionRecord(params: {
  assetId: string;
  newAssetId: string | null;
  filename: string;
  category: 'video' | 'photo' | 'livePhoto';
  presetId: PresetId;
  originalBytes: number;
  compressedBytes: number;
  savedBytes: number;
  deletedOriginal: boolean;
  status: 'completed' | 'optimal' | 'failed';
}): Promise<CompressionRecord> {
  const db = await getDb();
  const createdAt = Date.now();
  const result = await db.runAsync(
    `INSERT INTO compression_history
      (assetId, newAssetId, filename, category, presetId, originalBytes, compressedBytes, savedBytes, deletedOriginal, status, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params.assetId,
    params.newAssetId,
    params.filename,
    params.category,
    params.presetId,
    params.originalBytes,
    params.compressedBytes,
    params.savedBytes,
    params.deletedOriginal ? 1 : 0,
    params.status,
    createdAt
  );

  if (params.status === 'completed' || params.status === 'optimal') {
    await markAssetProcessed(
      params.assetId,
      params.status === 'optimal' ? 'optimal' : 'already_compressed'
    );
    if (params.newAssetId) {
      await markAssetProcessed(params.newAssetId, 'already_compressed');
    }
  }

  return {
    id: result.lastInsertRowId,
    ...params,
    createdAt,
  };
}

export async function markAssetProcessed(
  assetId: string,
  reason: 'already_compressed' | 'optimal'
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO processed_assets (assetId, reason, createdAt) VALUES (?, ?, ?)`,
    assetId,
    reason,
    Date.now()
  );
}

export async function getProcessedAssetMap(): Promise<
  Record<string, 'already_compressed' | 'optimal'>
> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ assetId: string; reason: 'already_compressed' | 'optimal' }>(
    `SELECT assetId, reason FROM processed_assets`
  );
  const map: Record<string, 'already_compressed' | 'optimal'> = {};
  for (const row of rows) {
    map[row.assetId] = row.reason;
  }
  return map;
}

export async function getCompressionHistory(): Promise<CompressionRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    assetId: string;
    newAssetId: string | null;
    filename: string;
    category: 'video' | 'photo' | 'livePhoto';
    presetId: PresetId;
    originalBytes: number;
    compressedBytes: number;
    savedBytes: number;
    deletedOriginal: number;
    status: 'completed' | 'optimal' | 'failed';
    createdAt: number;
  }>(`SELECT * FROM compression_history ORDER BY createdAt DESC LIMIT 200`);

  return rows.map((r) => ({
    ...r,
    deletedOriginal: r.deletedOriginal === 1,
  }));
}

export async function getTotalSavedBytes(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ total: number | null }>(
    `SELECT SUM(savedBytes) as total FROM compression_history WHERE status = 'completed'`
  );
  return row?.total ?? 0;
}

export async function clearCompressionHistory(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`DELETE FROM compression_history; DELETE FROM processed_assets;`);
}
