import {
  comprobarPermitido,
  comprobarProhibido,
  comprobarReglaNegocio,
  comprobarSinCambios,
  leer,
} from '../src/comprobar';
import {
  buscar,
  crearCentro,
  crearCurriculum,
  crearEmpresa,
  crearExperiencia,
  crearOferta,
  crearUsuarioEmpresa,
  crearUsuarioTitulado,
  datosExperiencia,
  datosOferta,
  datosUsuario,
  listar,
  nuevoSufijo,
} from '../src/datos';
import { expect, test, type Entidad } from '../src/sesion';

const YA_TIENE_CLAVE = 'No se puede insertar una entidad que ya tiene clave primaria';

test('IX3-1 sin sesión no se puede leer una empresa con los valores iniciales', async ({ admin, anonimo }) => {
  const { idEmpresa } = await crearEmpresa(admin);

  for (const parametro of ['empresa.idEmpresa', 'empresa']) {
    const parametros = { [parametro]: idEmpresa };
    comprobarProhibido(await anonimo.get('api/site/Usuario/$create', parametros));

    // El administrador sí puede leerla con esos parámetros, así que la empresa existe y se rechazaba por los permisos.
    const usuario = comprobarPermitido(await admin.get('api/administrador/Usuario/$create', parametros), 200);
    expect(usuario.empresa.idEmpresa).toBe(idEmpresa);
  }

  comprobarPermitido(await anonimo.get('api/site/Usuario/$create'), 200);
});

test('IX3-2 un titulado no puede leer el currículum de otro con los valores iniciales', async ({ admin, entrar }) => {
  const sesion = await entrar(await crearUsuarioTitulado(admin));
  const propio = await crearCurriculum(sesion);
  const ajeno = await crearCurriculum(await entrar(await crearUsuarioTitulado(admin)));
  expect(ajeno.idTitulado).not.toBe(propio.idTitulado);
  const pedir = (titulado: Entidad) =>
    sesion.get('api/titulado/FormacionAcademica/$create', { 'titulado.idTitulado': titulado.idTitulado });

  comprobarProhibido(await pedir(ajeno));

  const formacion = comprobarPermitido(await pedir(propio), 200);
  expect(formacion.titulado.idTitulado).toBe(propio.idTitulado);
});

test('IX3-3 una empresa no puede quedarse con la oferta de otra al insertar', async ({ admin, entrar }) => {
  const empresaA = await crearEmpresa(admin);
  const empresaB = await crearEmpresa(admin);
  const oferta = await crearOferta(await entrar(await crearUsuarioEmpresa(admin, empresaA)), empresaA);
  const sesionB = await entrar(await crearUsuarioEmpresa(admin, empresaB));
  const ruta = `api/administrador/Oferta/${oferta.idOferta}`;
  const antes = await leer(admin, ruta);
  expect(antes.empresa.idEmpresa).toBe(empresaA.idEmpresa);

  const datos = await datosOferta(sesionB, empresaB);
  comprobarReglaNegocio(await sesionB.post('api/empresa/Oferta', { ...datos, idOferta: oferta.idOferta }), YA_TIENE_CLAVE);
  await comprobarSinCambios(admin, ruta, antes);

  const nueva = comprobarPermitido(await sesionB.post('api/empresa/Oferta', datos), 201);
  expect(nueva.idOferta).not.toBe(oferta.idOferta);
  expect(await leer(admin, `api/administrador/Oferta/${nueva.idOferta}`)).toMatchObject({
    puesto: datos.puesto,
    empresa: { idEmpresa: empresaB.idEmpresa },
  });
  await comprobarSinCambios(admin, ruta, antes);
});

test('IX3-4 un titulado no puede quedarse con la experiencia laboral de otro al insertar', async ({ admin, entrar }) => {
  const sesionVictima = await entrar(await crearUsuarioTitulado(admin));
  const victima = await crearCurriculum(sesionVictima);
  const experiencia = await crearExperiencia(sesionVictima, victima);
  const sesion = await entrar(await crearUsuarioTitulado(admin));
  const propio = await crearCurriculum(sesion);
  const ruta = `api/administrador/ExperienciaLaboral/${experiencia.idExperienciaLaboral}`;
  const antes = await leer(admin, ruta);
  expect(antes.titulado.idTitulado).toBe(victima.idTitulado);

  const datos = datosExperiencia(propio);
  comprobarReglaNegocio(
    await sesion.post('api/titulado/ExperienciaLaboral', {
      ...datos,
      idExperienciaLaboral: experiencia.idExperienciaLaboral,
    }),
    YA_TIENE_CLAVE,
  );
  await comprobarSinCambios(admin, ruta, antes);

  const nueva = comprobarPermitido(await sesion.post('api/titulado/ExperienciaLaboral', datos), 201);
  expect(nueva.idExperienciaLaboral).not.toBe(experiencia.idExperienciaLaboral);
  expect(await leer(admin, `api/administrador/ExperienciaLaboral/${nueva.idExperienciaLaboral}`)).toMatchObject({
    nombreEmpresa: datos.nombreEmpresa,
    titulado: { idTitulado: propio.idTitulado },
  });
  await comprobarSinCambios(admin, ruta, antes);
});

