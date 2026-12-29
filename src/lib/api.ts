import { Platform } from 'react-native';

// Na web, a API fica no mesmo endereço do site.
const API = Platform.OS === 'web' ? '/api' : 'https://corre-ai-gdvc.netlify.app/api';

export const photoUrl = (id: string): string => `${API}/foto/${id}`;

/** `code` é o motivo que o servidor deu, ou "offline" quando não houve resposta que preste. */
export class ApiError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export async function api(syncCode: string | null, method: string, path: string, body?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers: { ...(syncCode && { authorization: `Bearer ${syncCode}` }), 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('offline');
  }
  // Uma página HTML no lugar do JSON quer dizer que não há servidor neste endereço.
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok || data === null) throw new ApiError(data?.error ?? 'offline');
  return data;
}
