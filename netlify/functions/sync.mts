import { getDatabase } from '@netlify/database';
import type { Config, Context } from '@netlify/functions';

import { handleSync } from '../../server/sync';

const db = getDatabase();

export default async (req: Request, context: Context) => {
  try {
    return await handleSync(req, context.params.id, (text, params) => db.pool.query(text, params));
  } catch (error) {
    console.error('Falha na sincronização', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
};

export const config: Config = {
  path: ['/api/sync', '/api/sync/track/:id'],
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 200 },
};
