import {
  comprobarPermitido,
  comprobarProhibido,
  comprobarReglaNegocio,
  comprobarSinCambios,
  exigirPreparacion,
  leer,
} from '../src/comprobar';
import {
  buscar,
  crearCentro,
  crearEmpresa,
  crearProfesor,
  crearUsuarioEmpresa,
  crearUsuarioTitulado,
  modificar,
} from '../src/datos';
import { expect, test, type Entidad } from '../src/sesion';

const rutaAdmin = (usuario: Entidad) => `api/administrador/Usuario/${usuario.idIdentity}`;
const rutaCentro = (usuario: Entidad) => `api/centro/Usuario/${usuario.idIdentity}`;
const rutaEmpresa = (usuario: Entidad) => `api/empresa/Usuario/${usuario.idIdentity}`;

test('USU-1 un profesor rechazado no puede aceptarse a sí mismo', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const profesor = await crearProfesor(admin, centro);
  const companyero = await crearProfesor(admin, centro);
  const sesionProfesor = await entrar(profesor);
  const sesionCompanyero = await entrar(companyero);
  exigirPreparacion(await sesionCompanyero.patch(`${rutaCentro(profesor)}/estadoUsuario/RECHAZADO`), 200);
  const antes = await leer(admin, rutaAdmin(profesor));
  expect(antes.estadoUsuario).toBe('RECHAZADO');
  // Su sesión sigue valiendo: el 403 de después no es porque la haya perdido.
  await leer(sesionProfesor, rutaCentro(profesor));

  comprobarProhibido(await sesionProfesor.patch(`${rutaCentro(profesor)}/estadoUsuario/ACEPTADO`));
  await comprobarSinCambios(admin, rutaAdmin(profesor), antes);

  comprobarPermitido(await sesionCompanyero.patch(`${rutaCentro(profesor)}/estadoUsuario/ACEPTADO`), 200);
  expect((await leer(admin, rutaAdmin(profesor))).estadoUsuario).toBe('ACEPTADO');
});

test('USU-2 un usuario de empresa no puede pasarse a otra empresa', async ({ admin, entrar }) => {
  const empresaA = await crearEmpresa(admin);
  const empresaB = await crearEmpresa(admin);
  const usuario = await crearUsuarioEmpresa(admin, empresaA);
  const sesion = await entrar(usuario);
  const antes = await leer(admin, rutaAdmin(usuario));
  expect(antes.empresa.idEmpresa).toBe(empresaA.idEmpresa);

  comprobarProhibido(
    await modificar(sesion, rutaEmpresa(usuario), {
      empresa: { idEmpresa: empresaB.idEmpresa },
      estadoUsuario: 'PENDIENTE_ACEPTACION',
    }),
  );
  await comprobarSinCambios(admin, rutaAdmin(usuario), antes);

  comprobarPermitido(await modificar(sesion, rutaEmpresa(usuario), { nombre: 'Nombre Cambiado' }), 200);
  expect(await leer(admin, rutaAdmin(usuario))).toMatchObject({
    nombre: 'Nombre Cambiado',
    estadoUsuario: 'ACEPTADO',
    empresa: { idEmpresa: empresaA.idEmpresa },
  });
});

test('USU-3 un usuario de empresa no puede pasar a un compañero a otra empresa', async ({ admin, entrar }) => {
  const empresaA = await crearEmpresa(admin);
  const empresaB = await crearEmpresa(admin);
  const usuario = await crearUsuarioEmpresa(admin, empresaA);
  const companyero = await crearUsuarioEmpresa(admin, empresaA);
  const sesion = await entrar(usuario);
  const antes = await leer(admin, rutaAdmin(companyero));
  expect(antes.empresa.idEmpresa).toBe(empresaA.idEmpresa);

  comprobarProhibido(
    await modificar(sesion, rutaEmpresa(companyero), { empresa: { idEmpresa: empresaB.idEmpresa } }),
  );
  await comprobarSinCambios(admin, rutaAdmin(companyero), antes);

  comprobarPermitido(await modificar(sesion, rutaEmpresa(companyero), { nombre: 'Nombre Cambiado' }), 200);
  expect(await leer(admin, rutaAdmin(companyero))).toMatchObject({
    nombre: 'Nombre Cambiado',
    empresa: { idEmpresa: empresaA.idEmpresa },
  });
});

