import { cambiarEstadoProfesor, crearCentro, entrarComoAdministrador } from '../../src/administrador';
import { elegirCentro } from '../../src/centro';
import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { enRuta, entrar, enviarAcceso, menu, salir } from '../../src/pantalla';
import { crearCuenta, rellenarRegistro } from '../../src/registro';

// Entrar estando pendiente de aceptación responde 400.
test.use({ erroresEsperados: [/400.*\/api\/session/] });

// Lo creado no se borra (ver CLAUDE.md).
test('test-013-registro-centro', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const usuario = nuevoUsuario('registro.centro', sufijo);
  const centro = `Centro ${sufijo}`;
  const admin = await nuevaSesion();
  const page = await nuevaSesion();

  await test.step('El administrador crea el centro', async () => {
    await entrarComoAdministrador(admin);
    await crearCentro(admin, centro, `contacto.${sufijo}@example.com`);
  });

  await test.step('Rellenar el registro y el captcha → crea la cuenta', async () => {
    await rellenarRegistro(page, 'CENTRO', usuario);
    await crearCuenta(page, 'CENTRO');
  });

  await test.step('Entrar con la cuenta → pide elegir centro', async () => {
    await entrar(page, usuario, 'centro', '/pertenenciacentro');
    await expect(page.getByText('Selecciona el centro educativo al que')).toBeVisible();
    await expect(page.getByText('Actualmente no perteneces a ningún centro educativo')).toBeVisible();
    await salir(page);
  });

  await test.step('Elegir el centro → se cierra la sesión', async () => {
    await elegirCentro(page, usuario, centro);
  });

  await test.step('Intentar entrar estando pendiente → se le rechaza', async () => {
    await enviarAcceso(page, usuario);
    await expect(
      page.getByText(`No puedes entrar ya que estás a la espera de ser aceptado en el '${centro}'`),
    ).toBeVisible();
    await expect(page).toHaveURL(enRuta('site', '/login'));
  });

  await test.step('El administrador lo acepta → ya entra y ve su centro', async () => {
    await cambiarEstadoProfesor(admin, usuario, centro, { antes: 'Pendiente', despues: 'Aceptado' });
    await entrar(page, usuario, 'centro');
    await menu(page, 'Centro');
    await expect(page).toHaveURL(enRuta('centro', /^\/centro\/edit\//));
    // La pantalla tiene otro «Nombre»: el de la persona de contacto.
    await expect(page.locator('#nombre')).toHaveValue(centro);
  });
});
