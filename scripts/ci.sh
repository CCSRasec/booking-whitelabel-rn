#!/usr/bin/env bash
# Pipeline completa, igual na máquina e no GitHub Actions. Sem serviços pagos e sem aparelho.
# Uso: scripts/ci.sh [--skip-export]
set -euo pipefail
cd "$(dirname "$0")/.."

BRANDS=(barbearia-norte studio-luz)

echo "==> Dependências (lockfile)"
npm ci --no-audit --no-fund

echo "==> Formatação"
npx prettier --check .

echo "==> Lint"
npx eslint . --max-warnings 0

echo "==> Rotas tipadas + typecheck"
node scripts/generate-route-types.mjs
npx tsc --noEmit

echo "==> Testes com cobertura"
npx jest --coverage --ci

if [[ "${1:-}" != "--skip-export" ]]; then
  for brand in "${BRANDS[@]}"; do
    echo "==> Config resolvida para $brand"
    APP_BRAND="$brand" npx expo config --type public --json > "dist-config-$brand.json"
    node -e '
      const [file, brand] = process.argv.slice(1);
      const cfg = require("./" + file);
      const expected = require("./brands/" + brand + "/brand.json");
      const ok = cfg.android.package === expected.android.package
        && cfg.ios.bundleIdentifier === expected.ios.bundleIdentifier
        && cfg.name === expected.displayName
        && cfg.extra.brand.id === brand;
      if (!ok) { console.error("config não bate com brands/" + brand); process.exit(1); }
      console.log(cfg.name + " → " + cfg.android.package);
    ' "dist-config-$brand.json" "$brand"
    rm "dist-config-$brand.json"

    echo "==> Bundle Android (Hermes) para $brand"
    APP_BRAND="$brand" npx expo export --platform android --output-dir "dist/$brand" --clear
  done
fi

echo "==> OK"
