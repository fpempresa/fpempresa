import { comprobarPermitido, comprobarProhibido, comprobarReglaNegocio, exigirPreparacion, leer } from '../src/comprobar';
import {
  buscar,
  crearCandidato,
  crearCentro,
  crearCurriculum,
  crearEmpresa,
  crearFormacion,
  crearOferta,
  crearUsuarioEmpresa,
  crearUsuarioTitulado,
  datosCandidato,
  fechaHaceAnyos,
  listar,
  modificar,
  obtenerCatalogo,
} from '../src/datos';
import { expect, test, type Entidad, type Sesion } from '../src/sesion';

type Entrar = (usuario: Entidad) => Promise<Sesion>;

const rutaAdmin = (oferta: Entidad) => `api/administrador/Oferta/${oferta.idOferta}`;

/** Una oferta abierta, para DAW, de una empresa nueva y sin centro. La sesión es la de un usuario de la empresa. */
async function prepararOferta(admin: Sesion, entrar: Entrar): Promise<{ sesionEmpresa: Sesion; oferta: Entidad }> {
  const empresa = await crearEmpresa(admin);
  const sesionEmpresa = await entrar(await crearUsuarioEmpresa(admin, empresa));
  return { sesionEmpresa, oferta: await crearOferta(sesionEmpresa, empresa) };
}

/** Un titulado con el ciclo DAW, que es el de las ofertas. */
async function prepararTitulado(admin: Sesion, entrar: Entrar): Promise<{ usuario: Entidad; sesion: Sesion }> {
  const usuario = await crearUsuarioTitulado(admin);
  const sesion = await entrar(usuario);
  await crearFormacion(sesion, await crearCurriculum(sesion), await crearCentro(admin));
  return { usuario, sesion };
}

const inscribirse = (sesion: Sesion, usuario: Entidad, oferta: Entidad) =>
  sesion.post('api/titulado/Candidato', datosCandidato(usuario, oferta));

/** Comprueba en qué ofertas está inscrito el titulado: en esas y en ninguna más. */
async function comprobarInscripciones(sesion: Sesion, usuario: Entidad, ofertas: Entidad[]): Promise<void> {
  const candidatos = await listar(sesion, 'api/titulado/Candidato', { 'usuario.idIdentity': usuario.idIdentity });
  expect(candidatos.map((candidato) => candidato.oferta.idOferta)).toEqual(ofertas.map((oferta) => oferta.idOferta));
}

test('CAN-1 un titulado no puede inscribirse en una oferta cerrada', async ({ admin, entrar }) => {
  const { sesionEmpresa, oferta } = await prepararOferta(admin, entrar);
  const { usuario, sesion } = await prepararTitulado(admin, entrar);
  const rutaEmpresa = `api/empresa/Oferta/${oferta.idOferta}`;

  exigirPreparacion(await modificar(sesionEmpresa, rutaEmpresa, { cerrada: true }), 200);
  expect((await leer(admin, rutaAdmin(oferta))).cerrada).toBe(true);
  comprobarReglaNegocio(
    await inscribirse(sesion, usuario, oferta),
    'No es posible inscribirse en la oferta porque está cerrada',
  );
  await comprobarInscripciones(sesion, usuario, []);

  // Con la misma oferta abierta sí puede, así que lo que se rechazaba era que estuviera cerrada.
  exigirPreparacion(await modificar(sesionEmpresa, rutaEmpresa, { cerrada: false }), 200);
  const candidato = comprobarPermitido(await inscribirse(sesion, usuario, oferta), 201);
  await comprobarInscripciones(sesion, usuario, [oferta]);

  comprobarPermitido(await sesion.delete(`api/titulado/Candidato/${candidato.idCandidato}`), 204);
  await comprobarInscripciones(sesion, usuario, []);
});

test('CAN-2 inscribirse en una oferta que no existe se rechaza sin error', async ({ admin, entrar }) => {
  const { oferta } = await prepararOferta(admin, entrar);
  const { usuario, sesion } = await prepararTitulado(admin, entrar);
  // El mayor id posible.
  const inexistente = { idOferta: 2 ** 31 - 1 };
  expect(await listar(admin, 'api/administrador/Oferta', inexistente)).toEqual([]);

  comprobarProhibido(await inscribirse(sesion, usuario, inexistente));
  await comprobarInscripciones(sesion, usuario, []);

  // El mismo titulado sí puede en una que existe, así que el 403 no se debe a él.
  comprobarPermitido(await inscribirse(sesion, usuario, oferta), 201);
  await comprobarInscripciones(sesion, usuario, [oferta]);
});

