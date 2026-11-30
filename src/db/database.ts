import * as SQLite from 'expo-sqlite';
import { Activity, TrackPoint } from '@/types';

/**
 * Thin persistence layer over expo-sqlite. Local SQLite is the source of truth;
 * three extra columns support cloud sync (Phase 2):
 *   - updatedAt: last local mutation (epoch ms), used for last-write-wins
 *   - deleted:   soft-delete tombstone so removals propagate to other devices
 *   - dirty:     1 when the row has local changes not yet pushed to the server
 * The full GPS path is stored as JSON text.
 */

const SCHEMA_VERSION = 2;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('stridr.db').then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS activities (
          id TEXT PRIMARY KEY NOT NULL,
          sport TEXT NOT NULL,
          title TEXT NOT NULL,
          startedAt INTEGER NOT NULL,
          movingSeconds INTEGER NOT NULL,
          elapsedSeconds INTEGER NOT NULL,
          distanceMeters REAL NOT NULL,
          elevationGain REAL NOT NULL,
          path TEXT NOT NULL,
          photos TEXT NOT NULL DEFAULT '[]',
          updatedAt INTEGER NOT NULL DEFAULT 0,
          deleted INTEGER NOT NULL DEFAULT 0,
          dirty INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS live_points (
          seq INTEGER PRIMARY KEY AUTOINCREMENT,
          lat REAL NOT NULL,
          lng REAL NOT NULL,
          altitude REAL,
          t INTEGER NOT NULL,
          speed REAL,
          accuracy REAL
        );
      `);
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}

/** Adds sync columns to databases created before Phase 2. */
async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version'
  );
  const version = row?.user_version ?? 0;
  if (version < 1) {
    const cols = await db.getAllAsync<{ name: string }>(
      `PRAGMA table_info(activities)`
    );
    const names = new Set(cols.map((c) => c.name));
    if (!names.has('updatedAt')) {
      await db.execAsync(
        `ALTER TABLE activities ADD COLUMN updatedAt INTEGER NOT NULL DEFAULT 0`
      );
    }
    if (!names.has('deleted')) {
      await db.execAsync(
        `ALTER TABLE activities ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0`
      );
    }
    if (!names.has('dirty')) {
      await db.execAsync(
        `ALTER TABLE activities ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1`
      );
    }
    if (!names.has('photos')) {
      await db.execAsync(
        `ALTER TABLE activities ADD COLUMN photos TEXT NOT NULL DEFAULT '[]'`
      );
    }
    // Existing rows predate sync: stamp them so they get pushed once.
    await db.execAsync(
      `UPDATE activities SET updatedAt = startedAt WHERE updatedAt = 0`
    );
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
  if (version < 2) {
    const cols = await db.getAllAsync<{ name: string }>(
      `PRAGMA table_info(activities)`
    );
    const names = new Set(cols.map((c) => c.name));
    if (!names.has('photos')) {
      await db.execAsync(
        `ALTER TABLE activities ADD COLUMN photos TEXT NOT NULL DEFAULT '[]'`
      );
      await db.runAsync(
        `UPDATE activities SET dirty = 1, updatedAt = ? WHERE deleted = 0`,
        Date.now()
      );
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
}

type Row = Omit<Activity, 'path' | 'photos'> & { path: string; photos?: string | null };

function rowToActivity(row: Row): Activity {
  return {
    id: row.id,
    sport: row.sport,
    title: row.title,
    startedAt: row.startedAt,
    movingSeconds: row.movingSeconds,
    elapsedSeconds: row.elapsedSeconds,
    distanceMeters: row.distanceMeters,
    elevationGain: row.elevationGain,
    path: JSON.parse(row.path),
    photos: row.photos ? JSON.parse(row.photos) : [],
  };
}

/** Insert or update an activity from a local edit (marks it dirty for push). */
export async function saveActivity(a: Activity): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO activities
      (id, sport, title, startedAt, movingSeconds, elapsedSeconds, distanceMeters, elevationGain, path, photos, updatedAt, deleted, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)`,
    a.id,
    a.sport,
    a.title,
    a.startedAt,
    Math.round(a.movingSeconds),
    Math.round(a.elapsedSeconds),
    a.distanceMeters,
    a.elevationGain,
    JSON.stringify(a.path),
    JSON.stringify(a.photos ?? []),
    Date.now()
  );
}

