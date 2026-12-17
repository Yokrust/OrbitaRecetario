#!/bin/sh
# Copia las fotos que publica la sesión de diseño (design/fotos/*.png, 4:5) a
# public/fotos/<slug>.jpg, que es lo que espera foto_url del seed.
# Reduce a 800 px de ancho y JPEG 72 % (≈60 KB por foto) para la tablet y la caché offline.
#   sh scripts/fotos.sh
set -e
cd "$(dirname "$0")/.."
ORIGEN=../design/fotos
DESTINO=public/fotos
mkdir -p "$DESTINO"

# Nombres de archivo de diseño que no coinciden con el slug de la receta.
slug_de() {
  case "$1" in
    espresso-tonico) echo espresso-tonic ;;
    *) echo "$1" ;;
  esac
}

for png in "$ORIGEN"/*.png; do
  [ -e "$png" ] || continue
  nombre=$(basename "$png" .png)
  slug=$(slug_de "$nombre")
  # Solo las que corresponden a una receta del seed.
  if ! grep -q "\"slug\": \"$slug\"" ../shared/seed/recetas.json; then
    echo "· $nombre.png no corresponde a ninguna receta del seed, se omite"
    continue
  fi
  sips -s format jpeg -s formatOptions 72 --resampleWidth 800 "$png" --out "$DESTINO/$slug.jpg" >/dev/null
  echo "✓ $slug.jpg"
done
