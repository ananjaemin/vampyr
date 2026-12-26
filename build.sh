#!/bin/sh
# Builds the site into dist/. With --test-people it tests the people on the front page again first.
# SITE is its address, http://localhost:8080/vampyr if unset.
# Needs Blood, Node 24, clang and wasm-ld. On macOS: brew install llvm lld
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
brewed() { for v in "$1" "$1@22" "$1@21" "$1@20"; do [ -x "/opt/homebrew/opt/$v/bin/$2" ] && echo "/opt/homebrew/opt/$v/bin/$2" && return; done; command -v "$2"; }
mkdir -p web/build
BLOOD_CC="${BLOOD_CC:-$(brewed llvm clang)}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-$(brewed lld wasm-ld)}" \
  blood build vampyr_wasm --emit cdylib --target wasm32-unknown-unknown -o web/build/vampyr.wasm
blood build vampyr_cli -o web/build/vampyr_cli
if [ "${1:-}" = "--test-people" ]; then node web/patients.mjs; fi
node web/build.mjs
web/build/vampyr_cli dist
chmod 644 dist/*.png dist/*.svg dist/*.ico
