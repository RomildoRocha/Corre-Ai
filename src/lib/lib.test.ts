import { describe, expect, it } from 'vitest';

import { parseBackup } from './backup';
import { formatDuration, formatKmShort, formatPace, parseKm } from './format';
import { buildTrack, computeSplits, distanceBetween } from './geo';
import { doubtOnResume, elapsedMs, emptyRecording, fixClock, recordingReducer, resumeDraft, toDraft, type Recording } from './recorder';
import { startOfWeek, weeklyTotals } from './stats';
import { isNewer } from './version';
import type { Run, TrackPoint } from './types';

const M = 1 / 111195.08; // graus de latitude por metro
const run = (startedAt: Date, distanceM = 5000): Run => ({
  id: String(startedAt.getTime()), startedAt: startedAt.toISOString(), distanceM, durationS: 1500, note: '', source: 'manual',
});

describe('formatos', () => {
  it('lê e escreve no padrão brasileiro', () => {
    expect(parseKm('5,2')).toBe(5200);
    expect(parseKm('5.25')).toBe(5250);
    for (const bad of ['', '0', 'abc', '-3', '1,2,3']) expect(parseKm(bad)).toBeNull();
    expect(formatKmShort(20000)).toBe('20');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
  it('calcula o ritmo sem gerar 5:60', () => {
    expect(formatPace(5000, 1500)).toBe('5:00');
    expect(formatPace(1000, 359.7)).toBe('6:00');
    expect(formatPace(0, 100)).toBe('–:––');
  });
});

describe('gravação por GPS', () => {
  const at = (r: Recording, sec: number, meters: number, accuracy = 5) =>
    recordingReducer(r, { type: 'point', now: sec * 1000, lat: meters * M, lon: 0, accuracy });

  it('soma distância e ignora ruído, salto e sinal ruim', () => {
    let r = recordingReducer(emptyRecording, { type: 'start', now: 0 });
    r = at(r, 1, 0);
    r = at(r, 11, 30);
    expect(r.distanceM).toBeCloseTo(30, 1);
    expect(at(r, 12, 32)).toBe(r);
    expect(at(r, 13, 900)).toBe(r);
    expect(at(r, 20, 60, 80)).toBe(r);
  });
  it('não conta tempo nem distância durante a pausa', () => {
    let r = recordingReducer(emptyRecording, { type: 'start', now: 0 });
    r = at(at(r, 0, 0), 10, 30);
    r = recordingReducer(r, { type: 'pause', now: 10000 });
    expect(at(r, 30, 100)).toBe(r);
    r = recordingReducer(r, { type: 'start', now: 60000 });
    r = at(at(r, 60, 500), 70, 530);
    expect(r.distanceM).toBeCloseTo(60, 1);
    expect(elapsedMs(r, 70000)).toBe(20000);
  });
});

describe('trajeto', () => {
  const line = Array.from({ length: 251 }, (_, i): TrackPoint => [i * 10 * M, 0, i * 3000]);
  it('mede distância e parciais', () => {
    expect(distanceBetween([0, 0], [1, 0])).toBeCloseTo(111195, 0);
    const splits = computeSplits([line]);
    expect(splits).toHaveLength(2);
    splits.forEach((s) => expect(s).toBeCloseTo(300, 0));
  });
  it('reduz pontos e preserva as pontas', () => {
    const { segments } = buildTrack([line, []]);
    expect(segments).toHaveLength(1);
    expect(segments[0].length).toBeLessThan(130);
    expect(segments[0].at(-1)![2]).toBe(750000);
  });
});

describe('semanas', () => {
  it('começa na segunda', () => {
    expect(startOfWeek(new Date(2026, 11, 27)).getDate()).toBe(21);
    expect(startOfWeek(new Date(2026, 11, 28)).getDate()).toBe(28);
  });
  it('separa domingo da segunda seguinte', () => {
    const weeks = weeklyTotals(
      [run(new Date(2026, 11, 20, 23)), run(new Date(2026, 11, 21, 6)), run(new Date(2026, 11, 27, 8))],
      2, new Date(2026, 11, 27, 12),
    );
    expect(weeks.map((w) => w.count)).toEqual([1, 2]);
  });
});

describe('backup', () => {
  it('aceita o próprio formato e recusa o resto', () => {
    const runs = [run(new Date())];
    expect(parseBackup(JSON.stringify({ app: 'corridas', version: 1, runs, tracks: { x: 1 } }))).toEqual({
      app: 'corridas', version: 1, runs, tracks: {},
    });
    for (const bad of ['oi', 'null', '{}', '{"app":"corridas","runs":[{"id":"a"}]}']) {
      expect(() => parseBackup(bad)).toThrow('não é um backup');
    }
  });
});

it('uma primeira leitura antiga, de outro lugar, não vira distância', () => {
  const point = (r: Recording, sec: number, meters: number, altitude?: number, altitudeAccuracy?: number) =>
    recordingReducer(r, { type: 'point', now: sec * 1000, lat: meters * M, lon: 0, accuracy: 5, altitude, altitudeAccuracy });
  let r = point(recordingReducer(emptyRecording, { type: 'start', now: 0 }), 1, 2900);
  for (let s = 2; s <= 600; s++) r = point(r, s, s * 1.5);
  expect(r.distanceM).toBeGreaterThan(880);
  expect(r.distanceM).toBeLessThan(910);
  // Depois de andar, um salto continua ignorado.
  expect(point(r, 601, 9000)).toBe(r);
  const high = point(point(r, 610, 950, 720, 6), 620, 965, 730, 40);
  expect(high.heights.map((h) => h[2])).toEqual([720]);
});

it('pergunta antes de continuar uma gravação antiga ou de outro lugar', () => {
  const S = 1000;
  let r = recordingReducer(emptyRecording, { type: 'start', now: 0 });
  r = recordingReducer(r, { type: 'point', now: S, lat: 0, lon: 0, accuracy: 5 });
  r = recordingReducer(r, { type: 'point', now: 10 * S, lat: 20 * M, lon: 0, accuracy: 5 });
  r = recordingReducer(r, { type: 'pause', now: 20 * S });
  const here = (m: number) => ({ lat: m * M, lon: 0 });
  expect([doubtOnResume(r, here(100), 60 * S), doubtOnResume(r, null, 60 * S)]).toEqual([null, null]);
  expect([doubtOnResume(r, here(2000), 60 * S), doubtOnResume(r, here(20), 1900 * S)]).toEqual(['longe', 'antiga']);
  // Fechado pelo celular logo no começo e reaberto depois: a corrida começa de novo, sem o pedaço.
  const running = recordingReducer(r, { type: 'start', now: 30 * S });
  const back = resumeDraft(toDraft(running, 40 * S), 1200 * S, true);
  expect([back.status, back.distanceM, back.segments.length, back.startedAt]).toEqual(['running', 0, 1, 1200 * S]);
});

it('leituras que chegam em bloco mantêm a hora em que foram feitas', () => {
  const clock = fixClock();
  // O GPS está 60 s adiantado, e as três últimas leituras chegam juntas.
  expect(clock(61_000, 1_050)).toBe(1_050);
  expect([62_000, 63_000, 64_000].map((t) => clock(t, 9_000))).toEqual([2_050, 3_050, 4_050]);
  let r = recordingReducer(emptyRecording, { type: 'start', now: 5_000 });
  r = recordingReducer(r, { type: 'point', now: 4_000, lat: 1, lon: 1, accuracy: 5 });
  expect(r.segments).toEqual([[]]);
});

it('a corrida segue quando o app fecha e abre, até a pessoa parar', () => {
  const S = 1000;
  let r = recordingReducer(emptyRecording, { type: 'start', now: 0 });
  r = recordingReducer(r, { type: 'point', now: 10 * S, lat: 1, lon: 1, accuracy: 5 });
  r = recordingReducer(r, { type: 'point', now: 40 * S, lat: 1 + 60 * M, lon: 1, accuracy: 5 });
  const draft = toDraft(r, 100 * S);
  const soon = resumeDraft(draft, 130 * S, true);
  expect([soon.status, elapsedMs(soon, 130 * S), soon.segments.length]).toEqual(['running', 130 * S, 1]);
  const later = resumeDraft(draft, 700 * S, true);
  expect([later.status, elapsedMs(later, 710 * S), later.segments.length]).toEqual(['running', 110 * S, 2]);
  expect(resumeDraft(draft, 86_400 * S, true).status).toBe('paused');
  expect(resumeDraft(draft, 130 * S, false).status).toBe('paused');
  const stopped = recordingReducer(r, { type: 'pause', now: 100 * S });
  expect(resumeDraft(toDraft(stopped, 100 * S), 101 * S, true)).toEqual(stopped);
});

describe('pausa automática', () => {
  const S = 1000;
  const go = (r: Recording, sec: number, meters: number, accuracy = 5, autoPause = true) =>
    recordingReducer(r, { type: 'point', now: sec * S, lat: meters * M, lon: 0, accuracy, autoPause });
  const begin = () => recordingReducer(emptyRecording, { type: 'start', now: 0 });
  /** Corre 3 m/s por 30 s. */
  const ran = () => Array.from({ length: 16 }, (_, i) => i * 2).reduce((r, s) => go(r, s, s * 3), begin());
  const wait = (r: Recording, from: number, to: number, meters: number, autoPause = true) => {
    for (let s = from; s <= to; s++) r = go(r, s, meters + (s % 3), 5, autoPause);
    return r;
  };

  it('desconta o semáforo e continua o mesmo trecho', () => {
    let r = wait(ran(), 31, 90, 90);
    expect([r.status, r.still !== null, elapsedMs(r, 90 * S), Math.round(r.distanceM)]).toEqual(['running', true, 30 * S, 90]);
    for (let s = 91; s <= 101; s++) r = go(r, s, 90 + (s - 90) * 3);
    // O primeiro segundo ainda parece parado: 3 m cabem na oscilação do GPS.
    expect([r.still, elapsedMs(r, 101 * S), r.stillMs, r.segments.length]).toEqual([null, 40 * S, 61 * S, 1]);
    expect(r.distanceM).toBeGreaterThan(110);
  });
  it('desligada, conta o tempo parado', () => {
    const r = wait(ran(), 31, 90, 90, false);
    expect([r.still, elapsedMs(r, 90 * S)]).toEqual([null, 90 * S]);
  });
  it('não pausa caminhada lenta, sinal ruim nem falta de sinal', () => {
    let walk = begin();
    for (let s = 0; s <= 120; s++) { walk = go(walk, s, s * 0.8, 12); expect(walk.still).toBeNull(); }
    let weak = ran();
    for (let s = 31; s <= 90; s++) weak = go(weak, s, 90, 30);
    expect(weak.still).toBeNull();
    expect(go(ran(), 90, 260).still).toBeNull();
  });
  it('um salto do GPS não retoma a corrida', () => {
    const r = wait(ran(), 31, 60, 90);
    expect(go(r, 61, 160)).toBe(r);
  });
  it('sobrevive ao app fechar, e Parar encerra a pausa', () => {
    const r = wait(ran(), 31, 60, 90);
    const back = resumeDraft(toDraft(r, 60 * S), 80 * S, true);
    expect([back.status, back.still, elapsedMs(back, 80 * S)]).toEqual(['running', r.still, 30 * S]);
    expect(resumeDraft(toDraft(r, 60 * S), 80 * S, false)).toMatchObject({ status: 'paused', still: null });
    const stopped = recordingReducer(r, { type: 'pause', now: 70 * S });
    expect([stopped.status, stopped.still, elapsedMs(stopped, 99 * S)]).toEqual(['paused', null, 30 * S]);
  });
});

it('reconhece uma versão mais nova', () => {
  expect(isNewer('1.1.0', '1.0.9')).toBe(true);
  expect(isNewer('1.10.0', '1.9.0')).toBe(true);
  for (const same of ['1.1.0', '1.0.9', '', 'x', undefined, 2]) expect(isNewer(same, '1.1.0')).toBe(false);
});
