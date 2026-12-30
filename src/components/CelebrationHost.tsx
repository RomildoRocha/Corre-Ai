import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { newPrizes, standingNow, takeRecorded, type Prize, type Standing } from '../lib/celebrate';
import { useLook } from '../lib/look';
import { useSession } from '../lib/session';
import { useSocial } from '../lib/social';
import { loadCelebrated, loadCelebrationSound, saveCelebrated } from '../lib/storage';
import { useStore } from '../lib/store';
import { Celebration } from './Celebration';

/** Compara o que a pessoa tem agora com o que já foi comemorado neste aparelho. Durante a gravação, espera. */
export function CelebrationHost() {
  const { runs } = useStore();
  const { social, elite } = useSocial();
  const look = useLook(elite === true);
  const { rec, ready } = useSession();
  // undefined até ler; null na primeira vez, quando nada é novidade.
  const last = useRef<Standing | null | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [party, setParty] = useState<{ prizes: Prize[]; runId: string | null; sound: boolean } | null>(null);
  const free = loaded && ready && rec.status === 'idle' && party === null;

  useEffect(() => {
    let current = true;
    loadCelebrated().catch(() => null).then((saved) => {
      if (!current) return;
      last.current = saved;
      setLoaded(true);
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!free) return;
    const before = last.current ?? null;
    const cloud = social?.profile ? { handle: social.profile.handle, results: social.results, invited: social.invited.ran, eliteUntil: social.eliteUntil, leagues: social.leagues, helping: social.missions } : null;
    const now = standingNow(runs, cloud, before);
    const runId = takeRecorded(runs);
    if (JSON.stringify(now) === JSON.stringify(before)) return;
    last.current = now;
    saveCelebrated(now).catch(() => undefined);
    const prizes = before ? newPrizes(before, now, runId !== null) : [];
    if (prizes.length > 0) void loadCelebrationSound().catch(() => true).then((sound) => setParty({ prizes, runId, sound }));
  }, [free, runs, social]);

  if (!party) return null;
  const close = () => setParty(null);
  const [first] = party.prizes;
  return (
    <Celebration
      prizes={party.prizes} sound={party.sound} party={look.party} onClose={close}
      next={first.kind === 'elite' ? { label: 'Ver o que é meu', go: () => { close(); router.push('/elite'); } }
        : first.league ? { label: 'Ver a temporada', go: () => { close(); router.push({ pathname: '/liga/fim', params: { id: first.league } }); } } : undefined}
      onShare={() => {
        close();
        if (first.kind === 'trofeu' && party.runId) router.push({ pathname: '/compartilhar/[id]', params: { id: party.runId, destaque: `${first.id}-${first.step}` } });
        else router.push({ pathname: '/mostrar', params: { tipo: first.kind, id: first.id, patamar: first.step } });
      }}
    />
  );
}
