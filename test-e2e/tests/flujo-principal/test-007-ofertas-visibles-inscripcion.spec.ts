import { nuevoSufijo } from '../../src/datos';
import { inscribirEnLasDos, prepararCentroB, prepararEscenario, publicarOfertasGa } from '../../src/escenario';
import { test } from '../../src/fixtures';
import { comprobarOfertasInscritas, comprobarOfertasVisibles } from '../../src/inscripcion';

// Lo creado no se borra (ver CLAUDE.md).
test('test-007-ofertas-visibles-inscripcion', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();

  const escenario = await test.step('Preparar empresa, centros A y B, titulado DAW del centro A y seis ofertas', async () => {
    const preparado = await prepararEscenario(nuevaSesion, sufijo);
    await publicarOfertasGa(preparado);
    await prepararCentroB(preparado.admin, await nuevaSesion(), sufijo);
    return preparado;
  });
  const { titulado, ofertas } = escenario;

  await test.step('«Todas las ofertas» → solo las DAW de la empresa sin centro y de su centro', async () => {
    await comprobarOfertasInscritas(titulado, []);
    await comprobarOfertasVisibles(titulado, sufijo, [ofertas.empDaw, ofertas.aDaw]);
  });

  await test.step('Inscribirse en las dos → aviso en la de empresa, y diálogo con el contacto en la de centro', async () => {
    await inscribirEnLasDos(escenario);
  });

  await test.step('Las dos salen en «Ofertas inscritas» y ya no en «Todas las ofertas»', async () => {
    await comprobarOfertasInscritas(titulado, [ofertas.empDaw, ofertas.aDaw]);
    await comprobarOfertasVisibles(titulado, sufijo, []);
  });
});
