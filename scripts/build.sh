#!/usr/bin/env bash
# Збирає сайти з web/Index.html:
#   dist/prod/  - робочий сайт магазинів (jysk-rolovi-igry.netlify.app)
#   dist/demo/  - англійська демоверсія (jysk-roleplay-demo.netlify.app)
# і zip-архіви для перетягування в Netlify → Deploys.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/prod dist/demo
{ cat netlify/prod/head.html; cat web/Index.html; printf '\n</body>\n</html>\n'; } > dist/prod/index.html
for f in manifest.webmanifest apple-touch-icon.png favicon.png icon-192.png icon-512.png; do
  [ -f "netlify/prod/$f" ] && cp "netlify/prod/$f" dist/prod/ || echo "УВАГА: немає netlify/prod/$f (завантажте з Netlify і покладіть у netlify/prod/)"
done
{ cat netlify/demo/head.html; cat web/Index.html; printf '\n</body>\n</html>\n'; } > dist/demo/index.html
cp netlify/demo/{about.html,comma-en.png,icon-192.png,icon-512.png,apple-touch-icon.png,favicon.png,manifest.webmanifest,robots.txt,_headers} dist/demo/
(cd dist/prod && zip -q -r ../prod.zip .) ; (cd dist/demo && zip -q -r ../demo.zip .)
echo "Готово: dist/prod.zip, dist/demo.zip"
