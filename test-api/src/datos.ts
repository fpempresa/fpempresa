import { randomInt } from 'node:crypto';
import { exigirPreparacion, leer } from './comprobar';
import { recordarContrasenya, type Entidad, type Respuesta, type Sesion } from './sesion';

/**
 * Altas y consultas para preparar los tests.
 *
 * De cada alta hay dos funciones: datosXxx, que da el cuerpo de la petición para enviarlo a mano (los ataques),
 * y crearXxx, que además lo envía, comprueba el 201 y devuelve la entidad creada.
 * Con "cambios" se sobrescribe cualquier campo.
 */
export type Cambios = Record<string, any>;

// ---------------------------------------------------------------- Valores

const inicio = Date.now().toString(36);
let contador = 0;

/** Un sufijo distinto en cada llamada y en cada ejecución. Solo tiene letras minúsculas y números. */
export function nuevoSufijo(): string {
  contador++;
  return `${inicio}${randomInt(36 ** 3).toString(36).padStart(3, '0')}x${contador}`;
}

/** Un correo que no usa nadie más. */
export function nuevoEmail(prefijo = 'usuario'): string {
  return `${prefijo}-${nuevoSufijo()}@example.com`;
}

/** Una contraseña válida (mayúscula, minúscula, número y símbolo) y distinta cada vez. */
export function nuevaContrasenya(): string {
  return `Aa1!${nuevoSufijo()}`;
}

const nifsUsados = new Set<number>();

/** Un NIF con su letra, distinto cada vez. */
export function nuevoNif(): string {
  let numero: number;
  do {
    numero = randomInt(10_000_000, 100_000_000);
  } while (nifsUsados.has(numero));
  nifsUsados.add(numero);
  return `${numero}${'TRWAGMYFPDXBNJZSQVHLCKE'[numero % 23]}`;
}

/** Una fecha del año de hace n años. La de este año es el 1 de enero, para que nunca sea futura. */
export function fechaHaceAnyos(anyos: number): string {
  const anyo = new Date().getFullYear() - anyos;
  return `${anyo}-${anyos === 0 ? '01-01' : '06-15'}T00:00:00.000Z`;
}

/** Sobrescribe los campos. En "contacto" y "direccion" se puede cambiar solo una parte. */
function combinar(datos: Cambios, cambios: Cambios): Cambios {
  const resultado = { ...datos, ...cambios };
  for (const componente of ['contacto', 'direccion']) {
    if (datos[componente] && cambios[componente]) {
      resultado[componente] = { ...datos[componente], ...cambios[componente] };
    }
  }
  return resultado;
}

// ---------------------------------------------------------------- Consultas y modificaciones

/**
 * Busca sin paginar y devuelve la lista de resultados.
 * El API tiene permisos distintos para buscar con y sin paginación: en algunas entidades un rol solo puede de una forma.
 */
export async function listar(sesion: Sesion, ruta: string, parametros: Cambios = {}): Promise<Entidad[]> {
  return exigirPreparacion(await sesion.get(ruta, parametros), 200);
}

/** Busca con paginación (la primera página, de 20) y devuelve solo la lista de resultados. */
export async function buscar(sesion: Sesion, ruta: string, parametros: Cambios = {}): Promise<Entidad[]> {
  const respuesta = await sesion.get(ruta, { $pagenumber: 0, $pagesize: 20, ...parametros });
  return exigirPreparacion(respuesta, 200).content;
}

/**
 * Lee la entidad entera, le cambia esos campos y la envía con un PUT a la misma ruta.
 * Devuelve la respuesta del PUT sin comprobarla, así que sirve para el ataque y para el uso legítimo.
 */
export async function modificar(sesion: Sesion, ruta: string, cambios: Cambios): Promise<Respuesta> {
  const entidad = await leer(sesion, ruta);
  return sesion.put(ruta, combinar(entidad, cambios));
}

// ---------------------------------------------------------------- Catálogos

export interface Catalogo {
  provincia: Entidad;
  municipio: Entidad;
  familia: Entidad;
  /** Los ciclos de la familia. El primero es DAW. */
  ciclos: Entidad[];
}

const ID_FAMILIA_INFORMATICA = 14;
const ID_CICLO_DAW = 196;

let catalogo: Catalogo | undefined;

