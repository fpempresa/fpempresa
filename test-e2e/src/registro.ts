import type { Page } from '@playwright/test';
import { rellenarCaptcha } from './captcha';
import type { TipoUsuario, Usuario } from './datos';
import { expect } from './fixtures';
import { enRuta, formularioNuevo, pulsar } from './pantalla';

const TIPOS: Record<TipoUsuario, { opcion: RegExp; creada: string }> = {
  TITULADO: { opcion: /titulado\/a/, creada: 'como Titulado o Titulada ya está creada' },
  EMPRESA: { opcion: /Una empresa/, creada: 'como Empresa ya está creada' },
  CENTRO: { opcion: /centro educativo/, creada: 'como Centro Educativo ya está creada' },
};

/** Abre el registro desde la portada y rellena todo menos el captcha. */
export async function rellenarRegistro(page: Page, tipo: TipoUsuario, usuario: Usuario): Promise<void> {
  await page.goto('site/index.html');
  const formulario = formularioNuevo(page, 'Usuario');
  await pulsar(page, 'Regístrate');
  await formulario;
  await expect(page).toHaveURL(enRuta('site', '/createaccount/init'));

  await page.getByRole('radio', { name: TIPOS[tipo].opcion }).check();
  await page.getByLabel('Nombre', { exact: true }).fill(usuario.nombre);
  await page.getByLabel('Apellidos', { exact: true }).fill(usuario.apellidos);
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasenya);
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill(usuario.contrasenya);
  await page.getByRole('checkbox', { name: /términos de uso/ }).check();
  if (tipo === 'TITULADO') {
    await page.getByRole('checkbox', { name: /visualizar mis datos académicos/ }).check();
    // Si no se marca, el primer intento de crear la cuenta solo avisa de que no llegarán ofertas.
    await page.getByRole('checkbox', { name: /recibir información sobre las ofertas/ }).check();
  }
}

/** Resuelve el captcha, crea la cuenta y va a la pantalla de acceso. */
export async function crearCuenta(page: Page, tipo: TipoUsuario): Promise<void> {
  await rellenarCaptcha(page);
  await pulsar(page, 'Crear la cuenta');
  await expect(page).toHaveURL(enRuta('site', `/createaccount/end/${tipo}`));
  await expect(page.getByText(TIPOS[tipo].creada)).toBeVisible();
  await pulsar(page, 'Inicia sesión');
  await expect(page).toHaveURL(enRuta('site', '/login'));
}
