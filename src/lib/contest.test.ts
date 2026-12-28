import { expect, it } from 'vitest';

import { closestContest, type Competition, type Group, type Totals } from './compete';
import { formatWhen } from './format';

const t = (distanceM: number): Totals => ({ distanceM, durationS: distanceM / 3, count: 1 });
const duel = (id: string, me: number, them: number, more: Partial<Competition> = {}): Competition => ({
  id, metric: 'distance', days: 7, silent: false, gpsOnly: true, mine: true, status: 'active', opponent: { handle: id, name: id },
  startsAt: '2026-01-01T00:00:00Z', endsAt: '2026-01-08T00:00:00Z', me: t(me), them: t(them), ...more,
});
const group = (mine: number, others: number[]): Group => ({
  id: 'g', name: 'Turma', metric: 'distance', status: 'active', endsAt: '2026-01-08T00:00:00Z',
  members: [mine, ...others].map((m, i) => ({ handle: `p${i}`, name: `p${i}`, me: i === 0, creator: i === 0, accepted: true, totals: t(m) })),
} as unknown as Group);

it('escolhe a competição com a menor diferença', () => {
  expect(closestContest({ competitions: [], groups: [] })).toBeNull();
  expect(closestContest({ competitions: [duel('longe', 1000, 9000), duel('perto', 5000, 5200)], groups: [] })?.duel?.id).toBe('perto');
  expect(closestContest({ competitions: [duel('perto', 5000, 5200)], groups: [group(4000, [9000, 4010])] })?.group?.id).toBe('g');
  // As que já acabaram não entram, e sem corridas vale a que termina antes.
  const over = duel('fim', 5000, 5000, { status: 'finished' });
  const soon = duel('antes', 0, 0, { endsAt: '2026-01-05T00:00:00Z' });
  expect(closestContest({ competitions: [over, duel('depois', 0, 0), soon], groups: [] })?.duel?.id).toBe('antes');
});

it('mostra hoje, ontem ou o dia, com a hora', () => {
  const now = new Date(2026, 2, 1, 9, 0);
  expect(formatWhen(new Date(2026, 2, 1, 7, 12).toISOString(), now)).toBe('Hoje, 07:12');
  expect(formatWhen(new Date(2026, 1, 28, 23, 50).toISOString(), now)).toBe('Ontem, 23:50');
  expect(formatWhen(new Date(2026, 1, 20, 18, 0).toISOString(), now)).toBe('sex, 20 fev, 18:00');
});
