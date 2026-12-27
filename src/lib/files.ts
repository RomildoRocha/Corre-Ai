/** Salvar e abrir arquivos só existe na versão web, por enquanto. */
export const canUseFiles = false;
export function downloadText(_name: string, _text: string): void {}
export async function pickText(): Promise<string | null> {
  return null;
}
