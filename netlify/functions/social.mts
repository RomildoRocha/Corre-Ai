import { getDatabase } from '@netlify/database';
import type { Config } from '@netlify/functions';

import { handleSocial } from '../../server/social';

const db = getDatabase();

export default async (req: Request) => {
  try {
    return await handleSocial(req, (text, params) => db.pool.query(text, params));
  } catch (error) {
    console.error('Falha em amigos e competições', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
};

export const config: Config = {
  path: '/api/social',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 100 },
};