/** La provincia, el municipio, la familia y los ciclos que usan las altas. Solo se piden la primera vez. */
export async function obtenerCatalogo(sesion: Sesion): Promise<Catalogo> {
  if (catalogo === undefined) {
    const lista = (entidad: string, parametros?: Cambios) => listar(sesion, `api/${sesion.rol}/${entidad}`, parametros);
    const elegir = (entidades: Entidad[], que: string, condicion: (entidad: Entidad) => boolean): Entidad => {
      const entidad = entidades.find(condicion);
      if (entidad === undefined) {
        throw new Error(`Falla la preparación del test: no se ha encontrado ${que}`);
      }
      return entidad;
    };

    const provincia = elegir(await lista('Provincia'), 'ninguna provincia', () => true);
    const municipios = await lista('Municipio', { 'provincia.idProvincia': provincia.idProvincia });
    const municipio = elegir(municipios, 'ningún municipio', () => true);
    const familia = elegir(await lista('Familia'), 'la familia de Informática', (f) => f.idFamilia === ID_FAMILIA_INFORMATICA);
    const ciclos = await lista('Ciclo', { 'familia.idFamilia': familia.idFamilia });
    const daw = elegir(ciclos, 'el ciclo DAW', (c) => c.idCiclo === ID_CICLO_DAW);
    catalogo = { provincia, municipio, familia, ciclos: [daw, ...ciclos.filter((c) => c !== daw)] };
  }
  return catalogo;
}

async function direccion(sesion: Sesion): Promise<Cambios> {
  const { municipio } = await obtenerCatalogo(sesion);
  return { datosDireccion: 'Calle de Prueba, 1', municipio: { idMunicipio: municipio.idMunicipio } };
}

async function crear(sesion: Sesion, entidad: string, datos: Cambios): Promise<Entidad> {
  return exigirPreparacion(await sesion.post(`api/${sesion.rol}/${entidad}`, datos), 201);
}

// ---------------------------------------------------------------- Altas que hace el administrador

export async function datosCentro(admin: Sesion, cambios: Cambios = {}): Promise<Cambios> {
  const sufijo = nuevoSufijo();
  return combinar(
    {
      nombre: `Centro ${sufijo}`,
      estadoCentro: 'PERTENECE_A_FPEMPRESA',
      direccion: await direccion(admin),
      contacto: { persona: 'Persona de Contacto', email: `centro-${sufijo}@example.com`, telefono: '960000000' },
    },
    cambios,
  );
}

export async function crearCentro(admin: Sesion, cambios: Cambios = {}): Promise<Entidad> {
  return crear(admin, 'Centro', await datosCentro(admin, cambios));
}

/** Una empresa sin centro. Para que sea de un centro: { centro: { idCentro } }. */
export async function datosEmpresa(admin: Sesion, cambios: Cambios = {}): Promise<Cambios> {
  const sufijo = nuevoSufijo();
  return combinar(
    {
      nombreComercial: `Empresa ${sufijo}`,
      razonSocial: `Empresa ${sufijo} S.L.`,
      direccion: await direccion(admin),
      contacto: { persona: 'Persona de Contacto', email: `empresa-${sufijo}@example.com`, telefono: '960000000' },
    },
    cambios,
  );
}

export async function crearEmpresa(admin: Sesion, cambios: Cambios = {}): Promise<Entidad> {
  return crear(admin, 'Empresa', await datosEmpresa(admin, cambios));
}

export type TipoUsuario = 'CENTRO' | 'EMPRESA' | 'TITULADO';

export function datosUsuario(tipoUsuario: TipoUsuario, cambios: Cambios = {}): Cambios {
  return combinar(
    {
      tipoUsuario,
      email: nuevoEmail(tipoUsuario.toLowerCase()),
      password: nuevaContrasenya(),
      nombre: 'Nombre',
      apellidos: 'Apellidos de Prueba',
      estadoUsuario: 'ACEPTADO',
      aceptarEnvioCorreos: false,
    },
    cambios,
  );
}

/** Crea un usuario y recuerda su contraseña, para poder usar después entrar(usuario). */
async function crearUsuario(admin: Sesion, tipoUsuario: TipoUsuario, cambios: Cambios): Promise<Entidad> {
  const datos = datosUsuario(tipoUsuario, cambios);
  const usuario = await crear(admin, 'Usuario', datos);
  recordarContrasenya(datos.email, datos.password);
  return usuario;
}

export async function crearProfesor(admin: Sesion, centro: Entidad, cambios: Cambios = {}): Promise<Entidad> {
  return crearUsuario(admin, 'CENTRO', { centro: { idCentro: centro.idCentro }, ...cambios });
}

export async function crearUsuarioEmpresa(admin: Sesion, empresa: Entidad, cambios: Cambios = {}): Promise<Entidad> {
  return crearUsuario(admin, 'EMPRESA', { empresa: { idEmpresa: empresa.idEmpresa }, ...cambios });
}

/** Crea el usuario de un titulado, todavía sin currículum: eso lo hace él con crearCurriculum. */
export async function crearUsuarioTitulado(admin: Sesion, cambios: Cambios = {}): Promise<Entidad> {
  return crearUsuario(admin, 'TITULADO', cambios);
}

export function datosDominio(cambios: Cambios = {}): Cambios {
  return { dominio: `t${nuevoSufijo()}.com`, tipoDominioConocido: 'CONFIABLE', ...cambios };
}

export async function crearDominio(admin: Sesion, cambios: Cambios = {}): Promise<Entidad> {
  return crear(admin, 'DominioConocido', datosDominio(cambios));
}

// ---------------------------------------------------------------- Altas que hace el titulado