export async function listActivities(): Promise<Activity[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT * FROM activities WHERE deleted = 0 ORDER BY startedAt DESC`
  );
  return rows.map(rowToActivity);
}

export async function getActivity(id: string): Promise<Activity | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>(
    `SELECT * FROM activities WHERE id = ? AND deleted = 0`,
    id
  );
  return row ? rowToActivity(row) : null;
}

/** Soft-delete: tombstone the row so the deletion syncs to other devices. */
export async function deleteActivity(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE activities SET deleted = 1, dirty = 1, updatedAt = ? WHERE id = ?`,
    Date.now(),
    id
  );
}

export type LifetimeTotals = {
  count: number;
  distanceMeters: number;
  movingSeconds: number;
  elevationGain: number;
};

export async function lifetimeTotals(): Promise<LifetimeTotals> {
  const db = await getDb();
  const row = await db.getFirstAsync<LifetimeTotals>(
    `SELECT
       COUNT(*) as count,
       COALESCE(SUM(distanceMeters), 0) as distanceMeters,
       COALESCE(SUM(movingSeconds), 0) as movingSeconds,
       COALESCE(SUM(elevationGain), 0) as elevationGain
     FROM activities WHERE deleted = 0`
  );
  return row ?? { count: 0, distanceMeters: 0, movingSeconds: 0, elevationGain: 0 };
}

// ---------------------------------------------------------------------------
// Sync support
// ---------------------------------------------------------------------------

/** An activity plus its sync metadata, used by the sync engine. */
export type SyncRow = Activity & {
  updatedAt: number;
  deleted: boolean;
};

type FullRow = Row & { updatedAt: number; deleted: number; dirty: number };

/** Rows with local changes not yet pushed to the server. */
export async function getDirtyRows(): Promise<SyncRow[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<FullRow>(
    `SELECT * FROM activities WHERE dirty = 1`
  );
  return rows.map((r) => ({
    ...rowToActivity(r),
    updatedAt: r.updatedAt,
    deleted: r.deleted === 1,
  }));
}

export async function markClean(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  const placeholders = ids.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE activities SET dirty = 0 WHERE id IN (${placeholders})`,
    ...ids
  );
}

/**
 * Merge a server row into local storage using last-write-wins on updatedAt.
 * Returns true if the local copy changed.
 */
export async function upsertFromRemote(remote: SyncRow): Promise<boolean> {
  const db = await getDb();
  const existing = await db.getFirstAsync<{ updatedAt: number }>(
    `SELECT updatedAt FROM activities WHERE id = ?`,
    remote.id
  );
  if (existing && existing.updatedAt >= remote.updatedAt) return false;
  await db.runAsync(
    `INSERT OR REPLACE INTO activities
      (id, sport, title, startedAt, movingSeconds, elapsedSeconds, distanceMeters, elevationGain, path, photos, updatedAt, deleted, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    remote.id,
    remote.sport,
    remote.title,
    remote.startedAt,
    Math.round(remote.movingSeconds),
    Math.round(remote.elapsedSeconds),
    remote.distanceMeters,
    remote.elevationGain,
    JSON.stringify(remote.path),
    JSON.stringify(remote.photos ?? []),
    remote.updatedAt,
    remote.deleted ? 1 : 0
  );
  return true;
}

// ---------------------------------------------------------------------------
// Live recording buffer
//
// Written by the background location task (a separate JS context) and read by
// the Record screen. SQLite (WAL) safely handles the concurrent access, and the
// buffer survives the app being backgrounded or killed mid-recording.
// ---------------------------------------------------------------------------

export async function liveAppend(points: TrackPoint[]): Promise<void> {
  if (points.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const p of points) {
      await db.runAsync(
        `INSERT INTO live_points (lat, lng, altitude, t, speed, accuracy)
         VALUES (?, ?, ?, ?, ?, ?)`,
        p.lat,
        p.lng,
        p.altitude,
        p.t,
        p.speed,
        p.accuracy
      );
    }
  });
}

export async function liveRead(): Promise<TrackPoint[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    lat: number;
    lng: number;
    altitude: number | null;
    t: number;
    speed: number | null;
    accuracy: number | null;
  }>(`SELECT lat, lng, altitude, t, speed, accuracy FROM live_points ORDER BY t ASC`);
  return rows.map((r) => ({
    lat: r.lat,
    lng: r.lng,
    altitude: r.altitude,
    t: r.t,
    speed: r.speed,
    accuracy: r.accuracy,
  }));
}

export async function liveClear(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`DELETE FROM live_points`);
}
