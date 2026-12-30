import { expect, it } from 'vitest';

import { contestPoints, leagueFeats, leagueTable, leagueWeek, leagueZones, nextMonday, nextSeries, NO_WEEK, type League, type MemberState, type Series, type WeekSum } from './league';

const week = (km: number, pace: number, runs = 1): WeekSum => ({ distanceM: km * 1000, durationS: km * pace, runs });
/** Uma pessoa que correu isso só na primeira semana. */
const who = (id: string, km: number, series: Series = 0, state: MemberState = 'in') =>
  ({ id, series, state, weeks: [km ? week(km, 360) : NO_WEEK, NO_WEEK, NO_WEEK, NO_WEEK] });
const order = (map: Map<string, Series>, series: Series) => [...map].filter(([, s]) => s === series).map(([id]) => id).join('');

it('dá 5, 3, 2 e 1, e nada para quem não correu', () => {
  const sums = [week(20, 400, 2), week(12, 330, 4), week(8, 360, 3), week(5, 350, 1), NO_WEEK];
  expect(contestPoints('distance', sums)).toEqual([5, 3, 2, 1, 0]);
  expect(contestPoints('runs', sums)).toEqual([2, 5, 3, 1, 0]);
  expect(contestPoints('pace', sums)).toEqual([1, 5, 2, 3, 0]);
});

it('empatados levam os mesmos pontos, e o ritmo pede 3 km na semana', () => {
  expect(contestPoints('runs', [week(5, 300, 2), week(6, 300, 2), week(7, 300, 1)])).toEqual([5, 5, 2]);
  expect(contestPoints('pace', [week(2.9, 240), week(3, 400)])).toEqual([0, 5]);
});

it('soma as semanas e desempata por mais km', () => {
  const table = leagueTable([
    { id: 'a', weeks: [week(10, 400), NO_WEEK] }, { id: 'b', weeks: [NO_WEEK, week(12, 400)] }, { id: 'c', weeks: [NO_WEEK, NO_WEEK] },
  ]);
  expect(table.map((r) => [r.member.id, r.place, r.points])).toEqual([['b', 1, 15], ['a', 2, 15], ['c', 3, 0]]);
});

it('no primeira temporada, a metade de baixo vai para a Série B', () => {
  const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => who(id, 20 - i));
  expect([...leagueZones(six).down].join('')).toBe('def');
  const next = nextSeries(six, new Set(), []);
  expect([order(next, 1), order(next, 2)]).toEqual(['abc', 'def']);
});

it('depois, com 6 cai 1 e sobe 1; com 10, 2 e 2', () => {
  const six = [...'abc'].map((id, i) => who(id, 20 - i, 1)).concat([...'def'].map((id, i) => who(id, 20 - i, 2)));
  const next = nextSeries(six, new Set(), []);
  expect([order(next, 1), order(next, 2)]).toEqual(['abd', 'cef']);
  const ten = [...'abcde'].map((id, i) => who(id, 20 - i, 1)).concat([...'fghij'].map((id, i) => who(id, 20 - i, 2)));
  const zones = leagueZones(ten);
  expect([[...zones.down].join(''), [...zones.up].join('')]).toEqual(['de', 'fg']);
  const after = nextSeries(ten, new Set(), []);
  expect([order(after, 1), order(after, 2)]).toEqual(['abcfg', 'dehij']);
});

it('quem sai da Série A ocupa a vaga de quem cairia, e quem chega começa na B', () => {
  const six = [who('a', 20, 1), who('x', 30, 1, 'deleted'), who('c', 10, 1), ...[...'def'].map((id, i) => who(id, 20 - i, 2))];
  expect(leagueZones(six).down.size).toBe(0);
  const next = nextSeries(six, new Set(), ['n']);
  expect([order(next, 1), order(next, 2)]).toEqual(['acd', 'efn']);
});

it('sem 6 pessoas, volta para uma tabela só e espera', () => {
  const next = nextSeries([...'abcdef'].map((id, i) => who(id, 20 - i)), new Set(['b']), []);
  expect([...next.values()]).toEqual([0, 0, 0, 0, 0]);
});

it('começa sempre na segunda seguinte, no horário de Brasília', () => {
  expect(nextMonday(new Date('2027-01-06T12:00:00Z')).toISOString()).toBe('2027-01-11T03:00:00.000Z');
  // Segunda 01h em UTC ainda é domingo em Brasília.
  expect(nextMonday(new Date('2027-01-11T01:00:00Z')).toISOString()).toBe('2027-01-11T03:00:00.000Z');
  expect(nextMonday(new Date('2027-01-11T12:00:00Z')).toISOString()).toBe('2027-01-18T03:00:00.000Z');
  expect([0, 7, 27, 40].map((d) => leagueWeek('2027-01-11T03:00:00.000Z', new Date(Date.UTC(2027, 0, 11 + d, 12))))).toEqual([0, 1, 3, 3]);
});

it('comemora o campeão e quem sobe, e não quem ficou em zero', () => {
  const league = (place: number, series: Series, points: number, to: Series | null) =>
    [{ id: 'l', last: { cycle: 2, rows: [{ person: null, me: true, series, place, points, distanceM: 0, champion: place === 1 && series !== 2 && points > 0, to }] } }] as unknown as League[];
  expect(leagueFeats(league(1, 1, 30, 1))).toEqual(['campeao:l:2']);
  expect(leagueFeats(league(1, 2, 30, 1))).toEqual(['acesso:l:2']);
  expect(leagueFeats(league(1, 1, 0, 1))).toEqual([]);
  expect(leagueFeats(league(3, 1, 20, 2))).toEqual([]);
});