test('USU-4 ponerse el correo de contacto de un centro sin validarlo no sirve para entrar en él', async ({
  admin,
  entrar,
}) => {
  const centroA = await crearCentro(admin);

  await test.step('Ataque: el correo no está validado', async () => {
    const centroB = await crearCentro(admin);
    const profesor = await crearProfesor(admin, centroA);
    const sesion = await entrar(profesor);
    exigirPreparacion(await modificar(sesion, rutaCentro(profesor), { email: centroB.contacto.email }), 200);
    expect(await leer(admin, rutaAdmin(profesor))).toMatchObject({
      email: centroB.contacto.email,
      validadoEmail: false,
      estadoUsuario: 'ACEPTADO',
      centro: { idCentro: centroA.idCentro },
    });

    const respuesta = await sesion.patch(`${rutaCentro(profesor)}/centro/${centroB.idCentro}`);

    const esperado = { estadoUsuario: 'PENDIENTE_ACEPTACION', centro: { idCentro: centroB.idCentro } };
    expect(comprobarPermitido(respuesta, 200)).toMatchObject(esperado);
    expect(await leer(admin, rutaAdmin(profesor))).toMatchObject(esperado);
  });

  await test.step('Uso legítimo: el correo está validado', async () => {
    const centroB = await crearCentro(admin);
    const profesor = await crearProfesor(admin, centroA, { email: centroB.contacto.email });
    const sesion = await entrar(profesor);
    expect(await leer(admin, rutaAdmin(profesor))).toMatchObject({
      email: centroB.contacto.email,
      validadoEmail: true,
      centro: { idCentro: centroA.idCentro },
    });

    const respuesta = await sesion.patch(`${rutaCentro(profesor)}/centro/${centroB.idCentro}`);

    const esperado = { estadoUsuario: 'ACEPTADO', centro: { idCentro: centroB.idCentro } };
    expect(comprobarPermitido(respuesta, 200)).toMatchObject(esperado);
    expect(await leer(admin, rutaAdmin(profesor))).toMatchObject(esperado);
  });
});

test('USU-5 al cambiar de centro la sesión abierta no vale hasta que lo aceptan', async ({ admin, entrar }) => {
  const centroA = await crearCentro(admin);
  const centroB = await crearCentro(admin);
  const profesor = await crearProfesor(admin, centroA);
  const profesorB = await crearProfesor(admin, centroB);
  const sesion = await entrar(profesor);
  const sesionB = await entrar(profesorB);
  await leer(sesion, rutaCentro(profesor));
  exigirPreparacion(await sesion.patch(`${rutaCentro(profesor)}/centro/${centroB.idCentro}`), 200);
  expect(await leer(admin, rutaAdmin(profesor))).toMatchObject({
    estadoUsuario: 'PENDIENTE_ACEPTACION',
    centro: { idCentro: centroB.idCentro },
  });

  comprobarProhibido(await sesion.get(rutaCentro(profesor)));

  comprobarPermitido(await sesionB.patch(`${rutaCentro(profesor)}/estadoUsuario/ACEPTADO`), 200);
  expect(comprobarPermitido(await sesion.get(rutaCentro(profesor)), 200)).toMatchObject({
    idIdentity: profesor.idIdentity,
    estadoUsuario: 'ACEPTADO',
    centro: { idCentro: centroB.idCentro },
  });
});

