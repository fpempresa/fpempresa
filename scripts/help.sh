#!/usr/bin/env bash
# Explica el proyecto y las recetas (es lo que sale con `just` a secas).
set -euo pipefail
# shellcheck source=scripts/lib/comun.sh
source "$(dirname "$0")/lib/comun.sh"

cat <<'TXT'
EmpleaFP: la app se despliega en el Tomcat 7 de esta máquina y usa la base de datos MySQL que ya está en Docker.
Lo normal: just build && just start    (para usar código nuevo: just stop build start)

Fichero .env (opcional, en la raíz; no se sube a git)
  BACK_PORT        Puerto de la app.              Por defecto 7080.
  DB_PORT          Puerto de la BD.               Por defecto 3306.
  DB_CONTAINER     Contenedor de la BD.           Por defecto database-fpempresa-pruebas.
  APP_ENVIRONMENT  ../private/config.properties.* Por defecto PRUEBAS.
  JDK7_HOME        JDK 7.                         Por defecto /opt/java/jdk1.7.0_79.
  TOMCAT7_HOME     Tomcat 7.                      Por defecto /opt/tomcat/apache-tomcat-7.0.91.
Si no existe el .env, o falta una variable, se usa su valor por defecto.
TXT
echo "Valores actuales: BACK_PORT=$back_port  DB_PORT=$db_port  APP_ENVIRONMENT=$APP_ENVIRONMENT  (.env: $([ -f .env ] && echo existe || echo no existe))"
just --list
