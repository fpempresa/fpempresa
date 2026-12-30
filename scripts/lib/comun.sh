# shellcheck shell=bash
# Código común de los scripts que lanza el justfile. Se carga con `source`, no se ejecuta.
# Las variables (back_port, db_port...) las exporta el justfile (`set export`).

: "${back_port:?Lanza el script con just, que exporta las variables}"
: "${db_port:?Lanza el script con just, que exporta las variables}"

# Datos de los servicios. No hay front aparte: las apps de AngularJS las sirve el mismo Tomcat.
back_url="http://localhost:${back_port}/fpempresa/"
db_url="jdbc:mysql://localhost:${db_port}/fpempresa"
db_user="fpempresa"
db_password="fpempresa"

# La base de datos ya está desplegada en este contenedor: se reutiliza, nunca se crea ni se borra.
db_contenedor="${DB_CONTAINER:-database-fpempresa-pruebas}"

# Herramientas de la máquina: el JDK 7 y el Tomcat 7, los mismos que usa NetBeans.
raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
jdk_home="${JDK7_HOME:-/opt/java/jdk1.7.0_79}"
tomcat_home="${TOMCAT7_HOME:-/opt/tomcat/apache-tomcat-7.0.91}"

# Elige ../private/config.properties.<entorno>. Se exporta porque lo lee build.xml.
export APP_ENVIRONMENT="${APP_ENVIRONMENT:-PRUEBAS}"

# Carpeta de trabajo propia del Tomcat (CATALINA_BASE), para no tocar la configuración del de NetBeans.
tomcat_base="$raiz/.run/tomcat"
back_log="$raiz/.run/back.log"
back_pid="$raiz/.run/back.pid"

exigir_herramientas() {
    [ -x "$jdk_home/bin/javac" ] || { echo "No hay un JDK 7 en $jdk_home: pon JDK7_HOME en el .env" >&2; exit 1; }
    [ -f "$tomcat_home/bin/catalina.sh" ] || { echo "No hay un Tomcat 7 en $tomcat_home: pon TOMCAT7_HOME en el .env" >&2; exit 1; }
}

# Lanza el Ant del repositorio con lo que normalmente pone NetBeans.
ant_proyecto() {
    env -u CLASSPATH JAVA_HOME="$jdk_home" ANT_HOME="$raiz/ant" ANT_OPTS="-Xmx1g -XX:MaxPermSize=256m" \
        "$raiz/ant/bin/ant" -noinput -f "$raiz/build.xml" \
        -Dj2ee.server.home="$tomcat_home" \
        -Dlibs.CopyLibs.classpath="$raiz/ant/lib/org-netbeans-modules-java-j2seproject-copylibstask.jar" \
        "$@"
}

# Sale con 0 si está vivo el Tomcat que arrancó start (y no otro proceso que haya heredado su pid).
back_propio_vivo() {
    local pid
    [ -f "$back_pid" ] && pid=$(cat "$back_pid") && [ -n "$pid" ] \
        && tr '\0' '\n' 2>/dev/null <"/proc/$pid/cmdline" | grep -qxF -- "-Dcatalina.base=$tomcat_base"
}

# Pasa los tests de Playwright de la carpeta $1 (con los argumentos que sigan) contra la app arrancada.
playwright_en() {
    cd "$raiz/$1"; shift
    [ -d node_modules ] || npm ci
    BASE_URL="$back_url" npx playwright test "$@"
}

# Sale con 0 si alguien escucha en el puerto $1.
# Con `ss` si está y funciona; si no (Git Bash en Windows no lo tiene), intenta conectarse con /dev/tcp de bash.
puerto_ocupado() {
    local salida
    if salida=$(ss -Hltn "sport = :$1" 2>/dev/null); then
        [ -n "$salida" ]
    else
        (exec 3<>"/dev/tcp/localhost/$1") 2>/dev/null
    fi
}

# Sale del script con error si la app no está arrancada.
exigir_app_arrancada() {
    puerto_ocupado "$back_port" || { echo "La app no está arrancada: lanza antes start" >&2; exit 1; }
}

# Para los scripts que aún no tienen código: falla, para que una receta vacía nunca parezca que pasa.
sin_implementar() {
    echo "ERROR: $(basename "$0") no está implementado" >&2
    exit 1
}

# JSON de los servicios, en una línea: es el formato del contrato, no se cambia.
# Recibe `running` (true o false) de back y db.
servicios_json() {
    printf '{"services":{"back":{"url":"%s","running":%s},"db":{"url":"%s","user":"%s","password":"%s","running":%s}}}\n' \
        "$back_url" "$1" "$db_url" "$db_user" "$db_password" "$2"
}
