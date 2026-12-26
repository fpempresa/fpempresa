import {
  buscarCentro,
  cambiarEstadoProfesor,
  crearCentro,
  crearUsuario,
  entrarComoAdministrador,
} from '../../src/administrador';
import { elegirCentro } from '../../src/centro';
import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { enRuta, entrar, enviarAcceso, menu } from '../../src/pantalla';

// Entrar estando pendiente de aceptación responde 400.
test.use({ erroresEsperados: [/400.*\/api\/session/] });

// No se prueba el registro público, que pide un captcha. El servidor no deja al administrador crear un profesor sin
// centro, así que se crea en el otro centro y se le rechaza en él: entonces la app lo lleva a elegir centro, como a
// un profesor recién registrado. Lo creado no se borra (ver CLAUDE.md).
test('test-003-centros-profesores', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const profesores = ['A', 'B'].map((letra) => ({
    letra,
    centro: `Centro ${letra} ${sufijo}`,
    otroCentro: `Centro ${letra === 'A' ? 'B' : 'A'} ${sufijo}`,
    contacto: `contacto.${letra.toLowerCase()}.${sufijo}@example.com`,
    usuario: nuevoUsuario(`profesor.${letra.toLowerCase()}`, sufijo),
  }));
  const admin = await nuevaSesion();
  await entrarComoAdministrador(admin);

  await test.step('El administrador crea los dos centros → salen en el listado', async () => {
    for (const { centro, contacto } of profesores) {
      await crearCentro(admin, centro, contacto);
      await buscarCentro(admin, centro);
    }
  });

  await test.step('El administrador crea a cada profesor en el otro centro y lo rechaza en él', async () => {
    for (const { usuario, otroCentro } of profesores) {
      await crearUsuario(admin, 'CENTRO', usuario, otroCentro);
      await cambiarEstadoProfesor(admin, usuario, otroCentro, { antes: 'Aceptado', despues: 'Rechazado' });
    }
  });

  for (const { letra, centro, contacto, usuario } of profesores) {
    const page = await nuevaSesion();

    await test.step(`El profesor ${letra} elige su centro → se cierra su sesión`, async () => {
      await elegirCentro(page, usuario, centro);
    });

    await test.step(`El profesor ${letra} intenta entrar estando pendiente → se le rechaza`, async () => {
      await enviarAcceso(page, usuario);
      await expect(
        page.getByText(`No puedes entrar ya que estás a la espera de ser aceptado en el '${centro}'`),
      ).toBeVisible();
      await expect(page).toHaveURL(enRuta('site', '/login'));
    });

    await test.step(`El administrador ve al profesor ${letra} pendiente en su centro y lo acepta`, async () => {
      await cambiarEstadoProfesor(admin, usuario, centro, { antes: 'Pendiente', despues: 'Aceptado' });
    });

    await test.step(`El profesor ${letra} ya entra → en «Centro» ve el suyo`, async () => {
      await entrar(page, usuario, 'centro');
      await menu(page, 'Centro');
      await expect(page).toHaveURL(enRuta('centro', /^\/centro\/edit\//));
      // La pantalla tiene otro «Nombre»: el de la persona de contacto.
      await expect(page.locator('#nombre')).toHaveValue(centro);
      await expect(page.getByLabel('Correo electrónico', { exact: true })).toHaveValue(contacto);
    });
  }
});
