import { comprobarPermitido, comprobarProhibido, comprobarSinCambios, exigirPreparacion, leer } from '../src/comprobar';
import {
  crearCentro,
  crearDominio,
  crearEmpresa,
  crearProfesor,
  crearUsuarioEmpresa,
  modificar,
  nuevoEmail,
  nuevoSufijo,
} from '../src/datos';
import { expect, test, type Entidad, type Sesion } from '../src/sesion';

const rutaAdmin = (usuario: Entidad) => `api/administrador/Usuario/${usuario.idIdentity}`;
const rutaEmpresa = (usuario: Entidad) => `api/empresa/Usuario/${usuario.idIdentity}`;

test('PEN-1 al deshabilitar una empresa deja de valer la sesión abierta', async ({ admin, entrar }) => {
  const empresa = await crearEmpresa(admin);
  const usuario = await crearUsuarioEmpresa(admin, empresa);
  const sesion = await entrar(usuario);
  await leer(sesion, rutaEmpresa(usuario));

  const ruta = `api/administrador/Empresa/${empresa.idEmpresa}`;
  exigirPreparacion(await modificar(admin, ruta, { deshabilitada: true }), 200);
  expect((await leer(admin, ruta)).deshabilitada).toBe(true);

  comprobarProhibido(await sesion.get(rutaEmpresa(usuario)));
});

test('PEN-2 al marcar un dominio como inseguro deja de valer la sesión abierta', async ({ admin, entrar }) => {
  const dominio = `t${nuevoSufijo()}.com`;
  const usuario = await crearUsuarioEmpresa(admin, await crearEmpresa(admin), { email: `usuario@${dominio}` });
  const sesion = await entrar(usuario);
  await leer(sesion, rutaEmpresa(usuario));

  await crearDominio(admin, { dominio, tipoDominioConocido: 'INSEGURO' });

  comprobarProhibido(await sesion.get(rutaEmpresa(usuario)));
});

/** Un usuario puede cambiar otros datos de un compañero, pero no su correo, que es con lo que se recupera la cuenta. */
async function comprobarCorreoProtegido(admin: Sesion, sesion: Sesion, companyero: Entidad): Promise<void> {
  const ruta = `api/${sesion.rol}/Usuario/${companyero.idIdentity}`;
  comprobarPermitido(await modificar(sesion, ruta, { nombre: 'Nombre Cambiado' }), 200);
  const antes = await leer(admin, rutaAdmin(companyero));
  expect(antes).toMatchObject({ nombre: 'Nombre Cambiado', email: companyero.email, validadoEmail: true });

  comprobarProhibido(await modificar(sesion, ruta, { email: nuevoEmail() }));
  await comprobarSinCambios(admin, rutaAdmin(companyero), antes);
}

test('PEN-3 un usuario de empresa no puede cambiar el correo de un compañero', async ({ admin, entrar }) => {
  const empresa = await crearEmpresa(admin);
  const sesion = await entrar(await crearUsuarioEmpresa(admin, empresa));
  await comprobarCorreoProtegido(admin, sesion, await crearUsuarioEmpresa(admin, empresa));
});

test('PEN-4 un profesor no puede cambiar el correo de un compañero', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const sesion = await entrar(await crearProfesor(admin, centro));
  await comprobarCorreoProtegido(admin, sesion, await crearProfesor(admin, centro));
});

test('PEN-5 un usuario de empresa y un profesor sí pueden cambiar su propio correo', async ({ admin, entrar }) => {
  const usuarios = [
    await crearUsuarioEmpresa(admin, await crearEmpresa(admin)),
    await crearProfesor(admin, await crearCentro(admin)),
  ];
  for (const usuario of usuarios) {
    const sesion = await entrar(usuario);
    const email = nuevoEmail();
    comprobarPermitido(await modificar(sesion, `api/${sesion.rol}/Usuario/${usuario.idIdentity}`, { email }), 200);
    // El correo nuevo queda pendiente de validar.
    expect(await leer(admin, rutaAdmin(usuario))).toMatchObject({ email, validadoEmail: false });
  }
});
