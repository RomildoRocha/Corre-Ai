import { getDatabase } from '@netlify/database';
import type { Config } from '@netlify/functions';

import { finishedGroupNotes } from '../../server/groups';
import type { Query } from '../../server/http';
import { deliver, webPushSender } from '../../server/push';
import { finishedNotes } from '../../server/results';

const db = getDatabase();
const query: Query = (text, params) => db.pool.query(text, params);

export default async () => {
  const now = new Date();
  const notes = [...(await finishedNotes(query, now)), ...(await finishedGroupNotes(query, now))];
  if (notes.length > 0) await deliver(notes, query, await webPushSender(query));
};

export const config: Config = {
  schedule: '8 12 * * *', // 9h08 em Brasília (UTC-3); as competições terminam à meia-noite
};
