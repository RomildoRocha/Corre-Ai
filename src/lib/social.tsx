import { router, type Href } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { api, ApiError } from './api';
import type { Administration, Competition, Group, People, PersonProfile, Reports, Social, SocialAction } from './compete';
import { onMessage, turnOff } from './push';
import { isElite } from './elite';
import type { League } from './league';
import { loadInvited, saveInvited, saveShareRuns, type Invited } from './storage';
import { saveTheme } from './start-theme';
import { useStore } from './store';
import { THEME } from '../theme';

type SocialStore = {
  /** Null enquanto carrega, sem sincronização ou sem internet. */
  social: Social | null;
  failed: boolean;
  /** Se a pessoa é da Elite. Null enquanto não dá para saber. */
  elite: boolean | null;
  act: (action: SocialAction) => Promise<Social>;
  /** Sem texto, traz a lista de perfis públicos. */
  search: (text: string, offset?: number) => Promise<People>;
  loadReports: () => Promise<Reports>;
  loadAdministration: () => Promise<Administration>;
  loadPerson: (handle: string) => Promise<PersonProfile>;
};

const SocialContext = createContext<SocialStore | null>(null);

export function SocialProvider({ children }: PropsWithChildren) {
  const { sync } = useStore();
  const { code, lastAt } = sync;
  const [loaded, setLoaded] = useState<{ code: string; social: Social } | null>(null);
  const [failed, setFailed] = useState(false);

  const [saved, setSaved] = useState<Invited | null | undefined>(undefined);
  useEffect(() => {
    loadInvited().catch(() => null).then(setSaved);
  }, []);

  const act = useCallback(async (action: SocialAction) => {
    if (!code) throw new ApiError('unknown_code');
    const social = (await api(code, 'POST', '/social', action)) as Social;
    setLoaded({ code, social });
    setFailed(false);
    return social;
  }, [code]);

  const search = useCallback(async (text: string, offset = 0) => {
    if (!code) throw new ApiError('unknown_code');
    return (await api(code, 'POST', '/social', { action: 'search', text, offset })) as People;
  }, [code]);

  const loadReports = useCallback(async () => {
    if (!code) throw new ApiError('unknown_code');
    return (await api(code, 'POST', '/social', { action: 'reports' })) as Reports;
  }, [code]);

  const loadAdministration = useCallback(async () => {
    if (!code) throw new ApiError('unknown_code');
    return (await api(code, 'POST', '/social', { action: 'administration' })) as Administration;
  }, [code]);

  const loadPerson = useCallback(async (handle: string) => {
    if (!code) throw new ApiError('unknown_code');
    return (await api(code, 'POST', '/social', { action: 'person', handle })) as PersonProfile;
  }, [code]);

  // Atualiza depois de cada sincronização, que é quando os números mudam.
  useEffect(() => {
    if (!code || !lastAt) return;
    let current = true;
    api(code, 'POST', '/social', { action: 'state' } satisfies SocialAction).then(
      (social) => {
        if (!current) return;
        setLoaded({ code, social: social as Social });
        setFailed(false);
      },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [code, lastAt]);

  // A gravação consulta esta escolha mesmo com as telas fechadas.
  const share = loaded && loaded.code === code ? loaded.social.shareRuns === true : null;
  useEffect(() => {
    if (!code) void saveShareRuns(false).catch(() => undefined);
    else if (share !== null) void saveShareRuns(share).catch(() => undefined);
  }, [code, share]);

  const known = loaded && loaded.code === code ? loaded.social.invited.ran : null;
  const until = loaded && loaded.code === code ? loaded.social.eliteUntil : null;
  useEffect(() => {
    if (code && known !== null) void saveInvited({ code, ran: known, until }).catch(() => undefined);
  }, [code, known, until]);
  // Sem internet, vale o que a nuvem disse da última vez.
  const elite = known !== null ? isElite(known, until) : saved === undefined ? null : saved !== null && saved.code === code && isElite(saved.ran, saved.until);

  // Saiu da Elite: na próxima vez que o app abrir, voltam as cores de sempre.
  useEffect(() => {
    if (elite !== false || THEME === 'dia') return;
    try {
      saveTheme('dia');
    } catch {
      // Tenta de novo na próxima vez.
    }
  }, [elite]);

  // Parou de sincronizar aqui: este aparelho também para de receber avisos.
  useEffect(() => {
    if (!code) void turnOff().catch(() => undefined);
  }, [code]);

  useEffect(() => onMessage(({ type, url }) => {
    // O lembrete de treino não depende da nuvem nem da internet.
    if (type === 'abrir' && url === '/gravar') return router.navigate(url);
    if (!code) return;
    // Busca a novidade antes de abrir a tela dela.
    const updated = act({ action: 'state' }).then(() => url ?? '/amigos', () => '/amigos');
    if (type === 'abrir') void updated.then((to) => router.push(to as Href));
  }), [act, code]);

  const value = useMemo(
    () => ({ social: loaded && loaded.code === code ? loaded.social : null, failed, elite, act, search, loadReports, loadAdministration, loadPerson }),
    [loaded, code, failed, elite, act, search, loadReports, loadAdministration, loadPerson],
  );
  return <SocialContext value={value}>{children}</SocialContext>;
}

export function useSocial(): SocialStore {
  const value = use(SocialContext);
  if (!value) throw new Error('useSocial precisa estar dentro de SocialProvider');
  return value;
}

/** Convites de competição esperando a minha resposta. */
export const invitesFor = (social: Social): Competition[] =>
  social.competitions.filter((c) => c.status === 'pending' && !c.mine);

/** Tudo o que espera uma resposta minha. */
export const waitingCount = (social: Social): number =>
  social.incoming.length + invitesFor(social).length + groupInvites(social).length + leagueInvites(social).length;

export const leagueInvites = (social: Social): League[] => social.leagues.filter((l) => l.status === 'invited');
export const groupInvites = (social: Social): Group[] => social.groups.filter((g) => g.status === 'invited');

const MESSAGES: Record<string, string> = {
  handle_taken: 'Esse @ já está em uso. Escolha outro.',
  invalid_profile: 'O @ precisa ter de 3 a 20 letras sem acento, números, ponto ou sublinhado.',
  unknown_handle: 'Não encontramos esse @. Confira com a pessoa.',
  short_search: 'Digite pelo menos 3 letras.',
  bad_photo: 'Não foi possível usar essa foto. Tente com outra.',
  invalid_support: 'Confira a chave Pix, o nome, a cidade e as metas. Por segurança, a chave não pode ser um CPF.',
  self: 'Esse é o seu próprio @.',
  bad_invite: 'Este convite não vale mais. Peça um link novo para a pessoa.',
  suspended: 'Seu perfil está suspenso e não pode enviar pedidos de amizade.',
  not_friends: 'Vocês não são mais amigos aqui.',
  silent_off: 'Essa pessoa não permite competição silenciosa. Envie um convite.',
  push_expired: 'O registro deste aparelho venceu. Desative e ative as notificações de novo.',
  push_failed: 'O serviço de notificações não aceitou o envio. Tente de novo em alguns minutos.',
  unknown_run: 'Essa corrida não está mais aqui.',
  not_running: 'Essa corrida já terminou.',
  elite_only: 'Só quem é da Elite cria ligas. Se um amigo criar uma, você pode entrar.',
  league_full: 'Esta liga já está completa.',
  unknown_league: 'Esta liga não está mais aqui, ou você não participa dela.',
  too_many_invites: 'Há convites demais esperando resposta nesta liga.',
  too_many_opinions: 'Você já mandou muitas mensagens. Obrigado pela ajuda.',
  too_many: 'Você chegou ao limite. Remova alguns itens antigos e tente de novo.',
};

export const errorText = (e: unknown): string =>
  MESSAGES[e instanceof ApiError ? e.code : ''] ?? 'Não foi possível falar com a nuvem. Confira a internet e tente de novo.';

/** Controla a espera e a mensagem de erro de uma ação. */
export function useAction() {
  const { act } = useSocial();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: SocialAction, onDone?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await act(action);
      onDone?.();
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }
  return { run, busy, error, setError };
}
