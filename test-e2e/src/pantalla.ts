import type { Locator, Page, Response } from '@playwright/test';
import { esperarReposo, expect } from './fixtures';

export type App = 'site' | 'administrador' | 'empresa' | 'centro' | 'titulado';

/** URL de una pantalla de una app. Las rutas llevan paréntesis, puntos y barras: se compara el texto entero o su principio. */
export function enRuta(app: App, ruta: string | RegExp): (url: URL) => boolean {
  return (url) => {
    if (!url.pathname.endsWith(`/${app}/index.html`)) {
      return false;
    }
    const actual = url.hash.replace(/^#!/, '');
    return typeof ruta === 'string' ? actual === ruta : ruta.test(actual);
  };
}

/** Rellena el formulario de acceso y lo envía, sin comprobar si se entra. */
export async function enviarAcceso(page: Page, usuario: { correo: string; contrasenya: string }): Promise<void> {
  await page.goto('site/index.html#!/login');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasenya);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

/** Entra y espera a estar en la pantalla de la app que le toca (por defecto, la principal). */
export async function entrar(
  page: Page,
  usuario: { correo: string; contrasenya: string },
  app: App,
  ruta: string | RegExp = '/',
): Promise<void> {
  await enviarAcceso(page, usuario);
  await expect(page).toHaveURL(enRuta(app, ruta));
  await expect(page.getByRole('link', { name: 'Cerrar sesión' })).toBeVisible();
}

/** Cierra la sesión y comprueba que se ha cerrado. */
export async function salir(page: Page): Promise<void> {
  // Cada respuesta del API renueva la cookie de la sesión: si alguna petición sigue pendiente al salir, su
  // respuesta vuelve a abrir la sesión recién cerrada (fallo conocido de la app). Se sale con la pantalla cargada.
  await esperarReposo(page);
  await page.getByRole('link', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(enRuta('site', '/'));
  await expect(page.getByRole('link', { name: 'Acceder' })).toBeVisible();
}

/** Pulsa una opción del menú lateral. Es una lista: así no se confunde con los enlaces iguales de la pantalla. */
export async function menu(page: Page, opcion: string): Promise<void> {
  await page.getByRole('listitem').getByRole('link', { name: opcion, exact: true }).first().click();
}

/**
 * Los formularios de alta piden al servidor un objeto vacío, que al llegar pisa lo que se haya escrito, y después las
 * listas que dependen de él. Hay que llamarla antes de la acción que abre el formulario, y esperar lo que
 * devuelve antes de rellenarlo.
 */
export async function formularioNuevo(page: Page, entidad: string): Promise<void> {
  const respuesta = await page.waitForResponse((r) => r.url().includes(`/${entidad}/$create`));
  await respuesta.finished();
  await esperarReposo(page);
}

export async function abrirAlta(page: Page, boton: string, entidad: string): Promise<void> {
  const listo = formularioNuevo(page, entidad);
  await page.getByRole('button', { name: boton, exact: true }).click();
  await listo;
}

export async function pulsar(page: Page, boton: string): Promise<void> {
  await page.getByRole('button', { name: boton, exact: true }).click();
}

/**
 * Elige un valor en una lista de la que depende otra (provincia y municipio, familia y ciclos...). La dependiente se
 * vuelve a pedir al servidor, y al llegar la respuesta pierde lo que se haya elegido en ella: hay que esperarla.
 */
export async function elegir(page: Page, lista: Locator, opcion: string): Promise<void> {
  await lista.selectOption({ label: opcion });
  await esperarReposo(page);
}

/** Las fechas llevan un calendario emergente, que se cierra con el tabulador. */
export async function rellenarFecha(campo: Locator, fecha: string): Promise<void> {
  await campo.fill(fecha);
  await campo.press('Tab');
  await expect(campo).toHaveValue(fecha);
}

/** Filas de datos de una tabla que contienen un texto. */
export function fila(page: Page, texto: string): Locator {
  return page.getByRole('row').filter({ hasText: texto });
}

/** Las filas con datos: las de cabecera no tienen celdas, sino encabezados de columna. */
export function filasDeDatos(page: Page): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('cell') });
}

/** Hace algo que abre un alert o un confirm del navegador, lo acepta y devuelve su texto. */
export async function aceptarAviso(page: Page, accion: () => Promise<unknown>): Promise<string> {
  // Se acepta desde el propio evento: un confirm bloquea la página, y la acción no acabaría nunca.
  const aviso = page.waitForEvent('dialog').then(async (dialogo) => {
    const texto = dialogo.message();
    await dialogo.accept();
    return texto;
  });
  const [texto] = await Promise.all([aviso, accion()]);
  return texto;
}

/** Espera la respuesta del API a la búsqueda de una entidad (no la de sus otras direcciones, como $schema). */
export function respuestaDeBusqueda(page: Page, entidad: string, contiene = ''): Promise<Response> {
  return page.waitForResponse((respuesta) => {
    const url = new URL(respuesta.url());
    return url.pathname.endsWith(`/${entidad}`) && [...url.searchParams.values()].some((v) => v.includes(contiene));
  });
}
