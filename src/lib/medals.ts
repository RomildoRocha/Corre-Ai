/** Como terminou, para mim, uma competição que vale medalha. */
export type Result = {
  contestId: string;
  /** Entre duas pessoas; as outras são em grupo. */
  duel: boolean;
  /** Uma temporada de uma liga. */
  league?: boolean;
  outcome: 'won' | 'tied' | 'lost';
  /** Null se não pontuei. */
  place: number | null;
  people: number;
  endedAt: string;
  /** Se venci quem tinha me vencido no duelo anterior. */
  rematch: boolean;
};

export const LEVELS = ['Bronze', 'Prata', 'Ouro'] as const;

export type Medal = {
  id: string;
  label: string;
  detail: string;
  /** Quanto é preciso para bronze, prata e ouro. */
  steps: readonly [number, number, number];
  value: number;
  /** Os resultados que trouxeram cada nível já alcançado, em ordem. */
  earned: Result[];
};

export function medals(results: Result[]): Medal[] {
  const ordered = [...results].sort((a, b) => Date.parse(a.endedAt) - Date.parse(b.endedAt) || (a.contestId < b.contestId ? -1 : 1));

  const medal = (id: string, label: string, detail: string, steps: Medal['steps'], value: (r: Result) => number): Medal => {
    let best = 0;
    const earned: Result[] = [];
    for (const r of ordered) {
      best = Math.max(best, value(r));
      while (earned.length < steps.length && best >= steps[earned.length]) earned.push(r);
    }
    return { id, label, detail, steps, value: best, earned };
  };
  const count = (matches: (r: Result) => boolean) => {
    let n = 0;
    return (r: Result) => (matches(r) ? ++n : n);
  };
  let streak = 0;

  return [
    medal('duelos', 'Duelos vencidos', 'Vença competições contra um amigo.', [1, 10, 50], count((r) => r.duel && r.outcome === 'won')),
    medal('seguidas', 'Vitórias seguidas', 'Vença duelos sem perder nem empatar no meio.', [3, 5, 10],
      (r) => (r.duel ? (streak = r.outcome === 'won' ? streak + 1 : 0) : streak)),
    medal('revanche', 'Revanche', 'Vença quem ganhou de você no último duelo.', [1, 5, 15], count((r) => r.rematch)),
    medal('grupos', 'Grupos vencidos', 'Termine em primeiro em um grupo com 3 pessoas ou mais.', [1, 5, 20],
      count((r) => !r.duel && !r.league && r.people >= 3 && r.place === 1)),
    medal('podio', 'Pódio', 'Termine entre os 3 primeiros em um grupo com 5 pessoas ou mais.', [1, 10, 30],
      count((r) => !r.duel && !r.league && r.people >= 5 && r.place !== null && r.place <= 3)),
    medal('liga', 'Campeão de liga', 'Termine uma temporada em primeiro na liga, na tabela única ou na Série A.', [1, 3, 12], count((r) => r.league === true && r.place === 1)),
    medal('presenca', 'Presença', 'Termine competições tendo corrido nelas.', [5, 25, 100], count((r) => r.place !== null)),
  ];
}

/** O nível em cada medalha: 0 para nenhum, 3 para ouro. */
export const medalLevels = (results: Result[]): Record<string, number> =>
  Object.fromEntries(medals(results).map((m) => [m.id, m.earned.length]));

export const earnedCount = (all: Medal[]): number => all.reduce((sum, m) => sum + m.earned.length, 0);

/** As medalhas que uma competição trouxe, como "Revanche (bronze)". */
export const medalsFrom = (results: Result[], contestId: string): string[] =>
  medals(results).flatMap((m) =>
    m.earned.flatMap((r, i) => (r.contestId === contestId ? [`${m.label} (${LEVELS[i].toLowerCase()})`] : [])));
