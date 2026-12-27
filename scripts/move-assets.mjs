// O Expo exporta as fontes para dist/assets/node_modules, e a Netlify pode deixar
// de publicar pastas com esse nome. Renomeia a pasta e atualiza os endereços.
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const from = 'assets/node_modules';
const to = 'assets/vendor';

if (existsSync(join('dist', from))) {
  renameSync(join('dist', from), join('dist', to));
  for (const file of readdirSync('dist', { recursive: true })) {
    if (!/\.(js|css|html)$/.test(file)) continue;
    const path = join('dist', file);
    const text = readFileSync(path, 'utf8');
    if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
  }
}
