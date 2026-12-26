import type { Page } from '@playwright/test';
import { type App, elegir, enRuta, abrirAlta, fila, filasDeDatos, menu, pulsar, respuestaDeBusqueda } from './pantalla';
import { MUNICIPIO, PROVINCIA, type Ciclo } from './datos';
import { esperarReposo, expect } from './fixtures';

/** Elige la familia y marca solo el ciclo indicado. Los ciclos se repiten por ley educativa. */
async function marcarCiclo(page: Page, ciclo: Ciclo): Promise<void> {
  await elegir(page, page.getByLabel('Familia', { exact: true }), ciclo.familia);
  await filaDelCiclo(page, ciclo).getByRole('checkbox').check();
  await comprobarCiclo(page, ciclo);
}

function filaDelCiclo(page: Page, ciclo: Ciclo) {
  return page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: ciclo.nombre, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: ciclo.grado, exact: true }) })
    .filter({ has: page.getByRole('cell', { name: ciclo.ley, exact: true }) });
}

/** El único ciclo marcado de la oferta es el indicado. */
export async function comprobarCiclo(page: Page, ciclo: Ciclo): Promise<void> {
  await expect(filaDelCiclo(page, ciclo).getByRole('checkbox')).toBeChecked();
  await expect(filasDeDatos(page).getByRole('checkbox', { checked: true })).toHaveCount(1);
}

/** Guarda la oferta, cierra el aviso y comprueba que sale en el listado. */
async function guardarOferta(page: Page, app: App, puesto: string): Promise<void> {
  await pulsar(page, 'Guardar');
  await expect(page.getByRole('heading', { name: 'La oferta ha sido creada con éxito' })).toBeVisible();
  await pulsar(page, 'Aceptar');
  await expect(page).toHaveURL(enRuta(app, '/oferta/search'));
  await expect(fila(page, puesto)).toBeVisible();
}

/** Como usuario de empresa. La provincia y el municipio vienen rellenos con los de su empresa. */
export async function crearOfertaDeEmpresa(page: Page, puesto: string, ciclo: Ciclo): Promise<void> {
  await menu(page, 'Ofertas');
  await abrirAlta(page, 'Nueva Oferta', 'Oferta');
  await expect(page.getByLabel('Provincia', { exact: true }).locator('option:checked')).toHaveText(PROVINCIA);
  await expect(page.getByLabel('Municipio', { exact: true }).locator('option:checked')).toHaveText(MUNICIPIO);
  await page.getByLabel('Puesto', { exact: true }).fill(puesto);
  await page.getByLabel('Descripcion', { exact: true }).fill(`Descripción de ${puesto}`);
  await marcarCiclo(page, ciclo);
  await guardarOferta(page, 'empresa', puesto);
}

/** Como profesor. El diálogo para elegir la empresa solo ofrece las de su centro: aquí, la única que tiene. */
export async function crearOfertaDeCentro(
  page: Page,
  puesto: string,
  ciclo: Ciclo,
  empresa: string,
  contacto: string,
): Promise<void> {
  await menu(page, 'Ofertas');
  await abrirAlta(page, 'Nueva Oferta', 'Oferta');
  await page.getByLabel('Empresa', { exact: true }).click();
  const dialogo = page.getByRole('dialog', { name: 'Buscar empresa' });
  await expect(dialogo.getByRole('row').getByRole('link')).toHaveText([empresa]);
  await dialogo.getByRole('link', { name: empresa, exact: true }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByLabel('Empresa', { exact: true })).toHaveValue(empresa);
  // Al elegirla, la pantalla copia su municipio.
  await expect(page.getByLabel('Municipio', { exact: true }).locator('option:checked')).toHaveText(MUNICIPIO);

  await page.getByLabel('Puesto', { exact: true }).fill(puesto);
  await page.getByLabel('Descripcion', { exact: true }).fill(`Descripción de ${puesto}`);
  await elegir(page, page.getByLabel('Provincia', { exact: true }), PROVINCIA);
  await page.getByLabel('Municipio', { exact: true }).selectOption({ label: MUNICIPIO });
  await page.getByLabel('Datos contacto').fill(contacto);
  await marcarCiclo(page, ciclo);
  await guardarOferta(page, 'centro', puesto);
}

/** Abre la ficha de una oferta desde el listado de la empresa o del centro, y devuelve su idOferta. */
export async function abrirOferta(page: Page, app: 'empresa' | 'centro', puesto: string): Promise<string> {
  await menu(page, 'Ofertas');
  await page.getByRole('link', { name: puesto, exact: true }).click();
  await expect(page).toHaveURL(enRuta(app, /^\/oferta\/edit\/\d+$/));
  await expect(page.getByLabel('Puesto', { exact: true })).toHaveValue(puesto);
  return page.url().split('/').pop()!;
}

/** Los puestos de las ofertas propias (las que llevan el sufijo) del listado de la empresa o del centro. */
export async function comprobarListado(page: Page, puestos: string[]): Promise<void> {
  const listado = respuestaDeBusqueda(page, 'Oferta');
  await menu(page, 'Panel de control');
  await menu(page, 'Ofertas');
  await listado;
  // Son todas las filas, y no solo las propias: la empresa y el centro son nuevos y no deben ver ofertas de otros.
  await expect(filasDeDatos(page)).toHaveCount(puestos.length);
  for (const puesto of puestos) {
    await expect(fila(page, puesto)).toBeVisible();
  }
}

/** Abre los candidatos de una oferta desde el listado y comprueba si tiene uno o ninguno. */
export async function comprobarCandidatos(
  page: Page,
  app: 'empresa' | 'centro',
  puesto: string,
  numero: 0 | 1,
): Promise<void> {
  await menu(page, 'Panel de control');
  await expect(page).toHaveURL(enRuta(app, '/'));
  await menu(page, 'Ofertas');
  // La pantalla dice «Ningún Candidato» hasta que llega la respuesta: sin esperarla, comprobar que hay 0 no valdría.
  const candidatos = page.waitForResponse((r) => r.url().includes('CandidatosOferta'));
  await fila(page, puesto).getByRole('button', { name: 'Candidatos', exact: true }).click();
  await candidatos;
  await esperarReposo(page);
  await expect(page).toHaveURL(enRuta(app, /^\/candidatos\/edit\/\d+$/));
  await expect(page.getByLabel('Puesto', { exact: true })).toHaveValue(puesto);
  await expect(page.getByText(numero === 1 ? 'Candidato' : 'Ningún Candidato', { exact: true })).toBeVisible();
  await expect(page.getByText(numero === 1 ? 'Ningún Candidato' : 'Candidato', { exact: true })).toBeHidden();
}
