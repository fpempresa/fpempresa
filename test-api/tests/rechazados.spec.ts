import { comprobarPermitido, comprobarProhibido, comprobarSinCambios, exigirPreparacion, leer } from '../src/comprobar';
import {
  crearCentro,
  crearCurriculum,
  crearEmpresa,
  crearFormacion,
  crearOferta,
  crearProfesor,
  crearUsuarioTitulado,
  datosEmpresa,
  datosOferta,
  listar,
  nuevaContrasenya,
  obtenerCatalogo,
  type Cambios,
} from '../src/datos';
import { expect, recordarContrasenya, test, type Entidad, type Respuesta, type Sesion } from '../src/sesion';

/**
 * Un profesor rechazado puede entrar, para elegir otro centro, y conserva el centro que lo ha rechazado.
 * Hay un test por cada "Deny" de V194__ace_estado_profesor.sql, y en cada uno se hacen todas las operaciones de ese "Deny".
 * No están los de Titulado.importarTitulados y CertificadoTitulo, porque no hay ninguna URL que llegue a ellos.
 */
interface Preparacion {
  centro: Entidad;
  /** El profesor aceptado, que hace lo mismo que el rechazado para ver que el 403 se debe al estado. */
  companyero: Entidad;
  aceptado: Sesion;
  profesor: Entidad;
  rechazado: Sesion;
}

type Entrar = (usuario: Entidad) => Promise<Sesion>;

async function preparar(admin: Sesion, entrar: Entrar): Promise<Preparacion> {
  const centro = await crearCentro(admin);
  const companyero = await crearProfesor(admin, centro);
  const profesor = await crearProfesor(admin, centro);
  const aceptado = await entrar(companyero);
  exigirPreparacion(await aceptado.patch(`${rutaUsuario(profesor)}/estadoUsuario/RECHAZADO`), 200);
  return { centro, companyero, aceptado, profesor, rechazado: await entrar(profesor) };
}

const rutaUsuario = (usuario: Entidad) => `api/centro/Usuario/${usuario.idIdentity}`;
const paginado = (filtros: Cambios) => ({ ...filtros, $pagenumber: 0, $pagesize: 20 });

type Operacion = [codigo: number, peticion: (sesion: Sesion) => Promise<Respuesta>];

/** Hace todas las operaciones y devuelve el código de cada una, para que un fallo las enseñe todas y no solo la primera. */
async function codigos(sesion: Sesion, operaciones: Operacion[]): Promise<string[]> {
  const resultado: string[] = [];
  for (const [, peticion] of operaciones) {
    const { metodo, url, codigo } = await peticion(sesion);
    resultado.push(`${metodo} ${url} -> ${codigo}`);
  }
  return resultado;
}

/** El rechazado no puede hacer ninguna de las operaciones, ni cambian los datos, y después el aceptado puede hacerlas todas. */
async function comprobarSoloAceptado(
  { aceptado, rechazado }: Preparacion,
  operaciones: Operacion[],
  rutasSinCambios: string[] = [],
): Promise<void> {
  const antes: Entidad[] = [];
  for (const ruta of rutasSinCambios) {
    antes.push(await leer(aceptado, ruta));
  }

  const delRechazado = await codigos(rechazado, operaciones);
  expect(delRechazado, 'El rechazado no debe poder hacer nada').toEqual(
    delRechazado.map((linea) => linea.replace(/\d+$/, '403')),
  );
  for (const [i, ruta] of rutasSinCambios.entries()) {
    await comprobarSinCambios(aceptado, ruta, antes[i]);
  }

  const delAceptado = await codigos(aceptado, operaciones);
  expect(delAceptado, 'El aceptado debe poder hacerlo todo').toEqual(
    delAceptado.map((linea, i) => linea.replace(/\d+$/, String(operaciones[i][0]))),
  );
}

test('REC-1 un profesor rechazado no puede leer ni modificar el centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const ruta = `api/centro/Centro/${preparacion.centro.idCentro}`;
  const datos = await leer(preparacion.aceptado, ruta);

  await comprobarSoloAceptado(
    preparacion,
    [
      [200, (sesion) => sesion.get(ruta)],
      [200, (sesion) => sesion.put(ruta, { ...datos, nombre: `${datos.nombre} cambiado` })],
    ],
    [ruta],
  );
});

test('REC-2 un profesor rechazado no puede buscar, modificar ni aceptar a los profesores', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const { centro } = preparacion;
  const otro = await crearProfesor(admin, centro);
  const datos = await leer(preparacion.aceptado, rutaUsuario(otro));
  const filtros = paginado({ tipoUsuario: 'CENTRO', 'centro.idCentro': centro.idCentro });

  await comprobarSoloAceptado(
    preparacion,
    [
      [200, (sesion) => sesion.get('api/centro/Usuario', filtros)],
      [200, (sesion) => sesion.put(rutaUsuario(otro), { ...datos, nombre: 'Nombre Cambiado' })],
      [200, (sesion) => sesion.patch(`${rutaUsuario(otro)}/estadoUsuario/RECHAZADO`)],
    ],
    [rutaUsuario(otro)],
  );
});

