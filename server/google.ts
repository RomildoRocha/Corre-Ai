/// <reference types="node" />
import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto';

import { APP_SCHEME } from '../src/lib/google-login';
import { CODE_LENGTH, codeFromBytes } from '../src/lib/records';
import { accountKey, fail, hashCode, readJson, Refused, type Query } from './http';

export type Keys = () => Promise<(JsonWebKey & { kid?: string })[]>;

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

let cached: { keys: Awaited<ReturnType<Keys>>; until: number } | null = null;
/** As chaves públicas com que o Google assina. Mudam de tempos em tempos. */
export const googleKeys: Keys = async () => {
  if (cached && cached.until > Date.now()) return cached.keys;
  const res = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!res.ok) throw new Error(`Chaves do Google: ${res.status}`);
  const { keys } = (await res.json()) as { keys: Awaited<ReturnType<Keys>> };
  cached = { keys, until: Date.now() + 3_600_000 };
  return keys;
};

const JWT = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const part = (text: string): Record<string, unknown> => JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));

/** Quem entrou, segundo o Google. Recusa o que não foi assinado por ele, para este app e para este pedido. */
export async function googleSub(token: unknown, verifier: unknown, clientId: string, keys: Keys, now: Date): Promise<string> {
  const refused = new Refused('google_failed', 401);
  if (typeof token !== 'string' || token.length > 8000 || !JWT.test(token)) throw refused;
  if (typeof verifier !== 'string' || !/^[0-9a-f]{64}$/.test(verifier) || clientId === '') throw refused;
  const [head, body, signature] = token.split('.');
  let header, claims;
  try {
    header = part(head);
    claims = part(body);
  } catch {
    throw refused;
  }
  const jwk = header.alg === 'RS256' ? (await keys()).find((k) => k.kid === header.kid) : undefined;
  if (!jwk) throw refused;
  const signed = verify('RSA-SHA256', Buffer.from(`${head}.${body}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(signature, 'base64url'));
  const seconds = now.getTime() / 1000;
  if (
    !signed || claims.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss as string) ||
    typeof claims.exp !== 'number' || claims.exp < seconds || claims.nonce !== sha256(verifier) ||
    typeof claims.sub !== 'string' || claims.sub === '' || claims.sub.length > 255
  ) throw refused;
  return claims.sub;
}

/** O navegador pode não deixar uma página abrir o aplicativo sozinha. Nesse caso, a pessoa toca no botão. */
const appPage = (link: string) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Voltar para o Corre Aí</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;justify-content:center;gap:24px;padding:24px;box-sizing:border-box;font:18px/1.5 sans-serif;background:#EDF3FF;color:#0A1B4D}
a{background:#1450F5;color:#fff;text-align:center;text-decoration:none;font-weight:600;padding:14px 20px;border-radius:28px}</style>
<p>Para terminar, volte para o aplicativo.</p><a href="${link}">Voltar para o Corre Aí</a>
<script>location.href=document.querySelector('a').href</script></html>`;

/** O Google manda a resposta para cá, e daqui ela volta para o aplicativo ou para o site. Sozinha, ela não abre conta nenhuma. */
export async function googleReturn(req: Request): Promise<Response> {
  const form = req.method === 'POST' ? new URLSearchParams((await req.text()).slice(0, 20_000)) : new URLSearchParams();
  const token = form.get('id_token') ?? '';
  const answer = JWT.test(token) ? `token=${token}` : 'erro=1';
  // Depois do #, o navegador não envia para nenhum servidor.
  const headers = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' };
  if (form.get('state') === 'app') {
    return new Response(appPage(`${APP_SCHEME}://entrar?${answer}`), { headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
  }
  return new Response(null, { status: 303, headers: { ...headers, location: `/entrar#${answer}` } });
}

const exists = async (query: Query, key: string | null) =>
  key !== null && (await query('SELECT 1 FROM sync_accounts WHERE key_hash = $1', [key])).rows.length > 0;
const newCode = () => codeFromBytes(randomBytes(CODE_LENGTH));

/** O que há em uma conta, para decidir qual fica quando duas se juntam. */
async function usage(query: Query, key: string): Promise<{ used: boolean; profile: boolean; google: boolean }> {
  const { rows } = await query(
    `SELECT EXISTS (SELECT 1 FROM sync_runs WHERE key_hash = $1 AND NOT deleted) AS runs,
       EXISTS (SELECT 1 FROM profiles WHERE key_hash = $1) AS profile, EXISTS (SELECT 1 FROM google_accounts WHERE key_hash = $1) AS google`,
    [key],
  );
  const { runs, profile, google } = rows[0];
  return { used: runs === true || profile === true, profile: profile === true, google: google === true };
}

/** Leva as corridas e os códigos de uma conta para a outra. Os aparelhos da antiga continuam funcionando sem perceber. */
async function absorb(query: Query, from: string, to: string): Promise<void> {
  await query(
    `INSERT INTO sync_runs (key_hash, id, updated_at, deleted, run, track)
     SELECT $2, id, updated_at, deleted, run, track FROM sync_runs WHERE key_hash = $1
     ON CONFLICT (key_hash, id) DO UPDATE SET track = COALESCE(sync_runs.track, excluded.track) WHERE NOT sync_runs.deleted`,
    [from, to],
  );
  await query('UPDATE sync_aliases SET key_hash = $2 WHERE key_hash = $1', [from, to]);
  await query('INSERT INTO sync_aliases (code_hash, key_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING', [from, to]);
}

/** `code` é o que o aparelho passa a usar; null quando ele já está na conta certa. */
export type Entered = { code: string | null };

async function enter(req: Request, query: Query, clientId: string, keys: Keys, now: Date): Promise<Entered> {
  const body = (await readJson(req)) as { token?: unknown; verifier?: unknown; join?: unknown } | null | undefined;
  const sub = await googleSub(body?.token, body?.verifier, clientId, keys, now);
  const sent = await accountKey(req, query);
  const mine = (await exists(query, sent)) ? sent : null;

  const owner = async () => (await query('SELECT key_hash FROM google_accounts WHERE sub = $1', [sub])).rows[0]?.key_hash as string | undefined;
  let account = await owner();
  if (!account && mine) {
    // Este aparelho já tem conta: ela passa a abrir também com o Google.
    await query('INSERT INTO google_accounts (sub, key_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING', [sub, mine]);
    account = await owner();
    if (!account) throw new Refused('other_google');
  }
  if (!account) {
    const code = newCode();
    await query('INSERT INTO sync_accounts (key_hash) VALUES ($1)', [hashCode(code)]);
    await query('INSERT INTO google_accounts (sub, key_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING', [sub, hashCode(code)]);
    account = await owner();
    if (account === hashCode(code)) return { code };
    // Entrou em dois aparelhos ao mesmo tempo: fica a conta que chegou antes.
    await query('DELETE FROM sync_accounts WHERE key_hash = $1', [hashCode(code)]);
    if (!account) throw new Refused('google_failed', 401);
  }
  if (account === mine) return { code: null };
  if (mine) {
    const [here, there] = await Promise.all([usage(query, mine), usage(query, account)]);
    // As corridas de uma conta vão para a outra: só com o sim da pessoa. Conta vazia não tem o que juntar.
    if (here.used && there.used && body?.join !== true) throw new Refused('other_account');
    // Fica a conta que tem perfil, para ninguém perder os amigos. Se as duas têm, vale a do Google.
    if (here.used && !there.profile && !here.google) {
      await absorb(query, account, mine);
      await query('INSERT INTO google_accounts (sub, key_hash) VALUES ($1, $2) ON CONFLICT (sub) DO UPDATE SET key_hash = excluded.key_hash', [sub, mine]);
      await query('DELETE FROM sync_accounts WHERE key_hash = $1', [account]);
      return { code: null };
    }
    if (!here.used && !here.google) await query('DELETE FROM sync_accounts WHERE key_hash = $1', [mine]);
  }
  const code = newCode();
  await query('INSERT INTO sync_aliases (code_hash, key_hash) VALUES ($1, $2)', [hashCode(code), account]);
  return { code };
}

export async function handleEnter(req: Request, query: Query, clientId: string, keys: Keys = googleKeys, now = new Date()): Promise<Response> {
  try {
    if (req.method === 'POST') return Response.json(await enter(req, query, clientId, keys, now));
    if (req.method !== 'DELETE') return fail(405, 'method_not_allowed');
    const key = await accountKey(req, query);
    if (!key) return fail(401, 'invalid_code');
    await query('DELETE FROM google_accounts WHERE key_hash = $1', [key]);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Refused) return fail(error.status, error.code);
    throw error;
  }
}
