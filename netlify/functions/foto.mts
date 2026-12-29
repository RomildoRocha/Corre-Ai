import { getDatabase } from '@netlify/database';
import type { Config, Context } from '@netlify/functions';

import { fail } from '../../server/http';
import { servePhoto } from '../../server/photo';

const db = getDatabase();

export default async (_req: Request, context: Context) => {
  try {
    return await servePhoto(context.params.id, (text, params) => db.pool.query(text, params));
  } catch (error) {
    console.error('Falha ao abrir a foto', error);
    return fail(500, 'server_error');
  }
};

export const config: Config = {
  path: '/api/foto/:id',
  method: 'GET',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 300 },
};
