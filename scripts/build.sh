#!/usr/bin/env bash
# Compila ix3 y la app con Ant: deja la app desplegable en build/web y el WAR en dist/fpempresa.war.
set -euo pipefail
# shellcheck source=scripts/lib/comun.sh
source "$(dirname "$0")/lib/comun.sh"

exigir_herramientas
config="$raiz/../private/config.properties.$APP_ENVIRONMENT"
[ -f "$config" ] || { echo "No existe $config: revisa APP_ENVIRONMENT" >&2; exit 1; }

# Ant solo copia la configuración si es más nueva: se borra para que un cambio de entorno siempre tenga efecto.
rm -f "$raiz/build/web/WEB-INF/classes/config.properties"
ant_proyecto dist

if back_propio_vivo; then
    echo "La app está arrancada con la versión anterior: lanza stop y start para usar la nueva"
fi
