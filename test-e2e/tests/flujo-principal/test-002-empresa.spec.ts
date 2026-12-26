import { crearEmpresa, crearUsuario, entrarComoAdministrador } from '../../src/administrador';
import { MUNICIPIO, PROVINCIA, nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { enRuta, entrar, menu, salir } from '../../src/pantalla';

// No se prueba el registro público, que pide un captcha, ni la pantalla en la que el usuario crea su empresa
// en el primer acceso: solo llega a ella quien se registra, porque el servidor no deja al administrador crear un
// usuario de empresa sin empresa. Lo creado no se borra (ver CLAUDE.md).
test('test-002-empresa', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const usuario = nuevoUsuario('empresa', sufijo);
  const empresa = `Empresa ${sufijo}`;
  const admin = await nuevaSesion();
  const page = await nuevaSesion();

  await test.step('El administrador crea la empresa, sin CIF ni centro, y su usuario', async () => {
    await entrarComoAdministrador(admin);
    await crearEmpresa(admin, empresa, usuario);
    await crearUsuario(admin, 'EMPRESA', usuario, empresa);
  });

  await test.step('El usuario entra → panel de control de su empresa y menú «Ofertas»', async () => {
    await entrar(page, usuario, 'empresa', '/');
    await expect(page.getByRole('heading', { name: empresa })).toBeVisible();
    await expect(page.getByRole('listitem').getByRole('link', { name: 'Ofertas', exact: true })).toBeVisible();
  });

  await test.step('Menú «Empresa» → sus datos y su contacto', async () => {
    await menu(page, 'Empresa');
    await expect(page).toHaveURL(enRuta('empresa', /^\/empresa\/edit\//));
    await expect(page.getByLabel('Nombre comercial')).toHaveValue(empresa);
    await expect(page.getByLabel('Razon social')).toHaveValue(empresa);
    await expect(page.getByLabel('Provincia', { exact: true }).locator('option:checked')).toHaveText(PROVINCIA);
    await expect(page.getByLabel('Municipio', { exact: true }).locator('option:checked')).toHaveText(MUNICIPIO);
    await expect(page.getByLabel('Persona de contacto')).toHaveValue(`${usuario.nombre} ${usuario.apellidos}`);
    await expect(page.getByLabel('Correo electrónico', { exact: true })).toHaveValue(usuario.correo);
  });

  await test.step('Salir y volver a entrar → otra vez el panel de control', async () => {
    await salir(page);
    await entrar(page, usuario, 'empresa', '/');
    await expect(page.getByRole('heading', { name: empresa })).toBeVisible();
  });
});
