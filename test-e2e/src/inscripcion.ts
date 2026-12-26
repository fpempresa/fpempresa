import type { Page } from '@playwright/test';
import { esperarReposo, expect } from './fixtures';
import { aceptarAviso, enRuta, fila, filasDeDatos, menu, pulsar, respuestaDeBusqueda } from './pantalla';

const INSCRIBIRSE = 'Inscribirse en la oferta';
const DESINSCRIBIRSE = 'Desinscribirse de la oferta';

/**
 * Abre «Todas las ofertas» y pasa por sus páginas, desde la primera. En cada una llama a `mirar` con los puestos que
 * se ven, y se para si devuelve true o si no hay más páginas.
 */
async function recorrerOfertas(page: Page, mirar: (puestos: string[]) => boolean): Promise<void> {
  // Se sale antes del listado: si ya se está en él, pulsar su menú no lo recarga.
  await menu(page, 'Resumen');
  await expect(page).toHaveURL(enRuta('titulado', '/'));
  let abrirPagina = () => menu(page, 'Todas las ofertas');

  for (let pagina = 0; ; pagina++) {
    const respuesta = page.waitForResponse((r) => {
      const { pathname, searchParams } = new URL(r.url());
      return (
        pathname.endsWith('/Oferta') &&
        searchParams.get('$namedsearch') === 'getOfertasUsuarioTitulado' &&
        searchParams.get('$pagenumber') === String(pagina)
      );
    });
    await abrirPagina();
    // La respuesta solo dice cuándo está ya en pantalla la página pedida, y no la anterior, y cuántas hay.
    const { content, totalPages } = (await (await respuesta).json()) as {
      content: { puesto: string }[];
      totalPages: number;
    };
    const enlaces = filasDeDatos(page).getByRole('link');
    await expect(enlaces).toHaveText(content.map((oferta) => oferta.puesto));
    if (mirar(await enlaces.allInnerTexts()) || pagina + 1 >= totalPages) {
      return;
    }
    // Al abrirse, el listado se pide dos veces: la respuesta que falte pisaría a la de la página siguiente.
    await esperarReposo(page);
    abrirPagina = () =>
      page.getByRole('listitem').getByRole('link', { name: String(pagina + 2), exact: true }).click();
  }
}

/**
 * Comprueba qué ofertas del test ve el titulado en «Todas las ofertas»: las indicadas, y ninguna otra. El listado es
 * común a todos los tests, así que solo se miran las que llevan el sufijo.
 */
export async function comprobarOfertasVisibles(page: Page, sufijo: string, puestos: string[]): Promise<void> {
  const buscar = async () => {
    const propias: string[] = [];
    await recorrerOfertas(page, (vistos) => {
      propias.push(...vistos.filter((puesto) => puesto.includes(sufijo)));
      return false;
    });
    return propias.sort();
  };
  // Otros tests publican y cierran ofertas a la vez y pueden mover una de página durante el recorrido: se repite.
  await expect
    .poll(buscar, { message: 'ofertas del test en «Todas las ofertas»', timeout: 30_000 })
    .toEqual([...puestos].sort());
}

/** Abre una oferta desde «Todas las ofertas», pasando páginas hasta dar con ella. Devuelve su idOferta. */
export async function abrirVisible(page: Page, puesto: string): Promise<string> {
  await recorrerOfertas(page, (vistos) => vistos.includes(puesto));
  await page.getByRole('link', { name: puesto, exact: true }).click();
  await expect(page).toHaveURL(enRuta('titulado', /^\/oferta\/view_todas\/\d+$/));
  await expect(page.getByLabel('Puesto', { exact: true })).toHaveValue(puesto);
  return page.url().split('/').pop()!;
}

export async function comprobarOfertasInscritas(page: Page, puestos: string[]): Promise<void> {
  await menu(page, 'Resumen');
  await expect(page).toHaveURL(enRuta('titulado', '/'));
  const listado = respuestaDeBusqueda(page, 'Oferta', 'getOfertasInscritoUsuarioTitulado');
  await menu(page, 'Ofertas inscritas');
  await (await listado).finished();
  // El titulado es del test, así que son todas las filas.
  await expect(filasDeDatos(page)).toHaveCount(puestos.length);
  for (const puesto of puestos) {
    await expect(fila(page, puesto)).toBeVisible();
  }
}

export async function abrirInscrita(page: Page, puesto: string): Promise<void> {
  await menu(page, 'Resumen');
  await menu(page, 'Ofertas inscritas');
  await page.getByRole('link', { name: puesto, exact: true }).click();
  await expect(page).toHaveURL(enRuta('titulado', /^\/oferta\/view_inscrito\/\d+$/));
  await expect(page.getByLabel('Puesto', { exact: true })).toHaveValue(puesto);
}

/** La ficha abierta ofrece inscribirse o desinscribirse, y no lo contrario. */
export async function comprobarInscrito(page: Page, inscrito: boolean): Promise<void> {
  const [visible, oculto] = inscrito ? [DESINSCRIBIRSE, INSCRIBIRSE] : [INSCRIBIRSE, DESINSCRIBIRSE];
  await expect(page.getByRole('button', { name: visible, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: oculto, exact: true })).toBeHidden();
}

/** Oferta de una empresa sin centro, con la ficha abierta: la inscripción acaba con un aviso. */
export async function inscribirseEnEmpresa(page: Page): Promise<void> {
  await comprobarInscrito(page, false);
  const aviso = await aceptarAviso(page, () => pulsar(page, INSCRIBIRSE));
  expect(aviso).toContain('Te has inscrito correctamente en la oferta');
  await comprobarInscrito(page, true);
}

/** Oferta de un centro, con la ficha abierta: antes hay que confirmar que se ha contactado con la empresa. */
export async function inscribirseEnCentro(page: Page, contacto: string): Promise<void> {
  await comprobarInscrito(page, false);
  await pulsar(page, INSCRIBIRSE);
  const dialogo = page.getByRole('dialog', { name: 'Inscripción en la oferta' });
  await expect(dialogo.getByRole('textbox')).toHaveValue(contacto);
  const inscribirse = dialogo.getByRole('button', { name: 'Inscribirse', exact: true });
  await expect(inscribirse).toBeDisabled();
  await dialogo.getByRole('checkbox', { name: 'He contactado con la empresa como se me ha indicado' }).check();
  await inscribirse.click();
  await expect(dialogo).toBeHidden();
  await comprobarInscrito(page, true);
}

export async function desinscribirseDeEmpresa(page: Page): Promise<void> {
  await comprobarInscrito(page, true);
  const aviso = await aceptarAviso(page, () => pulsar(page, DESINSCRIBIRSE));
  expect(aviso).toContain('Te has desinscrito correctamente de la oferta');
  await comprobarInscrito(page, false);
}

export async function desinscribirseDeCentro(page: Page): Promise<void> {
  await comprobarInscrito(page, true);
  await pulsar(page, DESINSCRIBIRSE);
  const dialogo = page.getByRole('dialog', { name: 'Desinscripción de la oferta' });
  await dialogo.getByRole('button', { name: 'Desinscribirse', exact: true }).click();
  await expect(dialogo).toBeHidden();
  await comprobarInscrito(page, false);
}
