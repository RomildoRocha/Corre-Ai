import { getDatabase } from '@netlify/database';
import type { Config, Context } from '@netlify/functions';

import type { Query } from '../../server/http';
import { deliver, webPushSender } from '../../server/push';
import { handleSocial } from '../../server/social';

const db = getDatabase();
const query: Query = (text, params) => db.pool.query(text, params);

export default async (req: Request, context: Context) => {
  try {
    const { response, notes } = await handleSocial(req, query);
    // A resposta não espera pelas notificações.
    if (notes.length > 0) {
      context.waitUntil(
        webPushSender(query)
          .then((send) => deliver(notes, query, send))
          .catch((error) => console.error('Falha ao notificar', error)),
      );
    }
    return response;
  } catch (error) {
    console.error('Falha em amigos e competições', error);
    return Response.json({ error: 'server_error' }, { status: 500 });
  }
};

export const config: Config = {
  path: '/api/social',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 100 },
};
