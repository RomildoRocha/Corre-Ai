/// <reference types="node" />
import { getDatabase } from '@netlify/database';
import type { Config, Context } from '@netlify/functions';

import { fail, type Query } from '../../server/http';
import { deliver, webPushSender } from '../../server/push';
import { handleSocial, TEST_TAG } from '../../server/social';

const db = getDatabase();
const query: Query = (text, params) => db.pool.query(text, params);

export default async (req: Request, context: Context) => {
  try {
    const { response, notes } = await handleSocial(req, query, new Date(), process.env.ADMIN_HANDLE);
    // O teste espera, para dizer à pessoa se funcionou. O resto não segura a resposta.
    if (notes[0]?.tag === TEST_TAG) {
      const results = await deliver(notes, query, await webPushSender(query));
      if (results.includes('sent')) return response;
      return results.includes('failed') ? fail(502, 'push_failed') : fail(409, 'push_expired');
    }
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
