#!/usr/bin/env bash
# Para el Tomcat que arrancó start. La base de datos no se para: es compartida y ya estaba desplegada.
set -euo pipefail
# shellcheck source=scripts/lib/comun.sh
source "$(dirname "$0")/lib/comun.sh"

if back_propio_vivo; then
    pid=$(cat "$back_pid")
    kill "$pid"
    for ((i = 0; i < 30; i++)); do
        back_propio_vivo || break
        sleep 1
    done
    if back_propio_vivo; then
        echo "Tomcat no se ha parado en 30 s: se fuerza"
        kill -9 "$pid"
    fi
    echo "App parada"
elif puerto_ocupado "$back_port"; then
    echo "El puerto $back_port lo usa un proceso que no ha arrancado start (¿el Tomcat de NetBeans?): no se para" >&2
    exit 1
else
    echo "La app no estaba arrancada"
fi
rm -f "$back_pid"
