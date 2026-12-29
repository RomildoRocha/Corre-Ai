import { api } from './api';
import { isTrack } from './backup';
import type { SyncRequest, SyncResponse } from './records';
import * as storage from './storage';
import type { Run } from './types';

export async function syncOnce(code: string, create = false): Promise<{ runs: Run[]; goalM: number; tracks: string[]; google: boolean }> {
  const body: SyncRequest = { create, records: await storage.loadRecords(), goal: await storage.loadSyncGoal() };
  const remote = (await api(code, 'POST', '/sync', body)) as SyncResponse;
  const runs = await storage.applyRecords(remote.records);
  const goalM = await storage.applyGoal(remote.goal);
  return { runs, goalM, tracks: remote.tracks, google: remote.google === true };
}

/** Envia e baixa os trajetos que faltam de cada lado. */
export async function syncTracks(code: string, tracks: string[]): Promise<void> {
  const alive = new Set((await storage.loadRuns()).map((r) => r.id));
  const local = new Set(await storage.listTrackIds());
  const remote = new Set(tracks);
  for (const id of alive) {
    const path = `/sync/track/${encodeURIComponent(id)}`;
    if (local.has(id) && !remote.has(id)) {
      const track = await storage.loadTrack(id);
      if (track) await api(code, 'PUT', path, track);
    } else if (remote.has(id) && !local.has(id)) {
      const track = await api(code, 'GET', path);
      if (isTrack(track)) await storage.saveTrack(id, track);
    }
  }
}

export async function deleteCloudData(code: string): Promise<void> {
  await api(code, 'DELETE', '/sync');
}
