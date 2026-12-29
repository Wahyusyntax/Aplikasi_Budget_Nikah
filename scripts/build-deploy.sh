#!/usr/bin/env bash
# ============================================================
# Budget Nikah — build frontend + susun paket deploy + zip.
#
#   ./scripts/build-deploy.sh            # build + paket + zip
#   ./scripts/build-deploy.sh --no-build # pakai hasil build yang sudah ada
#
# Hasil: deploy/budget-nikah/  dan  deploy/budget-nikah.zip
# Isi zip = susunan "datar": seluruhnya diupload ke public_html.
# TIDAK ikut terbawa: node_modules, .devdb, config/config.local.php,
# frontend/dist, screenshots, tests.
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD=1
[ "${1:-}" = "--no-build" ] && BUILD=0

FRONTEND="$ROOT/frontend"
PUBLIC="$ROOT/backend/public"
PKG="$ROOT/deploy/budget-nikah"
ZIP="$ROOT/deploy/budget-nikah.zip"

say() { printf '\n\033[1m== %s\033[0m\n' "$1"; }

# 1) Build React -------------------------------------------------
if [ "$BUILD" = "1" ]; then
  say "Build frontend (vite)"
  if [ ! -d "$FRONTEND/node_modules" ]; then
    ( cd "$FRONTEND" && npm install )
  fi
  ( cd "$FRONTEND" && npm run build )
fi

if [ ! -f "$FRONTEND/dist/index.html" ]; then
  echo "GAGAL: frontend/dist belum ada. Jalankan tanpa --no-build." >&2
  exit 1
fi

# 2) Salin hasil build ke backend/public --------------------------
say "Sinkron backend/public dengan frontend/dist"
rm -rf "$PUBLIC/assets"
cp -R "$FRONTEND/dist/assets" "$PUBLIC/assets"
cp "$FRONTEND/dist/index.html" "$PUBLIC/index.html"
[ -f "$FRONTEND/dist/favicon.svg" ] && cp "$FRONTEND/dist/favicon.svg" "$PUBLIC/favicon.svg"
echo "index.html  -> $(grep -o 'index-[A-Za-z0-9_-]*\.js' "$PUBLIC/index.html" | head -1)"
echo "assets      -> $(ls "$PUBLIC/assets" | tr '\n' ' ')"

# 3) Susun paket datar --------------------------------------------
say "Susun paket deploy (datar, siap ke public_html)"
rm -rf "$PKG"
mkdir -p "$PKG"

# 3a. isi public/ sebagai akar document root
cp "$PUBLIC/index.php"   "$PKG/"
cp "$PUBLIC/index.html"  "$PKG/"
cp "$PUBLIC/.htaccess"   "$PKG/"
cp -R "$PUBLIC/assets"   "$PKG/assets"
[ -f "$PUBLIC/favicon.svg" ] && cp "$PUBLIC/favicon.svg" "$PKG/"

# 3b. kode backend diletakkan di samping index.php
cp -R "$ROOT/backend/src"    "$PKG/src"
cp -R "$ROOT/backend/config" "$PKG/config"
cp -R "$ROOT/backend/bin"    "$PKG/bin"

# 3c. buang file yang tidak boleh ikut
rm -f  "$PKG/config/config.local.php"          # kredensial DB lokal
find "$PKG" -name '.DS_Store' -delete
find "$PKG" -name '__pycache__' -type d -prune -exec rm -rf {} +

# 3d. pengingat konfigurasi di akar paket
cat > "$PKG/CARA-INSTALL.txt" <<'TXT'
Budget Nikah — langkah singkat

1. Buat database + user MySQL di panel hosting (Hostinger: Databases → MySQL).
   Nama DB biasanya berprefix user, contoh: u123456789_budget_nikah.
2. Edit config/config.local.php, isi name / user / pass DB, dan set
   session.secure => true bila situs sudah HTTPS.
3. Buat tabel:
   - via phpMyAdmin: import config/schema.sql, ATAU
   - via SSH:        php bin/install.php --demo
4. Upload SELURUH isi folder ini ke public_html (index.php harus berada di
   public_html/index.php, bukan di subfolder).
5. Buka situs, daftar akun baru. Template kategori, item, dan checklist
   otomatis dibuat saat akun pertama kali dibuat.
TXT

# 4) Zip -----------------------------------------------------------
say "Kemas zip"
rm -f "$ZIP"
( cd "$ROOT/deploy" && zip -qr "$(basename "$ZIP")" "budget-nikah" )

echo
echo "Paket : $PKG"
echo "Zip   : $ZIP ($(du -h "$ZIP" | cut -f1 | tr -d ' ') · $(unzip -l "$ZIP" | tail -1 | awk '{print $2}') file)"
echo
echo "Isi paket:"
( cd "$PKG" && find . -maxdepth 1 -mindepth 1 | sort | sed 's|^\./|  |' )
echo
echo "Cek cepat (tidak boleh ada hasil):"
echo "  config.local.php : $(find "$PKG" -name 'config.local.php' | wc -l | tr -d ' ')"
echo "  node_modules     : $(find "$PKG" -name 'node_modules' | wc -l | tr -d ' ')"
echo "  .devdb           : $(find "$PKG" -name '.devdb' | wc -l | tr -d ' ')"
