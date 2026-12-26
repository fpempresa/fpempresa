import { comprobarPermitido, comprobarProhibido } from '../src/comprobar';
import {
  crearCentro,
  crearCurriculum,
  crearEmpresa,
  crearFormacion,
  crearProfesor,
  crearUsuarioEmpresa,
  crearUsuarioTitulado,
} from '../src/datos';
import { expect, test } from '../src/sesion';

test('HUMO-1 entra el administrador', async ({ admin }) => {
  const usuario = comprobarPermitido(await admin.get('api/session'), 200);
  expect(usuario.tipoUsuario).toBe('ADMINISTRADOR');
});

test('HUMO-2 una URL de administrador sin sesión da 403', async ({ admin, anonimo }) => {
  comprobarProhibido(await anonimo.get('api/administrador/Centro', { $pagenumber: 0, $pagesize: 20 }));
  comprobarPermitido(await admin.get('api/administrador/Centro', { $pagenumber: 0, $pagesize: 20 }), 200);
});

test('HUMO-3 se crea una empresa y entra su usuario', async ({ admin, entrar }) => {
  const empresa = await crearEmpresa(admin);
  const usuario = await crearUsuarioEmpresa(admin, empresa);

  const sesion = await entrar(usuario);

  const leido = comprobarPermitido(await sesion.get(`api/empresa/Usuario/${usuario.idIdentity}`), 200);
  expect(leido).toMatchObject({ email: usuario.email, estadoUsuario: 'ACEPTADO', empresa: { idEmpresa: empresa.idEmpresa } });
});

test('HUMO-4 se crea un centro y entra su profesor', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const profesor = await crearProfesor(admin, centro);

  const sesion = await entrar(profesor);

  const leido = comprobarPermitido(await sesion.get(`api/centro/Usuario/${profesor.idIdentity}`), 200);
  expect(leido).toMatchObject({ email: profesor.email, estadoUsuario: 'ACEPTADO', centro: { idCentro: centro.idCentro } });
});

test('HUMO-5 se crea un titulado con currículum y formación, y entra', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const usuario = await crearUsuarioTitulado(admin);
  const sesion = await entrar(usuario);

  const titulado = await crearCurriculum(sesion);
  const formacion = await crearFormacion(sesion, titulado, centro);

  const leido = comprobarPermitido(await sesion.get(`api/titulado/Usuario/${usuario.idIdentity}`), 200);
  expect(leido.titulado.idTitulado).toBe(titulado.idTitulado);
  const formacionLeida = comprobarPermitido(
    await sesion.get(`api/titulado/FormacionAcademica/${formacion.idFormacionAcademica}`),
    200,
  );
  expect(formacionLeida).toMatchObject({
    titulado: { idTitulado: titulado.idTitulado },
    centro: { idCentro: centro.idCentro },
  });
});
