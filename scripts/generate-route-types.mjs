// Gera .expo/types/router.d.ts (rotas tipadas do Expo Router) sem subir o servidor de desenvolvimento.
// O `expo start` faz o mesmo; aqui serve para o typecheck da pipeline.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.expo', 'types');
process.env.EXPO_ROUTER_APP_ROOT = join(root, 'src', 'app');
mkdirSync(outDir, { recursive: true });

const fromExpo = createRequire(
  createRequire(join(root, 'package.json')).resolve('expo/package.json'),
);
const fromCli = createRequire(fromExpo.resolve('@expo/cli/package.json'));
fromCli('@expo/router-server/build/typed-routes').regenerateDeclarations(outDir, {});
