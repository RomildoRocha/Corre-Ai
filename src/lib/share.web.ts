export const siteUrl = () => window.location.origin;

/** O código faz a amizade valer na hora, sem pedido. */
export const inviteUrl = (handle: string, code: string) => `${siteUrl()}/convite/${handle}?c=${code}`;

export async function shareText(text: string): Promise<'shared' | 'copied'> {
  if (typeof navigator.share === 'function') {
    await navigator.share({ text });
    return 'shared';
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
