import { comprobarPermitido, comprobarReglaNegocio, comprobarSinCambios, leer } from '../src/comprobar';
import { crearDominio, datosDominio, listar, modificar } from '../src/datos';
import { expect, test, type Entidad, type Sesion } from '../src/sesion';

const RUTA = 'api/administrador/DominioConocido';
const rutaDominio = (dominio: Entidad) => `${RUTA}/${dominio.idDominioConocido}`;
const mensajeRepetido = (nombre: string) => `Ya existe el dominio '${nombre}'`;

/** Comprueba que con el nombre de ese dominio solo existe él. */
async function comprobarUnico(admin: Sesion, dominio: Entidad): Promise<void> {
  const encontrados = await listar(admin, RUTA, { dominio: dominio.dominio });
  expect(
    encontrados.map(({ idDominioConocido, dominio: nombre }) => ({ idDominioConocido, nombre })),
    `Tiene que haber un solo dominio '${dominio.dominio}'`,
  ).toEqual([{ idDominioConocido: dominio.idDominioConocido, nombre: dominio.dominio }]);
}

test('DOM-1 no se puede crear dos veces el mismo dominio', async ({ admin }) => {
  const datos = datosDominio();
  const dominio = await crearDominio(admin, datos);
  const antes = await leer(admin, rutaDominio(dominio));
  expect(antes).toMatchObject(datos);
  await comprobarUnico(admin, dominio);

  comprobarReglaNegocio(await admin.post(RUTA, datos), mensajeRepetido(datos.dominio));
  await comprobarUnico(admin, dominio);
  await comprobarSinCambios(admin, rutaDominio(dominio), antes);

  const otrosDatos = datosDominio();
  const otro = comprobarPermitido(await admin.post(RUTA, otrosDatos), 201);
  expect(await leer(admin, rutaDominio(otro))).toMatchObject(otrosDatos);
});

test('DOM-2 no se puede renombrar un dominio con el nombre de otro', async ({ admin }) => {
  const dominio = await crearDominio(admin);
  const otro = await crearDominio(admin);
  const antes = await leer(admin, rutaDominio(dominio));
  expect(antes).toMatchObject({ dominio: dominio.dominio, tipoDominioConocido: 'CONFIABLE' });

  comprobarReglaNegocio(
    await modificar(admin, rutaDominio(dominio), { dominio: otro.dominio }),
    mensajeRepetido(otro.dominio),
  );
  await comprobarSinCambios(admin, rutaDominio(dominio), antes);
  await comprobarUnico(admin, otro);

  comprobarPermitido(await modificar(admin, rutaDominio(dominio), { tipoDominioConocido: 'INSEGURO' }), 200);
  expect(await leer(admin, rutaDominio(dominio))).toMatchObject({
    dominio: dominio.dominio,
    tipoDominioConocido: 'INSEGURO',
  });
});
