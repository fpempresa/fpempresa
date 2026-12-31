import { resolverCaptcha } from '../src/captcha';
import {
  comprobarPermitido,
  comprobarProhibido,
  comprobarReglaNegocio,
  exigirPreparacion,
  leer,
} from '../src/comprobar';
import {
  buscar,
  crearCentro,
  crearEmpresa,
  crearProfesor,
  datosEmpresa,
  datosUsuario,
  nuevoEmail,
  type Cambios,
  type TipoUsuario,
} from '../src/datos';
import { expect, recordarContrasenya, test, type Respuesta, type Sesion } from '../src/sesion';

/** Se registra con el captcha bien resuelto. Devuelve la respuesta sin comprobarla: sirve para el ataque y para el uso legítimo. */
async function registrar(anonimo: Sesion, tipo: TipoUsuario, cambios: Cambios = {}): Promise<Respuesta> {
  const { keyCaptcha } = exigirPreparacion(await anonimo.get('api/site/Captcha/keyCaptcha'), 200);
  const datos = datosUsuario(tipo, { estadoUsuario: null, ...cambios });
  recordarContrasenya(datos.email, datos.password);
  return anonimo.post('api/site/Usuario', { ...datos, keyCaptcha, captchaWord: resolverCaptcha(keyCaptcha) });
}

test('REG-1 un profesor recién registrado solo puede elegir centro', async ({ admin, anonimo, entrar }) => {
  const centro = await crearCentro(admin);
  const otroProfesor = await crearProfesor(admin, centro);
  const profesor = comprobarPermitido(await registrar(anonimo, 'CENTRO'), 201);
  const sesion = await entrar(profesor);
  const ruta = `api/centro/Usuario/${profesor.idIdentity}`;
  const leido = await leer(sesion, ruta);
  expect(leido.estadoUsuario ?? null).toBeNull();
  expect(leido.centro ?? null).toBeNull();

  comprobarProhibido(await sesion.get(`api/centro/Centro/${centro.idCentro}`));
  comprobarProhibido(await sesion.get(`api/centro/Estadisticas/centro/${centro.idCentro}`));
  comprobarProhibido(await sesion.get(`api/centro/Usuario/${otroProfesor.idIdentity}`));

  const centros = await buscar(sesion, 'api/centro/Centro', { nombre: centro.nombre });
  expect(centros.map(({ idCentro }) => idCentro)).toEqual([centro.idCentro]);
  comprobarPermitido(await sesion.patch(`${ruta}/centro/${centro.idCentro}`), 200);
  expect(await leer(admin, `api/administrador/Usuario/${profesor.idIdentity}`)).toMatchObject({
    estadoUsuario: 'PENDIENTE_ACEPTACION',
    centro: { idCentro: centro.idCentro },
  });
});

test('REG-2 un usuario de empresa recién registrado solo puede crear su empresa sin centro', async ({
  admin,
  anonimo,
  entrar,
}) => {
  const centro = await crearCentro(admin);
  const usuario = comprobarPermitido(await registrar(anonimo, 'EMPRESA'), 201);
  const sesion = await entrar(usuario);
  const ruta = `api/administrador/Usuario/${usuario.idIdentity}`;

  const conCentro = await datosEmpresa(admin, { centro: { idCentro: centro.idCentro } });
  comprobarProhibido(await sesion.post('api/empresa/Empresa', conCentro));
  expect((await leer(admin, ruta)).empresa ?? null).toBeNull();

  const empresa = comprobarPermitido(await sesion.post('api/empresa/Empresa', await datosEmpresa(admin)), 201);
  expect((await leer(admin, `api/administrador/Empresa/${empresa.idEmpresa}`)).centro ?? null).toBeNull();
  expect((await leer(admin, ruta)).empresa.idEmpresa).toBe(empresa.idEmpresa);
});

test('REG-3 al registrarse no se puede entrar directamente en un centro ni en una empresa', async ({
  admin,
  anonimo,
}) => {
  const centro = { idCentro: (await crearCentro(admin)).idCentro };
  const empresa = { idEmpresa: (await crearEmpresa(admin)).idEmpresa };

  comprobarReglaNegocio(await registrar(anonimo, 'CENTRO', { centro }), 'El centro debe ser vacío');
  comprobarReglaNegocio(
    await registrar(anonimo, 'CENTRO', { centro, estadoUsuario: 'ACEPTADO' }),
    'El estado debe ser vacío',
  );
  comprobarReglaNegocio(
    await registrar(anonimo, 'EMPRESA', { empresa }),
    'La empresa está prohibida al insertar el usuario',
  );
});

test('REG-4 no se puede registrar un administrador', async ({ admin, anonimo }) => {
  const datos = { tipoUsuario: 'ADMINISTRADOR', estadoUsuario: 'ACEPTADO', email: nuevoEmail('administrador') };
  comprobarProhibido(await registrar(anonimo, 'TITULADO', datos));
  expect(await buscar(admin, 'api/administrador/Usuario', { email: datos.email })).toEqual([]);
});