test('IX3-5 sin sesión no se puede modificar un usuario al registrarse', async ({ admin, anonimo, entrar }) => {
  const usuario = await crearUsuarioTitulado(admin);
  const ruta = `api/administrador/Usuario/${usuario.idIdentity}`;
  const antes = await leer(admin, ruta);

  // Con otro correo, otro nombre y otra contraseña, para que se note si se llega a modificar.
  const datos = datosUsuario('TITULADO', { nombre: 'Atacante', idIdentity: usuario.idIdentity });
  comprobarReglaNegocio(await anonimo.post('api/site/Usuario', datos), YA_TIENE_CLAVE);
  await comprobarSinCambios(admin, ruta, antes);

  // El API no devuelve la contraseña: que no ha cambiado se sabe porque el usuario sigue entrando con la suya.
  await entrar(usuario);
});

test('IX3-6 no se puede ordenar a los usuarios por su contraseña', async ({ admin, entrar }) => {
  const empresa = await crearEmpresa(admin);
  // Cada uno tiene una contraseña distinta. Se crean desordenados, para que el orden por nombre no sea el de creación.
  const berta = await crearUsuarioEmpresa(admin, empresa, { nombre: 'Berta' });
  const ana = await crearUsuarioEmpresa(admin, empresa, { nombre: 'Ana' });
  const diana = await crearUsuarioEmpresa(admin, empresa, { nombre: 'Diana' });
  const carla = await crearUsuarioEmpresa(admin, empresa, { nombre: 'Carla' });
  const porNombre = [ana, berta, carla, diana].map((usuario) => usuario.idIdentity);
  const sesion = await entrar(berta);

  const buscarIds = async (orden: string): Promise<number[]> => {
    const usuarios = await buscar(sesion, 'api/empresa/Usuario', {
      tipoUsuario: 'EMPRESA',
      'empresa.idEmpresa': empresa.idEmpresa,
      $orderby: orden,
    });
    // Se compara así para que la contraseña no salga en el mensaje de error.
    expect(usuarios.some((usuario) => 'password' in usuario), 'La contraseña no se debe enviar').toBe(false);
    return usuarios.map((usuario) => usuario.idIdentity);
  };

  // Con valores distintos, el orden ascendente y el descendente nunca coinciden: si son iguales es que no se ordena.
  const ascendente = await buscarIds('password asc');
  expect([...ascendente].sort((a, b) => a - b)).toEqual([...porNombre].sort((a, b) => a - b));
  expect(await buscarIds('password desc')).toEqual(ascendente);

  expect(await buscarIds('nombre asc')).toEqual(porNombre);
  expect(await buscarIds('nombre desc')).toEqual([...porNombre].reverse());
});

test('IX3-7 un titulado no puede ordenar los centros por su correo de contacto', async ({ admin, entrar }) => {
  const sufijo = nuevoSufijo();
  // El orden por nombre, el orden por correo y el de creación son distintos.
  const crear = (letraNombre: string, letraEmail: string) =>
    crearCentro(admin, {
      nombre: `Centro ${sufijo} ${letraNombre}`,
      contacto: { email: `${letraEmail}-${sufijo}@example.com` },
    });
  const b = await crear('B', 'c');
  const a = await crear('A', 'b');
  const d = await crear('D', 'a');
  const c = await crear('C', 'd');
  const ids = (centros: Entidad[]): number[] => centros.map((centro) => centro.idCentro);
  const porNombre = ids([a, b, c, d]);
  const porEmail = ids([d, a, b, c]);
  const filtro = { nombre$lliker: sufijo };
  const sesion = await entrar(await crearUsuarioTitulado(admin));

  const listarIds = async (orden: string): Promise<number[]> => {
    // Un titulado solo puede buscar centros sin paginar.
    const centros = await listar(sesion, 'api/titulado/Centro', { ...filtro, $orderby: orden });
    for (const centro of centros) {
      expect(centro).not.toHaveProperty('contacto');
    }
    return ids(centros);
  };

  // Con valores distintos, el orden ascendente y el descendente nunca coinciden: si son iguales es que no se ordena.
  const ascendente = await listarIds('contacto.email asc');
  expect([...ascendente].sort((x, y) => x - y)).toEqual([...porNombre].sort((x, y) => x - y));
  expect(await listarIds('contacto.email desc')).toEqual(ascendente);

  // El administrador sí ve el contacto y puede ordenar por él: al titulado se le ignora porque para él está oculto.
  const listarComoAdmin = (orden: string) => buscar(admin, 'api/administrador/Centro', { ...filtro, $orderby: orden });
  expect(ids(await listarComoAdmin('contacto.email asc'))).toEqual(porEmail);
  expect(ids(await listarComoAdmin('contacto.email desc'))).toEqual([...porEmail].reverse());

  expect(await listarIds('nombre asc')).toEqual(porNombre);
  expect(await listarIds('nombre desc')).toEqual([...porNombre].reverse());
});