test('REC-3 un profesor rechazado solo puede leerse a sí mismo', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const { companyero, profesor, rechazado } = preparacion;

  await comprobarSoloAceptado(preparacion, [[200, (sesion) => sesion.get(rutaUsuario(companyero))]]);
  expect(await leer(rechazado, rutaUsuario(profesor))).toMatchObject({ estadoUsuario: 'RECHAZADO' });
});

test('REC-4 un profesor rechazado solo puede borrarse a sí mismo', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const { centro, profesor, rechazado } = preparacion;
  const otro = await crearProfesor(admin, centro);

  await comprobarSoloAceptado(
    preparacion,
    [[204, (sesion) => sesion.delete(rutaUsuario(otro))]],
    [rutaUsuario(otro)],
  );
  comprobarPermitido(await rechazado.delete(rutaUsuario(profesor)), 204);
});

test('REC-5 un profesor rechazado no puede hacer nada con las empresas del centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const centro = { idCentro: preparacion.centro.idCentro };
  const ruta = `api/centro/Empresa/${(await crearEmpresa(admin, { centro })).idEmpresa}`;
  const datos = await leer(preparacion.aceptado, ruta);
  const nueva = await datosEmpresa(admin, { centro });

  await comprobarSoloAceptado(
    preparacion,
    [
      [200, (sesion) => sesion.get('api/centro/Empresa/$create')],
      [201, (sesion) => sesion.post('api/centro/Empresa', nueva)],
      [200, (sesion) => sesion.get(ruta)],
      [200, (sesion) => sesion.get('api/centro/Empresa', paginado({ 'centro.idCentro': centro.idCentro }))],
      [200, (sesion) => sesion.put(ruta, { ...datos, nombreComercial: 'Nombre Cambiado' })],
      [204, (sesion) => sesion.delete(ruta)],
    ],
    [ruta],
  );
});

test('REC-6 un profesor rechazado no puede hacer nada con las ofertas del centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const { aceptado } = preparacion;
  const centro = { idCentro: preparacion.centro.idCentro };
  const empresa = await crearEmpresa(admin, { centro });
  const ruta = `api/centro/Oferta/${(await crearOferta(aceptado, empresa)).idOferta}`;
  const datos = await leer(aceptado, ruta);
  const nueva = await datosOferta(aceptado, empresa);

  await comprobarSoloAceptado(
    preparacion,
    [
      [200, (sesion) => sesion.get('api/centro/Oferta/$create')],
      [201, (sesion) => sesion.post('api/centro/Oferta', nueva)],
      [200, (sesion) => sesion.get(ruta)],
      [200, (sesion) => sesion.get('api/centro/Oferta', paginado({ 'empresa.centro.idCentro': centro.idCentro }))],
      [200, (sesion) => sesion.put(ruta, { ...datos, puesto: 'Puesto Cambiado' })],
      [204, (sesion) => sesion.delete(ruta)],
    ],
    [ruta],
  );
});

test('REC-7 un profesor rechazado no puede ver los candidatos de las ofertas del centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const empresa = await crearEmpresa(admin, { centro: { idCentro: preparacion.centro.idCentro } });
  const oferta = (await crearOferta(preparacion.aceptado, empresa)).idOferta;
  const filtros = paginado({ oferta, ocultarRechazados: false, certificados: false, maxAnyoTitulo: 200 });

  // Leer un candidato y ver su foto no están: V139 se lo prohíbe a todos los profesores.
  await comprobarSoloAceptado(preparacion, [
    [200, (sesion) => sesion.get('api/centro/Candidato', { $namedsearch: 'getNumCandidatosOferta', oferta })],
    [200, (sesion) => sesion.get('api/centro/Candidato', { $namedsearch: 'getCandidatosOferta', ...filtros })],
  ]);
});

test('REC-8 un profesor rechazado no puede ver las estadísticas del centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const ruta = `api/centro/Estadisticas/centro/${preparacion.centro.idCentro}`;

  await comprobarSoloAceptado(preparacion, [[200, (sesion) => sesion.get(ruta)]]);
});

