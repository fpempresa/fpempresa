#!/usr/bin/env bash
# Tests e2e y de integración, con guion. Necesita la app arrancada: no la arranca.
set -euo pipefail
# shellcheck source=scripts/lib/comun.sh
source "$(dirname "$0")/lib/comun.sh"

exigir_app_arrancada
# Se pasan los dos aunque falle el primero. Crean datos en la base de datos y no los borran.
fallos=0
(playwright_en test-api) || fallos=1
(playwright_en test-e2e) || fallos=1
exit "$fallos"
