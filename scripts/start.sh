#!/usr/bin/env bash
# Arranca la app en el Tomcat de la máquina, en segundo plano (log en .run/back.log); vuelve cuando responde.
set -euo pipefail
# shellcheck source=scripts/lib/comun.sh
source "$(dirname "$0")/lib/comun.sh"

exigir_herramientas

if back_propio_vivo; then
    echo "La app ya está arrancada: $back_url"
    exit 0
fi
if puerto_ocupado "$back_port"; then
    echo "El puerto $back_port lo usa otro proceso (¿el Tomcat de NetBeans?): páralo o cambia BACK_PORT en el .env" >&2
    exit 1
fi
[ -f "$raiz/build/web/WEB-INF/classes/config.properties" ] || { echo "La app no está compilada: lanza antes build" >&2; exit 1; }

# Base de datos: se usa la que ya hay. Si su contenedor está parado, se arranca.
if ! puerto_ocupado "$db_port"; then
    echo "Arrancando la base de datos ($db_contenedor)..."
    docker start "$db_contenedor" >/dev/null
fi
db_responde() { (exec 3<>"/dev/tcp/127.0.0.1/$db_port" && read -r -t 2 -n 1 -u 3) 2>/dev/null; }
for ((i = 0; ; i++)); do
    db_responde && break
    [ "$i" -lt 60 ] || { echo "La base de datos no responde en el puerto $db_port" >&2; exit 1; }
    sleep 1
done

# Carpeta de trabajo del Tomcat. Los logs de la app quedan en .run/tomcat/logs.
mkdir -p "$tomcat_base"/{conf/Catalina/localhost,logs,temp,webapps,work}
cp "$tomcat_home"/conf/{web.xml,context.xml,catalina.properties,logging.properties} "$tomcat_base/conf/"
cp "$raiz/scripts/lib/tomcat-server.xml" "$tomcat_base/conf/server.xml"
# El mismo context.xml de la app, pero apuntando a build/web y con el puerto de la base de datos.
sed -e "s|path=\"/fpempresa\"|docBase=\"$raiz/build/web\"|" -e "s|localhost:3306|localhost:$db_port|" \
    "$raiz/web/META-INF/context.xml" >"$tomcat_base/conf/Catalina/localhost/fpempresa.xml"

echo "Arrancando Tomcat..."
env -u CLASSPATH -u JRE_HOME -u VIRTUAL_HOST JAVA_HOME="$jdk_home" CATALINA_HOME="$tomcat_home" CATALINA_BASE="$tomcat_base" \
    CATALINA_OPTS="-XX:MaxPermSize=600m -Dback.port=$back_port" \
    setsid "$tomcat_home/bin/catalina.sh" run >"$back_log" 2>&1 </dev/null &
echo $! >"$back_pid"
pid=$!

for ((i = 0; i < 180; i++)); do
    if curl -fs -o /dev/null --max-time 5 "${back_url}site/index.html"; then
        echo "App arrancada: $back_url"
        exit 0
    fi
    kill -0 "$pid" 2>/dev/null || break
    # Tomcat sigue vivo aunque la app no haya podido arrancar.
    if grep -q 'Server startup in' "$back_log" && ! curl -fs -o /dev/null --max-time 30 "${back_url}site/index.html"; then break; fi
    sleep 1
done
echo "La app no ha arrancado. Final de $back_log (más detalle en .run/tomcat/logs):" >&2
tail -n 30 "$back_log" >&2
kill "$pid" 2>/dev/null || true
rm -f "$back_pid"
exit 1
