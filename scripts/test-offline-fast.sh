#!/usr/bin/env bash
# Tests del código por sí solo, rápidos. No necesita la app arrancada.
set -euo pipefail
# shellcheck source=scripts/lib/comun.sh
source "$(dirname "$0")/lib/comun.sh"

exigir_herramientas
# Todos los *Test de test/ menos los de presentacion/, que necesitan la app arrancada.
fuentes=$(cd test && find . -name '*Test.java' -not -path '*/presentacion/*' | sed 's|^\./||' | sort)
[ -n "$fuentes" ] || { echo "No hay ningún test que pasar" >&2; exit 1; }

ant_proyecto -quiet -Djavac.includes="$(paste -sd, <<<"$fuentes")" compile-test-single

# Se lanza JUnit directamente: el Ant de NetBeans no admite una lista de tests, y sin encontrar ninguno acaba bien.
classpath="build/test/classes:build/web/WEB-INF/classes:build/web/WEB-INF/lib/*:$tomcat_home/lib/*:libtest/junit/*:libtest/hamcrest/*"
# shellcheck disable=SC2046
"$jdk_home/bin/java" -ea -cp "$classpath" org.junit.runner.JUnitCore $(sed -e 's|\.java$||' -e 's|/|.|g' <<<"$fuentes")