test('CAN-3 inscribirse sin haber rellenado el currículum se rechaza sin error', async ({ admin, entrar }) => {
  const { oferta } = await prepararOferta(admin, entrar);
  const usuario = await crearUsuarioTitulado(admin);
  const sesion = await entrar(usuario);
  const leerCurriculum = async () => (await leer(admin, `api/administrador/Usuario/${usuario.idIdentity}`)).titulado;
  expect(await leerCurriculum()).toBeNull();

  comprobarProhibido(await inscribirse(sesion, usuario, oferta));
  await comprobarInscripciones(sesion, usuario, []);

  // Al rellenarlo, él mismo sí puede en esa oferta, así que el 403 se debía al currículum.
  const titulado = await crearCurriculum(sesion);
  await crearFormacion(sesion, titulado, await crearCentro(admin));
  expect((await leerCurriculum()).idTitulado).toBe(titulado.idTitulado);
  comprobarPermitido(await inscribirse(sesion, usuario, oferta), 201);
  await comprobarInscripciones(sesion, usuario, [oferta]);
});

test('CAN-4 el filtro por años del título incluye a quien tiene alguno reciente', async ({ admin, entrar }) => {
  const { sesionEmpresa, oferta } = await prepararOferta(admin, entrar);
  const centro = await crearCentro(admin);
  const { ciclos } = await obtenerCatalogo(admin);

  const inscribirConTituloAntiguo = async (conOtroReciente: boolean): Promise<number> => {
    const usuario = await crearUsuarioTitulado(admin);
    const sesion = await entrar(usuario);
    const titulado = await crearCurriculum(sesion);
    await crearFormacion(sesion, titulado, centro, { fecha: fechaHaceAnyos(10) });
    if (conOtroReciente) {
      await crearFormacion(sesion, titulado, centro, {
        ciclo: { idCiclo: ciclos[1].idCiclo },
        fecha: fechaHaceAnyos(0),
      });
    }
    await crearCandidato(sesion, usuario, oferta);
    return usuario.idIdentity;
  };
  const conReciente = await inscribirConTituloAntiguo(true);
  const soloAntiguo = await inscribirConTituloAntiguo(false);

  const buscarCandidatos = async (maxAnyoTitulo: number): Promise<number[]> => {
    const candidatos = await buscar(sesionEmpresa, 'api/empresa/Candidato', {
      $namedsearch: 'getCandidatosOferta',
      oferta: oferta.idOferta,
      ocultarRechazados: false,
      certificados: false,
      maxAnyoTitulo,
    });
    return candidatos.map((candidato) => candidato.usuario.idIdentity).sort((a, b) => a - b);
  };
  expect(await buscarCandidatos(3)).toEqual([conReciente]);
  expect(await buscarCandidatos(200)).toEqual([conReciente, soloAntiguo].sort((a, b) => a - b));
});

test('CAN-5 la inscripción se guarda aunque falle el aviso a la empresa', async ({ admin, entrar }) => {
  const { oferta } = await prepararOferta(admin, entrar);
  const { usuario, sesion } = await prepararTitulado(admin, entrar);

  // Sin el secretToken falla la composición del correo, que solo se intenta si la empresa no tiene centro y sí correo.
  exigirPreparacion(await modificar(admin, rutaAdmin(oferta), { secretToken: null }), 200);
  const { secretToken, empresa } = await leer(admin, rutaAdmin(oferta));
  // Se compara así para que el token no salga en el mensaje de error.
  expect(secretToken === null, 'El secretToken de la oferta tiene que haber quedado a null').toBe(true);
  expect(empresa.centro ?? null).toBeNull();
  expect((await leer(admin, `api/administrador/Empresa/${empresa.idEmpresa}`)).contacto.email).toBeTruthy();

  comprobarPermitido(await inscribirse(sesion, usuario, oferta), 201);
  await comprobarInscripciones(sesion, usuario, [oferta]);
});
