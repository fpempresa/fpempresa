import { comprobarPermitido, comprobarProhibido, comprobarSinCambios, leer } from '../src/comprobar';
import { crearCentro, crearEmpresa, crearOferta, crearProfesor, crearUsuarioEmpresa, modificar } from '../src/datos';
import { expect, test, type Entidad, type Sesion } from '../src/sesion';

const rutaAdmin = (oferta: Entidad) => `api/administrador/Oferta/${oferta.idOferta}`;
const rutaCentro = (oferta: Entidad) => `api/centro/Oferta/${oferta.idOferta}`;
const rutaEmpresa = (oferta: Entidad) => `api/empresa/Oferta/${oferta.idOferta}`;

const idsCiclos = (oferta: Entidad): number[] => (oferta.ciclos ?? []).map((ciclo: Entidad) => ciclo.idCiclo);

/**
 * Lee la oferta como administrador antes del ataque y comprueba de quién es.
 * También comprueba que quien va a modificarla recibe sus ciclos: si no, el PUT los borraría y se rechazaría por eso.
 */
async function leerAntes(admin: Sesion, sesion: Sesion, oferta: Entidad, empresa: Entidad): Promise<Entidad> {
  const antes = await leer(admin, rutaAdmin(oferta));
  expect(antes.empresa.idEmpresa).toBe(empresa.idEmpresa);
  expect(idsCiclos(antes)).toHaveLength(1);
  expect(idsCiclos(await leer(sesion, `api/${sesion.rol}/Oferta/${oferta.idOferta}`))).toEqual(idsCiclos(antes));
  return antes;
}

/** El uso legítimo de OFE-2 y OFE-3: el profesor pasa la oferta a otra empresa de su mismo centro. */
async function comprobarCambioDentroDelCentro(
  admin: Sesion,
  sesion: Sesion,
  oferta: Entidad,
  antes: Entidad,
  otraEmpresa: Entidad,
): Promise<void> {
  comprobarPermitido(
    await modificar(sesion, rutaCentro(oferta), { empresa: { idEmpresa: otraEmpresa.idEmpresa } }),
    200,
  );
  const despues = await leer(admin, rutaAdmin(oferta));
  expect(despues).toMatchObject({ puesto: antes.puesto, empresa: { idEmpresa: otraEmpresa.idEmpresa } });
  expect(idsCiclos(despues)).toEqual(idsCiclos(antes));
}

test('OFE-1 una empresa no puede pasar su oferta a otra empresa', async ({ admin, entrar }) => {
  const empresaA = await crearEmpresa(admin);
  const empresaB = await crearEmpresa(admin);
  const sesion = await entrar(await crearUsuarioEmpresa(admin, empresaA));
  const oferta = await crearOferta(sesion, empresaA);
  const antes = await leerAntes(admin, sesion, oferta, empresaA);

  comprobarProhibido(await modificar(sesion, rutaEmpresa(oferta), { empresa: { idEmpresa: empresaB.idEmpresa } }));
  await comprobarSinCambios(admin, rutaAdmin(oferta), antes);

  const puesto = `${antes.puesto} cambiado`;
  comprobarPermitido(await modificar(sesion, rutaEmpresa(oferta), { puesto }), 200);
  const despues = await leer(admin, rutaAdmin(oferta));
  expect(despues).toMatchObject({ puesto, empresa: { idEmpresa: empresaA.idEmpresa } });
  expect(idsCiclos(despues)).toEqual(idsCiclos(antes));
});

test('OFE-2 un profesor no puede pasar una oferta a una empresa de otro centro', async ({ admin, entrar }) => {
  const centroA = await crearCentro(admin);
  const centroB = await crearCentro(admin);
  const empresaA = await crearEmpresa(admin, { centro: { idCentro: centroA.idCentro } });
  const otraEmpresaA = await crearEmpresa(admin, { centro: { idCentro: centroA.idCentro } });
  const empresaB = await crearEmpresa(admin, { centro: { idCentro: centroB.idCentro } });
  expect(empresaB.centro.idCentro).toBe(centroB.idCentro);
  const sesion = await entrar(await crearProfesor(admin, centroA));
  const oferta = await crearOferta(sesion, empresaA);
  const antes = await leerAntes(admin, sesion, oferta, empresaA);

  comprobarProhibido(await modificar(sesion, rutaCentro(oferta), { empresa: { idEmpresa: empresaB.idEmpresa } }));
  await comprobarSinCambios(admin, rutaAdmin(oferta), antes);

  await comprobarCambioDentroDelCentro(admin, sesion, oferta, antes, otraEmpresaA);
});

test('OFE-3 un profesor no puede pasar una oferta a una empresa sin centro', async ({ admin, entrar }) => {
  const centro = await crearCentro(admin);
  const empresa = await crearEmpresa(admin, { centro: { idCentro: centro.idCentro } });
  const otraEmpresa = await crearEmpresa(admin, { centro: { idCentro: centro.idCentro } });
  const empresaSinCentro = await crearEmpresa(admin);
  expect(empresaSinCentro.centro ?? null).toBeNull();
  const sesion = await entrar(await crearProfesor(admin, centro));
  const oferta = await crearOferta(sesion, empresa);
  const antes = await leerAntes(admin, sesion, oferta, empresa);

  comprobarProhibido(
    await modificar(sesion, rutaCentro(oferta), { empresa: { idEmpresa: empresaSinCentro.idEmpresa } }),
  );
  await comprobarSinCambios(admin, rutaAdmin(oferta), antes);

  await comprobarCambioDentroDelCentro(admin, sesion, oferta, antes, otraEmpresa);
});
