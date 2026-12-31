import { comprobarPermitido, comprobarProhibido, comprobarSinCambios, leer } from '../src/comprobar';
import { crearCentro, crearEmpresa, crearProfesor, crearUsuarioEmpresa, modificar } from '../src/datos';
import { expect, test } from '../src/sesion';

test('EMP-1 un usuario de empresa no puede asignar su empresa a un centro', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const empresa = await crearEmpresa(admin);
  const sesion = await entrar(await crearUsuarioEmpresa(admin, empresa));
  const ruta = `api/empresa/Empresa/${empresa.idEmpresa}`;
  const rutaEmpresaAdmin = `api/administrador/Empresa/${empresa.idEmpresa}`;
  const antes = await leer(admin, rutaEmpresaAdmin);
  expect(antes.centro ?? null).toBeNull();

  // El uso legítimo va primero: así el 403 de después no se debe a que no pueda modificar su empresa.
  comprobarPermitido(await modificar(sesion, ruta, { nombreComercial: antes.nombreComercial }), 200);
  await comprobarSinCambios(admin, rutaEmpresaAdmin, antes);

  comprobarProhibido(await modificar(sesion, ruta, { centro: { idCentro: centro.idCentro } }));
  await comprobarSinCambios(admin, rutaEmpresaAdmin, antes);
});

test('EMP-2 el usuario de una empresa de un centro no puede cambiarla de centro ni quitárselo', async ({
  admin,
  entrar,
}) => {
  const centroA = await crearCentro(admin);
  const centroB = await crearCentro(admin);
  const empresa = await crearEmpresa(admin, { centro: { idCentro: centroA.idCentro } });
  const sesion = await entrar(await crearUsuarioEmpresa(admin, empresa));
  const ruta = `api/empresa/Empresa/${empresa.idEmpresa}`;
  const rutaEmpresaAdmin = `api/administrador/Empresa/${empresa.idEmpresa}`;

  comprobarPermitido(await modificar(sesion, ruta, { nombreComercial: 'Nombre Cambiado' }), 200);
  const antes = await leer(admin, rutaEmpresaAdmin);
  expect(antes).toMatchObject({ nombreComercial: 'Nombre Cambiado', centro: { idCentro: centroA.idCentro } });

  for (const centro of [{ idCentro: centroB.idCentro }, null]) {
    comprobarProhibido(await modificar(sesion, ruta, { centro }));
    await comprobarSinCambios(admin, rutaEmpresaAdmin, antes);
  }
});

test('EMP-3 un profesor no puede pasar una empresa de su centro a otro centro', async ({ admin, entrar }) => {
  const centroA = await crearCentro(admin);
  const centroB = await crearCentro(admin);
  const empresa = await crearEmpresa(admin, { centro: { idCentro: centroA.idCentro } });
  const sesion = await entrar(await crearProfesor(admin, centroA));
  const rutaEmpresaAdmin = `api/administrador/Empresa/${empresa.idEmpresa}`;
  const antes = await leer(admin, rutaEmpresaAdmin);
  expect(antes.centro.idCentro).toBe(centroA.idCentro);

  // Hoy responde 200 y no cambia el centro (en Empresa.hbm.xml es update="false"). Lo que importa es que siga en el suyo.
  await modificar(sesion, `api/centro/Empresa/${empresa.idEmpresa}`, { centro: { idCentro: centroB.idCentro } });
  await comprobarSinCambios(admin, rutaEmpresaAdmin, antes);
});
