import type { Page } from '@playwright/test';
import { crearCentro, crearUsuario } from './administrador';
import { MUNICIPIO, PROVINCIA, nuevoUsuario, type Usuario } from './datos';
import { expect } from './fixtures';
import { abrirAlta, aceptarAviso, elegir, enRuta, entrar, fila, filasDeDatos, menu, pulsar } from './pantalla';

/**
 * Un profesor sin centro, o rechazado en el que tenía, solo puede elegir centro. Al elegirlo se cierra su
 * sesión y queda pendiente de que lo acepten.
 */
export async function elegirCentro(page: Page, profesor: Usuario, centro: string): Promise<void> {
  await entrar(page, profesor, 'centro', '/pertenenciacentro');
  // La lista de provincias de esta pantalla no tiene etiqueta.
  await elegir(page, page.locator('#provincia'), PROVINCIA);
  // La lista pagina de 100 en 100, por municipio y nombre: hay que ir pasando páginas hasta dar con el centro.
  await expect(filasDeDatos(page).first()).toBeVisible();
  for (let pagina = 2; ; pagina++) {
    const siguiente = page.getByRole('listitem').getByRole('link', { name: String(pagina), exact: true });
    await expect(fila(page, centro).or(siguiente).first()).toBeVisible();
    if ((await fila(page, centro).count()) > 0) {
      break;
    }
    const primero = await filasDeDatos(page).first().innerText();
    await siguiente.click();
    await expect(filasDeDatos(page).first()).not.toHaveText(primero, { useInnerText: true });
  }
  const aviso = await aceptarAviso(page, () =>
    fila(page, centro).getByRole('button', { name: 'Pertenecer', exact: true }).click(),
  );
  expect(aviso).toContain(centro);
  await expect(page).toHaveURL(enRuta('site', '/'));
  await expect(page.getByRole('link', { name: 'Acceder' })).toBeVisible();
}

/**
 * Preparación completa: el administrador crea el centro y un profesor ya aceptado en él, y este entra.
 * El camino largo, en el que el profesor elige centro y espera a que lo acepten, lo prueba test-003.
 */
export async function prepararCentro(
  admin: Page,
  page: Page,
  letra: string,
  sufijo: string,
): Promise<{ centro: string; profesor: Usuario }> {
  const centro = `Centro ${letra} ${sufijo}`;
  const profesor = nuevoUsuario(`profesor.${letra.toLowerCase()}`, sufijo);
  await crearCentro(admin, centro, `contacto.${letra.toLowerCase()}.${sufijo}@example.com`);
  await crearUsuario(admin, 'CENTRO', profesor, centro);
  await entrar(page, profesor, 'centro');
  return { centro, profesor };
}

/** El profesor crea una empresa de su centro. */
export async function crearEmpresaDelCentro(page: Page, nombre: string): Promise<void> {
  await menu(page, 'Empresas');
  await abrirAlta(page, 'Nueva Empresa', 'Empresa');
  await page.getByLabel('Nombre comercial').fill(nombre);
  await page.getByLabel('Razon social').fill(nombre);
  await elegir(page, page.getByLabel('Provincia', { exact: true }), PROVINCIA);
  await page.getByLabel('Municipio', { exact: true }).selectOption({ label: MUNICIPIO });
  await pulsar(page, 'Guardar');
  await expect(page).toHaveURL(enRuta('centro', '/empresa/search'));
  await expect(fila(page, nombre)).toBeVisible();
}
