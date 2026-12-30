import { getDatabase } from '@netlify/database';
import type { Config } from '@netlify/functions';

import { finishedGroupNotes } from '../../server/groups';
import type { Query } from '../../server/http';
import { leagueNotes } from '../../server/leagues';
import { cleanLive } from '../../server/live';
import { deliver, sender } from '../../server/push';
import { finishedNotes, recordFinished } from '../../server/results';

const db = getDatabase();
const query: Query = (text, params) => db.pool.query(text, params);

export default async () => {
  const now = new Date();
  await cleanLive(query, now);
  await recordFinished(query, now);
  const notes = [...(await finishedNotes(query, now)), ...(await finishedGroupNotes(query, now)), ...(await leagueNotes(query, now))];
  if (notes.length > 0) await deliver(notes, query, await sender(query));
};

export const config: Config = {
  schedule: '8 12 * * *', // 9h08 em Brasília (UTC-3); as competições terminam à meia-noite
};
