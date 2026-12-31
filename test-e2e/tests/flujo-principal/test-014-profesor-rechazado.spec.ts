import { cambiarEstadoProfesor, crearCentro, crearUsuario, entrarComoAdministrador } from '../../src/administrador';
import { elegirCentro } from '../../src/centro';
import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { aceptarAviso, enRuta, entrar, menu, salir } from '../../src/pantalla';

// Lo que se le prohíbe lo prueba test-api (rechazados.spec.ts); aquí, lo que todavía puede hacer. Que puede
// elegir otro centro lo prueba test-003; aquí vuelve a pedir el mismo. Lo creado no se borra (ver CLAUDE.md).
test('test-014-profesor-rechazado', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const profesor = nuevoUsuario('rechazado', sufijo);
  const centro = `Centro ${sufijo}`;
  const contrasenyaNueva = 'Cambiada#2026';
  const admin = await nuevaSesion();
  const page = await nuevaSesion();

  await test.step('El administrador crea el centro y su profesor, y lo rechaza', async () => {
    await entrarComoAdministrador(admin);
    await crearCentro(admin, centro, `contacto.${sufijo}@example.com`);
    await crearUsuario(admin, 'CENTRO', profesor, centro);
    await cambiarEstadoProfesor(admin, profesor, centro, { antes: 'Aceptado', despues: 'Rechazado' });
  });

  await test.step('El profesor rechazado entra → la app lo lleva a elegir centro', async () => {
    await entrar(page, profesor, 'centro', '/pertenenciacentro');
    await expect(page.getByText(`Actualmente perteneces al centro educativo '${centro}'`)).toBeVisible();
  });

  await test.step('Cambiar su contraseña → entra con la nueva', async () => {
    await menu(page, 'Cambiar mi contraseña');
    const dialogo = page.getByRole('dialog');
    await dialogo.getByLabel('Contraseña Actual', { exact: true }).fill(profesor.contrasenya);
    await dialogo.getByLabel('Nueva Contraseña', { exact: true }).fill(contrasenyaNueva);
    await dialogo.getByLabel('Confirmar contraseña', { exact: true }).fill(contrasenyaNueva);
    const aviso = await aceptarAviso(page, () =>
      dialogo.getByRole('button', { name: 'Cambiar Contraseña', exact: true }).click(),
    );
    expect(aviso).toBe('Su contraseña ha sido cambiada correctamente');
    await expect(dialogo).toBeHidden();
    await salir(page);
    profesor.contrasenya = contrasenyaNueva;
    await entrar(page, profesor, 'centro', '/pertenenciacentro');
    await salir(page);
  });

  await test.step('Volver a pedir el mismo centro → queda pendiente, lo aceptan y ya entra', async () => {
    await elegirCentro(page, profesor, centro);
    await cambiarEstadoProfesor(admin, profesor, centro, { antes: 'Pendiente', despues: 'Aceptado' });
    await entrar(page, profesor, 'centro');
    await menu(page, 'Centro');
    await expect(page).toHaveURL(enRuta('centro', /^\/centro\/edit\//));
    // La pantalla tiene otro «Nombre»: el de la persona de contacto.
    await expect(page.locator('#nombre')).toHaveValue(centro);
  });
});
