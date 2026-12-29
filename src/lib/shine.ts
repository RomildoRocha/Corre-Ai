import { families, type Achievement } from './achievements';
import { formatFullDate } from './format';
import { LEVELS, type Medal } from './medals';

// O que a tela Conquistas põe em destaque.

export type Latest = {
  kind: 'trofeu' | 'medalha';
  /** A família do troféu ou o id da medalha. */
  id: string;
  /** O patamar, a partir de 1. */
  step: number;
  /** Só nos troféus, em romanos. */
  level?: string;
  name: string;
  why: string;
  /** O dia, por extenso; null no Pelotão, que não tem data. */
  when: string | null;
};

/** A conquista mais nova. Quando a mesma corrida traz várias, fica a de nível mais alto. */
export function latestAward(all: Achievement[], medals: Medal[]): Latest | null {
  const won: (Latest & { at: number })[] = [];
  for (const levels of families(all)) {
    const step = levels.filter((a) => a.done).length;
    const best = levels[step - 1];
    if (!best) continue;
    // O Pelotão depende dos convidados e não tem data: só aparece se for o único.
    won.push({
      kind: 'trofeu', id: best.family, step, level: best.level, name: best.label, at: best.run ? Date.parse(best.run.startedAt) : 0,
      why: best.short[0].toUpperCase() + best.short.slice(1), when: best.run ? formatFullDate(best.run.startedAt) : null,
    });
  }
  for (const m of medals) {
    const last = m.earned.at(-1);
    if (last) {
      won.push({
        kind: 'medalha', id: m.id, step: m.earned.length, name: m.label, at: Date.parse(last.endedAt),
        why: `Medalha de ${LEVELS[m.earned.length - 1].toLowerCase()}`, when: formatFullDate(last.endedAt),
      });
    }
  }
  return won.sort((a, b) => b.at - a.at || b.step - a.step)[0] ?? null;
}

/** Os próximos troféus, um por família, do mais perto para o mais longe. */
export const closest = (all: Achievement[], count = 3): Achievement[] =>
  families(all).flatMap((levels) => levels.find((a) => !a.done) ?? []).sort((a, b) => b.progress - a.progress).slice(0, count);

/** "falta 1,5 km", mas "faltam 3,3 km". */
export const lack = (left: string): string => `${/^[01](,| )/.test(left) ? 'falta' : 'faltam'} ${left}`;

/** "30 km no mês, faltam 3,3 km"; para quem ainda não começou, o que fazer. */
export const missing = ({ short, detail, left, progress }: Achievement): string => (progress === 0 ? detail : left ? `${short}, ${lack(left)}` : short);
