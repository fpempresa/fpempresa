import type { Page } from '@playwright/test';
import { ADMINISTRADOR, MUNICIPIO, PROVINCIA, type TipoUsuario, type Usuario } from './datos';
import { esperarReposo, expect } from './fixtures';
import { abrirAlta, elegir, enRuta, entrar, fila, filasDeDatos, menu, pulsar, respuestaDeBusqueda } from './pantalla';

const MENU_USUARIOS: Record<TipoUsuario, string> = {
  EMPRESA: 'Rep.Empresas',
  CENTRO: 'Profesores',
  TITULADO: 'Titulados',
};

export async function entrarComoAdministrador(page: Page): Promise<void> {
  await entrar(page, ADMINISTRADOR, 'administrador');
}

/** Abre el listado de un tipo de usuario y deja solo la fila del correo. */
export async function buscarUsuario(page: Page, tipo: TipoUsuario, correo: string): Promise<void> {
  // Se vuelve antes al panel: si ya se está en el listado, pulsar su menú no lo recarga.
  await menu(page, 'Panel de control');
  await expect(page).toHaveURL(enRuta('administrador', '/'));
  await menu(page, MENU_USUARIOS[tipo]);
  // Al abrirse, el listado se pide dos veces sin filtro: si una respuesta llega tarde, pisa a la filtrada.
  await expect(filasDeDatos(page).first()).toBeVisible();
  await esperarReposo(page);
  await page.getByPlaceholder('Correo').fill(correo);
  const filtrada = respuestaDeBusqueda(page, 'Usuario', correo);
  await pulsar(page, 'Buscar');
  await filtrada;
  await expect(filasDeDatos(page)).toHaveCount(1);
  await expect(fila(page, correo)).toBeVisible();
}

/** El servidor exige que los usuarios de empresa y los profesores se creen ya dentro de su empresa o su centro. */
export async function crearUsuario(
  page: Page,
  tipo: TipoUsuario,
  usuario: Usuario,
  perteneceA?: string,
): Promise<void> {
  await menu(page, MENU_USUARIOS[tipo]);
  await abrirAlta(page, 'Nuevo Usuario', 'Usuario');
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill(usuario.nombre);
  await page.getByLabel('Apellidos', { exact: true }).fill(usuario.apellidos);
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasenya);
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill(usuario.contrasenya);
  if (perteneceA !== undefined) {
    await page.getByRole('combobox', { name: 'Provincia', exact: true }).selectOption({ label: PROVINCIA });
    await page
      .getByRole('combobox', { name: tipo === 'CENTRO' ? 'Nombre' : 'Empresa', exact: true })
      .selectOption({ label: perteneceA });
  }
  await pulsar(page, 'Guardar');
  await expect(page).toHaveURL(enRuta('administrador', `/usuario/search/tipoUsuario/${tipo}`));
  await buscarUsuario(page, tipo, usuario.correo);
}

/** Crea una empresa que no es de ningún centro. El CIF es opcional. */
export async function crearEmpresa(page: Page, nombre: string, contacto: Usuario): Promise<void> {
  await menu(page, 'Empresas');
  await abrirAlta(page, 'Nueva Empresa', 'Empresa');
  await page.getByLabel('Nombre comercial').fill(nombre);
  await page.getByLabel('Razon social').fill(nombre);
  // Por id: hay otra «Provincia», la del centro de la empresa, que se deja sin elegir.
  await elegir(page, page.locator('[id="direccion.municipio.provincia"]'), PROVINCIA);
  await page.locator('[id="direccion.municipio"]').selectOption({ label: MUNICIPIO });
  await page.getByLabel('Persona de contacto').fill(`${contacto.nombre} ${contacto.apellidos}`);
  await page.getByLabel('Correo electrónico', { exact: true }).fill(contacto.correo);
  await pulsar(page, 'Guardar');
  await expect(page).toHaveURL(enRuta('administrador', '/empresa/search'));
}

export async function buscarCentro(page: Page, nombre: string): Promise<void> {
  await menu(page, 'Panel de control');
  await expect(page).toHaveURL(enRuta('administrador', '/'));
  await menu(page, 'Centros');
  // Igual que en buscarUsuario.
  await expect(filasDeDatos(page).first()).toBeVisible();
  await esperarReposo(page);
  await page.getByPlaceholder('Nombre').fill(nombre);
  const filtrada = respuestaDeBusqueda(page, 'Centro', nombre);
  await pulsar(page, 'Buscar');
  await filtrada;
  await expect(filasDeDatos(page)).toHaveCount(1);
  await expect(fila(page, nombre)).toBeVisible();
}

export async function crearCentro(page: Page, nombre: string, correoContacto: string): Promise<void> {
  await menu(page, 'Centros');
  await abrirAlta(page, 'Nuevo Centro', 'Centro');
  await expect(page.getByLabel('Pertenencia a FPempresa')).toHaveValue(/.+/);
  await page.getByLabel('Nombre', { exact: true }).fill(nombre);
  await elegir(page, page.getByLabel('Provincia', { exact: true }), PROVINCIA);
  await page.getByLabel('Municipio', { exact: true }).selectOption({ label: MUNICIPIO });
  // Distinto del correo del profesor: si coincidieran, quedaría aceptado sin pasar por el administrador.
  await page.getByLabel('Correo electrónico', { exact: true }).fill(correoContacto);
  await pulsar(page, 'Guardar');
  await expect(page).toHaveURL(enRuta('administrador', '/centro/search'));
}

/** Abre la ficha de un profesor, comprueba su centro y su estado, y le pone otro estado. */
export async function cambiarEstadoProfesor(
  page: Page,
  profesor: Usuario,
  centro: string,
  estados: { antes: string; despues: string },
): Promise<void> {
  await buscarUsuario(page, 'CENTRO', profesor.correo);
  await expect(fila(page, profesor.correo)).toContainText(estados.antes);
  await fila(page, profesor.correo).getByRole('link', { name: `${profesor.nombre} ${profesor.apellidos}` }).click();
  await expect(page).toHaveURL(enRuta('administrador', /^\/usuario\/edit\//));

  const estado = page.getByLabel('Estado en el Centro');
  await expect(estado.locator('option:checked')).toHaveText(estados.antes);
  await expect(page.getByRole('combobox', { name: 'Nombre', exact: true }).locator('option:checked')).toHaveText(centro);
  await estado.selectOption({ label: estados.despues });
  await pulsar(page, 'Actualizar');
  await expect(page).toHaveURL(enRuta('administrador', '/usuario/search/tipoUsuario/CENTRO'));

  await buscarUsuario(page, 'CENTRO', profesor.correo);
  await expect(fila(page, profesor.correo)).toContainText(estados.despues);
}