test('USU-6 un usuario de empresa solo puede leer a los usuarios de su empresa', async ({ admin, entrar }) => {
  const empresaA = await crearEmpresa(admin);
  const empresaB = await crearEmpresa(admin);
  const usuario = await crearUsuarioEmpresa(admin, empresaA);
  const companyero = await crearUsuarioEmpresa(admin, empresaA);
  const usuarioB = await crearUsuarioEmpresa(admin, empresaB);
  const titulado = await crearUsuarioTitulado(admin);
  const sesion = await entrar(usuario);

  comprobarProhibido(await sesion.get(rutaEmpresa(titulado)));
  comprobarProhibido(await sesion.get(rutaEmpresa(usuarioB)));

  for (const permitido of [usuario, companyero]) {
    const leido = comprobarPermitido(await sesion.get(rutaEmpresa(permitido)), 200);
    expect(leido).toMatchObject({ idIdentity: permitido.idIdentity, email: permitido.email });
  }
});

test('USU-7 un profesor rechazado solo puede elegir otro centro', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const otroCentro = await crearCentro(admin);
  const profesor = await crearProfesor(admin, centro);
  const companyero = await crearProfesor(admin, centro);
  const sesionCompanyero = await entrar(companyero);
  exigirPreparacion(await sesionCompanyero.patch(`${rutaCentro(profesor)}/estadoUsuario/RECHAZADO`), 200);
  // Entra ya rechazado: la sesión es nueva.
  const sesion = await entrar(profesor);
  const antes = await leer(admin, rutaAdmin(companyero));
  const rutas = [
    `api/centro/Centro/${centro.idCentro}`,
    `api/centro/Centro/${centro.idCentro}/Certificado/Anyo`,
    `api/centro/Estadisticas/centro/${centro.idCentro}`,
    rutaCentro(companyero),
  ];

  for (const ruta of rutas) {
    comprobarProhibido(await sesion.get(ruta));
    // Un profesor aceptado del mismo centro sí puede, así que el 403 se debe al estado.
    comprobarPermitido(await sesionCompanyero.get(ruta), 200);
  }
  comprobarProhibido(await sesion.delete(rutaCentro(companyero)));
  await comprobarSinCambios(admin, rutaAdmin(companyero), antes);

  // Lo que necesita para elegir centro sigue funcionando.
  expect(await leer(sesion, rutaCentro(profesor))).toMatchObject({ estadoUsuario: 'RECHAZADO' });
  const centros = await buscar(sesion, 'api/centro/Centro', { nombre: otroCentro.nombre });
  expect(centros.map(({ idCentro }) => idCentro)).toEqual([otroCentro.idCentro]);
  const respuesta = await sesion.patch(`${rutaCentro(profesor)}/centro/${otroCentro.idCentro}`);
  expect(comprobarPermitido(respuesta, 200)).toMatchObject({
    estadoUsuario: 'PENDIENTE_ACEPTACION',
    centro: { idCentro: otroCentro.idCentro },
  });
});

test('USU-8 un profesor no puede pasarse, ni pasar a un compañero, a otro centro modificando sus datos', async ({
  admin,
  entrar,
}) => {
  const centroA = await crearCentro(admin);
  const centroB = await crearCentro(admin);
  const profesor = await crearProfesor(admin, centroA);
  const companyero = await crearProfesor(admin, centroA);
  const sesion = await entrar(profesor);

  const casos: [Entidad, string][] = [
    [profesor, 'El profesor debe estar pendiente de aceptación al cambiar de centro'],
    [companyero, 'El centro debe ser el mismo centro que el tuyo'],
  ];
  for (const [usuario, mensaje] of casos) {
    const antes = await leer(admin, rutaAdmin(usuario));
    expect(antes).toMatchObject({ estadoUsuario: 'ACEPTADO', centro: { idCentro: centroA.idCentro } });

    comprobarReglaNegocio(
      await modificar(sesion, rutaCentro(usuario), { centro: { idCentro: centroB.idCentro } }),
      mensaje,
    );
    await comprobarSinCambios(admin, rutaAdmin(usuario), antes);
  }
});
