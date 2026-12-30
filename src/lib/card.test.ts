import { expect, it } from 'vitest';

import { achievements, achievementsFrom, families, trophyLevels } from './achievements';
import { buildCard, FORMATS, highlights, LAYOUTS, type CardOptions } from './card';
import { medals } from './medals';
import { qrPath } from './qr';
import type { Run } from './types';
import { levelOf, nextLevelAt, totalXp } from './xp';

const run = (id: string, day: number, distanceM: number, durationS: number, source: Run['source'] = 'gps'): Run =>
  ({ id, startedAt: `2026-12-${String(day).padStart(2, '0')}T10:00:00Z`, distanceM, durationS, note: '', source });
const runs = [run('a', 1, 3000, 1200), run('b', 8, 10100, 3300), run('c', 9, 2000, 900)];
const base: CardOptions = {
  run: runs[1], format: 'feed', layout: 'grande', background: 'pista', highlight: null, segments: null, invite: null,
};
const words = (o: Partial<CardOptions>) =>
  buildCard({ ...base, ...o }).flatMap((s) => (s.kind === 'text' ? [s.parts.map((p) => p.text).join(' ')] : []));

it('destaca troféus novos e recordes da corrida', () => {
  const found = highlights(runs[1], runs, achievementsFrom(runs, 'b')).map((h) => `${h.title}: ${h.detail}`);
  expect(found).toContain('Passada III: 10 km');
  expect(found).toContain('Minha maior distância: 10,10 km');
  expect(found.some((t) => t.startsWith('Meu melhor 10 km: '))).toBe(true);
  expect(highlights(runs[2], runs, achievementsFrom(runs, 'c'))).toEqual([]);
});

it('todo modelo mostra distância, tempo, ritmo e data, dentro da imagem', () => {
  const highlight = highlights(runs[1], runs, achievementsFrom(runs, 'b'))[0];
  const segments: CardOptions['segments'] = [[[-22.9, -47, 0], [-22.91, -47.01, 60], [-22.9, -47.02, 120]] as never];
  for (const { value: layout } of LAYOUTS) {
    for (const format of ['feed', 'story'] as const) {
      const text = words({ layout, format, highlight, segments, invite: 'https://x/convite/ana?c=0123456789ab', relief: { label: 'Subida', text: '+7m' } }).join('|');
      for (const part of ['10,10', '55:00', '5:27/km', 'Passada III', 'Corre comigo', '+7m', '8 de dezembro']) expect(text, layout).toContain(part);
      for (const s of buildCard({ ...base, layout, format, highlight, segments, relief: { label: 'Subida', text: '+7m' } })) {
        if (s.kind === 'text') expect(s.y).toBeLessThanOrEqual(layout === 'faixa' ? FORMATS[format].height - 50 : FORMATS[format].bottom);
      }
    }
  }
});

it('sem fundo, só ficam as informações, e a corrida digitada continua identificada', () => {
  expect(buildCard({ ...base, background: 'none' }).some((s) => s.kind === 'rect' || s.kind === 'gradient' || s.kind === 'photo')).toBe(false);
  expect(words({ run: { ...runs[1], source: 'manual' } }).join('|')).toContain('corrida manual');
});

it('desenha o QR code com as três marcas dos cantos', () => {
  const { d, size } = qrPath('https://corre-ai-gdvc.netlify.app/convite/ana?c=0123456789ab');
  expect(size).toBeLessThanOrEqual(37);
  expect(d.startsWith(`M0 0h7v1h-7z`)).toBe(true);
  expect(d).toContain(`M${size - 7} 0h7`);
  expect(d).toContain(`M0 ${size - 1}h7`);
});

it('o troféu Pelotão sobe com 1, 10, 100 e 1000 convidados', () => {
  const at = (n: number) => trophyLevels([], new Date(), n)['Pelotão'];
  expect([0, 1, 9, 10, 99, 100, 999, 1000].map(at)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  expect(achievements([]).filter((a) => a.done)).toEqual([]);
});

it('o XP segue os patamares, com o dobro nas medalhas', () => {
  expect(totalXp({ 'Pelotão': 4 }, {}, 0)).toBe(10);
  expect(totalXp({}, { duelos: 3 }, 2)).toBe(14);
  const all = Object.fromEntries(families(achievements([])).map((f) => [f[0].family, f.length]));
  expect(totalXp(all, Object.fromEntries(medals([]).map((m) => [m.id, 3])), 0)).toBe(198);
  expect([0, 2, 3, 7, 8, 159, 160, 205, 835, 9999].map(levelOf)).toEqual([1, 1, 2, 2, 3, 9, 10, 11, 20, 20]);
  expect([0, 3, 160, 835].map(nextLevelAt)).toEqual([3, 8, 205, null]);
});