test('REC-9 un profesor rechazado no puede descargar las hojas de cálculo del centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const ruta = `api/centro/download/centro/${preparacion.centro.idCentro}`;

  // La de titulados no está: V139 se la prohíbe a todos los profesores.
  await comprobarSoloAceptado(preparacion, [
    [200, (sesion) => sesion.get(`${ruta}/ofertas.xls`)],
    [200, (sesion) => sesion.get(`${ruta}/empresas.xls`)],
  ]);
});

test('REC-10 un profesor rechazado no puede ver ni certificar los títulos del centro', async ({ admin, entrar }) => {
  const preparacion = await preparar(admin, entrar);
  const sesionTitulado = await entrar(await crearUsuarioTitulado(admin));
  const titulado = await crearCurriculum(sesionTitulado);
  const formacion = await crearFormacion(sesionTitulado, titulado, preparacion.centro);
  const anyos = `api/centro/Centro/${preparacion.centro.idCentro}/Certificado/Anyo`;
  const ciclos = `${anyos}/${new Date().getFullYear() - 1}`;
  const titulos = `${ciclos}/Ciclo/${formacion.ciclo.idCiclo}`;
  const titulo = `${titulos}/identificacion/${titulado.tipoDocumento}/${titulado.numeroDocumento}`;

  await comprobarSoloAceptado(preparacion, [
    [200, (sesion) => sesion.get(anyos)],
    [200, (sesion) => sesion.get(ciclos)],
    [200, (sesion) => sesion.get(titulos)],
    [204, (sesion) => sesion.patch(`${titulo}/true/${formacion.idFormacionAcademica}`)],
  ]);
});

test('REC-11 un profesor rechazado puede cargar todo lo que usa la pantalla de elegir centro', async ({ admin, entrar }) => {
  const { centro, rechazado } = await preparar(admin, entrar);
  // La provincia en la que crearCentro pone los centros.
  const { idProvincia } = (await obtenerCatalogo(admin)).provincia;

  comprobarPermitido(await rechazado.get('api/centro/Centro/$schema'), 200);
  comprobarPermitido(await rechazado.get('api/centro/Usuario/$schema'), 200);
  const provincias = await listar(rechazado, 'api/centro/Provincia');
  expect(provincias.map((provincia) => provincia.idProvincia)).toContain(idProvincia);
  // La misma búsqueda que hace la pantalla, con su tamaño de página.
  const filtros = {
    'direccion.municipio.provincia.idProvincia': idProvincia,
    estadoCentro: 'PERTENECE_A_FPEMPRESA',
    nombre: centro.nombre,
    $pagenumber: 0,
    $pagesize: 100,
  };
  const { content } = comprobarPermitido(await rechazado.get('api/centro/Centro', filtros), 200);
  expect(content.map(({ idCentro }: Entidad) => idCentro)).toEqual([centro.idCentro]);
});

test('REC-12 un profesor rechazado puede volver a pedir el mismo centro, pero no elegirlo por otro', async ({
  admin,
  entrar,
}) => {
  const { centro, companyero, profesor, aceptado, rechazado } = await preparar(admin, entrar);
  const otroCentro = await crearCentro(admin);
  const antes = await leer(aceptado, rutaUsuario(companyero));

  comprobarProhibido(await rechazado.patch(`${rutaUsuario(companyero)}/centro/${otroCentro.idCentro}`));
  await comprobarSinCambios(aceptado, rutaUsuario(companyero), antes);

  comprobarPermitido(await rechazado.patch(`${rutaUsuario(profesor)}/centro/${centro.idCentro}`), 200);
  expect(await leer(aceptado, rutaUsuario(profesor))).toMatchObject({
    estadoUsuario: 'PENDIENTE_ACEPTACION',
    centro: { idCentro: centro.idCentro },
  });
});

test('REC-13 un profesor rechazado puede cambiar su contraseña, pero no la de un compañero', async ({ admin, entrar }) => {
  const { centro, companyero, aceptado } = await preparar(admin, entrar);
  const currentPassword = nuevaContrasenya();
  const newPassword = nuevaContrasenya();
  const profesor = await crearProfesor(admin, centro, { password: currentPassword });
  exigirPreparacion(await aceptado.patch(`${rutaUsuario(profesor)}/estadoUsuario/RECHAZADO`), 200);
  const rechazado = await entrar(profesor);

  comprobarProhibido(
    await rechazado.patch(`${rutaUsuario(companyero)}/updatePassword`, { currentPassword, newPassword }),
  );
  // La contraseña del compañero sigue siendo la suya.
  await entrar(companyero);

  comprobarPermitido(
    await rechazado.patch(`${rutaUsuario(profesor)}/updatePassword`, { currentPassword, newPassword }),
    204,
  );
  recordarContrasenya(profesor.email, newPassword);
  expect(await leer(await entrar(profesor), rutaUsuario(profesor))).toMatchObject({ estadoUsuario: 'RECHAZADO' });
});
