import { ADMINISTRADOR } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { entrar, salir } from '../../src/pantalla';

// No crea nada: solo entra y sale.
test('test-001-administrador-entra', async ({ page }) => {
  await test.step('Entrar como administrador → lleva a su app', async () => {
    await entrar(page, ADMINISTRADOR, 'administrador');
    await expect(page.getByRole('heading', { name: 'Bienvenido Administrador' })).toBeVisible();
    await expect(page.getByRole('listitem').getByRole('link', { name: 'Centros', exact: true })).toBeVisible();
  });

  await test.step('Cerrar la sesión → vuelve a site, sin sesión', async () => {
    await salir(page);
    await expect(page.getByRole('button', { name: 'Regístrate' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Cerrar sesión' })).toHaveCount(0);
  });
});
