import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import { enRuta, pulsar } from '../../src/pantalla';
import { crearCuenta, rellenarRegistro } from '../../src/registro';
import { primerAccesoTitulado } from '../../src/titulado';

// El captcha equivocado a propósito: el servidor contesta con un 400. Va en una sola expresión porque Playwright confunde
// una lista de dos con su formato [valor, opciones].
test.use({
  erroresEsperados: [
    /^respuesta: 400 POST .*\/api\/site\/Usuario .*El texto de la imagen no es correcto|^console\.error: .*status of 400.*\/api\/site\/Usuario$/s,
  ],
});

// Lo creado no se borra (ver CLAUDE.md).
test('test-011-registro-titulado', async ({ page }) => {
  const usuario = nuevoUsuario('registro.titulado', nuevoSufijo());

  await test.step('Rellenar el registro con el captcha mal → no crea la cuenta y pide otro', async () => {
    await rellenarRegistro(page, 'TITULADO', usuario);
    const captcha = page.getByLabel('Escribe el texto de la siguiente imagen');
    // El 0 no sale nunca en los captchas.
    await captcha.fill('00000');
    await pulsar(page, 'Crear la cuenta');
    await expect(page.getByText('El texto de la imagen no es correcto')).toBeVisible();
    await expect(page).toHaveURL(enRuta('site', '/createaccount/init'));
    // Se vacía cuando llega el captcha nuevo.
    await expect(captcha).toHaveValue('');
  });

  await test.step('Escribir bien el captcha nuevo → crea la cuenta', async () => {
    await crearCuenta(page, 'TITULADO');
  });

  await test.step('Entrar con la cuenta → pide los datos personales', async () => {
    await primerAccesoTitulado(page, usuario);
  });
});
