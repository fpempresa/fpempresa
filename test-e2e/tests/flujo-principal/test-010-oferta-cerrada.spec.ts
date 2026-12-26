import { nuevoSufijo } from '../../src/datos';
import { prepararEscenario } from '../../src/escenario';
import { test, expect } from '../../src/fixtures';
import { abrirVisible, comprobarInscrito, comprobarOfertasVisibles } from '../../src/inscripcion';
import { abrirOferta } from '../../src/ofertas';
import { enRuta, pulsar } from '../../src/pantalla';

const CERRADA = 'Oferta cerrada. Ya no se permitirá añadir nuevos candidatos.';

// Lo creado no se borra (ver CLAUDE.md).
test('test-010-oferta-cerrada', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const { empresa, titulado, ofertas } = await test.step('Preparar las dos ofertas que ve el titulado', () =>
    prepararEscenario(nuevaSesion, sufijo),
  );

  const idOferta = await test.step('Titulado: con la oferta abierta → puede inscribirse', async () => {
    await comprobarOfertasVisibles(titulado, sufijo, [ofertas.empDaw, ofertas.aDaw]);
    const id = await abrirVisible(titulado, ofertas.empDaw);
    await comprobarInscrito(titulado, false);
    return id;
  });

  await test.step('Empresa: marcar la oferta como cerrada → al volver a abrirla sigue marcada', async () => {
    await abrirOferta(empresa, 'empresa', ofertas.empDaw);
    await expect(empresa.getByRole('checkbox', { name: CERRADA })).not.toBeChecked();
    await empresa.getByRole('checkbox', { name: CERRADA }).check();
    await pulsar(empresa, 'Actualizar');
    await expect(empresa).toHaveURL(enRuta('empresa', '/oferta/search'));
    await abrirOferta(empresa, 'empresa', ofertas.empDaw);
    await expect(empresa.getByRole('checkbox', { name: CERRADA })).toBeChecked();
  });

  await test.step('Titulado: «Todas las ofertas» → solo queda la del centro', async () => {
    await comprobarOfertasVisibles(titulado, sufijo, [ofertas.aDaw]);
  });

  await test.step('Titulado: abrir por URL la oferta cerrada → se ve, pero sin el botón de inscribirse', async () => {
    await titulado.goto(`titulado/index.html#!/oferta/view_todas/${idOferta}`);
    await expect(titulado.getByLabel('Puesto', { exact: true })).toHaveValue(ofertas.empDaw);
    await expect(titulado.getByRole('checkbox', { name: CERRADA })).toBeChecked();
    await expect(titulado.getByRole('button', { name: 'Salir', exact: true })).toBeVisible();
    await expect(titulado.getByRole('button', { name: 'Inscribirse en la oferta' })).toBeHidden();
  });
});
