import { getDatabase } from '@netlify/database';
import type { Config } from '@netlify/functions';

import { googleReturn, handleEnter } from '../../server/google';
import { GOOGLE_CLIENT_ID } from '../../src/lib/google-login';

const db = getDatabase();

export default async (req: Request) => {
  try {
    if (!new URL(req.url).pathname.endsWith('/entrar')) return await googleReturn(req);
    return await handleEnter(req, (text, params) => db.pool.query(text, params), GOOGLE_CLIENT_ID);
  } catch (error) {
    console.error('Falha ao entrar com o Google', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
};

export const config: Config = {
  path: ['/api/google', '/api/google/entrar'],
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 30 },
};
