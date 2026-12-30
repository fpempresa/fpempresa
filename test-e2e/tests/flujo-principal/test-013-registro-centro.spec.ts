import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { entrar } from '../../src/pantalla';
import { crearCuenta, rellenarRegistro } from '../../src/registro';

// Lo creado no se borra (ver CLAUDE.md).
test('test-013-registro-centro', async ({ page }) => {
  const usuario = nuevoUsuario('registro.centro', nuevoSufijo());

  await test.step('Rellenar el registro y el captcha → crea la cuenta', async () => {
    await rellenarRegistro(page, 'CENTRO', usuario);
    await crearCuenta(page, 'CENTRO');
  });

  await test.step('Entrar con la cuenta → pide elegir centro', async () => {
    await entrar(page, usuario, 'centro', '/pertenenciacentro');
    await expect(page.getByText('Selecciona el centro educativo al que')).toBeVisible();
  });
});
