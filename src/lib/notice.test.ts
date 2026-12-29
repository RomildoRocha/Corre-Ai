import { expect, it } from 'vitest';

import { noticeOf } from './notice';
import { emptyRecording } from './recorder';

it('o aviso mostra distância, tempo e ritmo', () => {
  const rec = { ...emptyRecording, status: 'running' as const, runningSince: 0 };
  expect(noticeOf(rec, 5000)).toEqual(['Gravando sua corrida', '0,00 km em 0:05']);
  expect(noticeOf({ ...rec, distanceM: 2100 }, 1360_000)[1]).toBe('2,10 km em 22:40, ritmo 10:48/km');
});
