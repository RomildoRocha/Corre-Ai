import { fail, isUuid, Refused, type Query } from './http';

/** O app manda 400 por 400, que fica bem abaixo disso. */
const MAX_BYTES = 200_000;

/** O que o rosto da pessoa mostra, para juntar à consulta de um perfil `p`: a foto e a moldura da Elite. */
export const PHOTO = '(SELECT x.id FROM profile_photos x WHERE x.profile_id = p.id) AS photo, p.photo_visibility, p.elite';

/** Null tira a foto. Só entra JPEG, que é o que o app gera. */
export async function setPhoto(value: unknown, id: string, query: Query): Promise<void> {
  if (value === null) return void (await query('DELETE FROM profile_photos WHERE profile_id = $1', [id]));
  if (typeof value !== 'string' || value.length > MAX_BYTES * 1.4) throw new Refused('bad_photo', 400);
  const image = Buffer.from(value, 'base64');
  const jpeg = image.length > 100 && image.length <= MAX_BYTES && image.readUIntBE(0, 3) === 0xffd8ff && image.readUInt16BE(image.length - 2) === 0xffd9;
  if (!jpeg) throw new Refused('bad_photo', 400);
  await query(
    `INSERT INTO profile_photos (profile_id, image) VALUES ($1, $2)
     ON CONFLICT (profile_id) DO UPDATE SET image = excluded.image, id = gen_random_uuid(), created_at = now()`,
    [id, image],
  );
}

/** Troca o endereço da foto: quem deixou de poder vê-la não abre mais pelo antigo. */
export const movePhoto = (ids: string[], query: Query) => query('UPDATE profile_photos SET id = gen_random_uuid() WHERE profile_id = ANY($1::uuid[])', [ids]);

/** O endereço sorteado é a permissão: só recebe quem pode ver a foto. */
export async function servePhoto(id: string | undefined, query: Query): Promise<Response> {
  if (!isUuid(id)) return fail(404, 'not_found');
  const { rows } = await query('SELECT image FROM profile_photos WHERE id = $1', [id]);
  if (rows.length === 0) return fail(404, 'not_found');
  return new Response(new Uint8Array(rows[0].image as Uint8Array), {
    headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=86400' },
  });
}
