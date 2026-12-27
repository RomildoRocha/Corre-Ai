import { Platform } from 'react-native';

import { isTrack } from './backup';
import type { SyncRequest, SyncResponse } from './records';
import * as storage from './storage';
import type { Run } from './types';

// Na web, a API fica no mesmo endereço do site.
const API = Platform.OS === 'web' ? '/api/sync' : 'https://corre-ai-gdvc.netlify.app/api/sync';

export type SyncErrorKind = 'unknown_code' | 'offline';
export class SyncError extends Error {
  constructor(readonly kind: SyncErrorKind) {
    super(kind);
  }
}

async function request(code: string, method: string, path = '', body?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers: { authorization: `Bearer ${code}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new SyncError('offline');
  }
  // Uma página HTML no lugar do JSON quer dizer que não há servidor neste endereço.
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (data?.error === 'unknown_code') throw new SyncError('unknown_code');
  if (!res.ok || data === null) throw new SyncError('offline');
  return data;
}

export async function syncOnce(code: string, create = false): Promise<{ runs: Run[]; goalM: number; tracks: string[] }> {
  const body: SyncRequest = { create, records: await storage.loadRecords(), goal: await storage.loadSyncGoal() };
  const remote = (await request(code, 'POST', '', body)) as SyncResponse;
  const runs = await storage.applyRecords(remote.records);
  const goalM = await storage.applyGoal(remote.goal);
  return { runs, goalM, tracks: remote.tracks };
}

/** Envia e baixa os trajetos que faltam de cada lado. */
export async function syncTracks(code: string, tracks: string[]): Promise<void> {
  const alive = new Set((await storage.loadRuns()).map((r) => r.id));
  const local = new Set(await storage.listTrackIds());
  const remote = new Set(tracks);
  for (const id of alive) {
    const path = `/track/${encodeURIComponent(id)}`;
    if (local.has(id) && !remote.has(id)) {
      const track = await storage.loadTrack(id);
      if (track) await request(code, 'PUT', path, track);
    } else if (remote.has(id) && !local.has(id)) {
      const track = await request(code, 'GET', path);
      if (isTrack(track)) await storage.saveTrack(id, track);
    }
  }
}

export async function deleteCloudData(code: string): Promise<void> {
  await request(code, 'DELETE');
}
