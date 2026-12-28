import { expect, it } from 'vitest';

import { achievements } from './achievements';
import type { Run } from './types';

it('diz quanto falta para o próximo nível, quando a conta ajuda', () => {
  const runs: Run[] = [{ id: 'a', startedAt: '2026-03-10T10:00:00Z', distanceM: 21200, durationS: 7200, note: '', source: 'gps' }];
  const left = (family: string) => achievements(runs, new Date('2026-03-11T10:00:00Z')).find((a) => a.family === family && !a.done)?.left;
  expect(left('Passada')).toBe('8,8 km');
  expect(left('Rodagem')).toBe('28,8 km');
  expect(left('Largada')).toBe('9 corridas');
  expect(left('Pelotão')).toBe('1 convidado');
  expect(left('Constância')).toBeNull();
});