export async function datosCurriculum(sesionTitulado: Sesion, cambios: Cambios = {}): Promise<Cambios> {
  return combinar(
    {
      fechaNacimiento: fechaHaceAnyos(25),
      tipoDocumento: 'NIF_NIE',
      numeroDocumento: nuevoNif(),
      direccion: await direccion(sesionTitulado),
      telefono: '600000000',
    },
    cambios,
  );
}

/** Rellena el currículum de quien tiene la sesión. Devuelve el Titulado, con su idTitulado. */
export async function crearCurriculum(sesionTitulado: Sesion, cambios: Cambios = {}): Promise<Entidad> {
  return crear(sesionTitulado, 'Titulado', await datosCurriculum(sesionTitulado, cambios));
}

/** Un título de DAW obtenido el año pasado. Se cambia con { ciclo: { idCiclo }, fecha: fechaHaceAnyos(10) }. */
export async function datosFormacion(
  sesionTitulado: Sesion,
  titulado: Entidad,
  centro: Entidad,
  cambios: Cambios = {},
): Promise<Cambios> {
  const { ciclos } = await obtenerCatalogo(sesionTitulado);
  return {
    titulado: { idTitulado: titulado.idTitulado },
    tipoFormacionAcademica: 'CICLO_FORMATIVO',
    centro: { idCentro: centro.idCentro },
    ciclo: { idCiclo: ciclos[0].idCiclo },
    fecha: fechaHaceAnyos(1),
    formacionDual: false,
    ...cambios,
  };
}

export async function crearFormacion(
  sesionTitulado: Sesion,
  titulado: Entidad,
  centro: Entidad,
  cambios: Cambios = {},
): Promise<Entidad> {
  return crear(sesionTitulado, 'FormacionAcademica', await datosFormacion(sesionTitulado, titulado, centro, cambios));
}

export function datosExperiencia(titulado: Entidad, cambios: Cambios = {}): Cambios {
  return {
    titulado: { idTitulado: titulado.idTitulado },
    nombreEmpresa: `Empresa anterior ${nuevoSufijo()}`,
    puestoTrabajo: 'Programador',
    descripcion: 'Desarrollo de aplicaciones',
    fechaInicio: fechaHaceAnyos(3),
    fechaFin: fechaHaceAnyos(2),
    ...cambios,
  };
}

export async function crearExperiencia(sesionTitulado: Sesion, titulado: Entidad, cambios: Cambios = {}): Promise<Entidad> {
  return crear(sesionTitulado, 'ExperienciaLaboral', datosExperiencia(titulado, cambios));
}

export function datosIdioma(titulado: Entidad, cambios: Cambios = {}): Cambios {
  return {
    titulado: { idTitulado: titulado.idTitulado },
    idioma: 'INGLES',
    nivelIdioma: 'B1',
    fecha: fechaHaceAnyos(2),
    ...cambios,
  };
}

export async function crearIdioma(sesionTitulado: Sesion, titulado: Entidad, cambios: Cambios = {}): Promise<Entidad> {
  return crear(sesionTitulado, 'TituloIdioma', datosIdioma(titulado, cambios));
}

export function datosCandidato(usuario: Entidad, oferta: Entidad, cambios: Cambios = {}): Cambios {
  return { oferta: { idOferta: oferta.idOferta }, usuario: { idIdentity: usuario.idIdentity }, ...cambios };
}

/** Inscribe en la oferta al usuario, que debe ser quien tiene la sesión. */
export async function crearCandidato(
  sesionTitulado: Sesion,
  usuario: Entidad,
  oferta: Entidad,
  cambios: Cambios = {},
): Promise<Entidad> {
  return crear(sesionTitulado, 'Candidato', datosCandidato(usuario, oferta, cambios));
}

// ---------------------------------------------------------------- Altas que hace la empresa o el centro

/** Una oferta abierta para el ciclo DAW. La sesión es la de un usuario de la empresa o la de un profesor de su centro. */
export async function datosOferta(sesion: Sesion, empresa: Entidad, cambios: Cambios = {}): Promise<Cambios> {
  const { municipio, familia, ciclos } = await obtenerCatalogo(sesion);
  return combinar(
    {
      empresa: { idEmpresa: empresa.idEmpresa },
      puesto: `Programador web ${nuevoSufijo()}`,
      descripcion: 'Desarrollo de aplicaciones web',
      municipio: { idMunicipio: municipio.idMunicipio },
      familia: { idFamilia: familia.idFamilia },
      ciclos: [{ idCiclo: ciclos[0].idCiclo }],
      tipoOferta: 'LABORAL',
      cerrada: false,
      contacto: { textoLibre: 'Preguntar por la persona de contacto' },
    },
    cambios,
  );
}

export async function crearOferta(sesion: Sesion, empresa: Entidad, cambios: Cambios = {}): Promise<Entidad> {
  return crear(sesion, 'Oferta', await datosOferta(sesion, empresa, cambios));
}
