import { getDatabase } from '@netlify/database';
import type { Config } from '@netlify/functions';

import type { Query } from '../../server/http';
import { serveSupport } from '../../server/support';

const db = getDatabase();
const query: Query = (text, params) => db.pool.query(text, params);

export default async (req: Request) => {
  try {
    return await serveSupport(req, query);
  } catch (error) {
    console.error('Falha na página de apoio', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
};

export const config: Config = {
  path: '/api/apoio',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 60 },
};
