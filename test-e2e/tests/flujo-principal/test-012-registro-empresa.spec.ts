import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { entrar } from '../../src/pantalla';
import { crearCuenta, rellenarRegistro } from '../../src/registro';

// Lo creado no se borra (ver CLAUDE.md).
test('test-012-registro-empresa', async ({ page }) => {
  const usuario = nuevoUsuario('registro.empresa', nuevoSufijo());

  await test.step('Rellenar el registro y el captcha → crea la cuenta', async () => {
    await rellenarRegistro(page, 'EMPRESA', usuario);
    await crearCuenta(page, 'EMPRESA');
  });

  await test.step('Entrar con la cuenta → pide los datos de la empresa', async () => {
    await entrar(page, usuario, 'empresa', '/empresa/new');
    await expect(page.getByLabel('Nombre comercial')).toBeVisible();
  });
});
