import type { Page } from '@playwright/test';
import { crearUsuario } from './administrador';
import { DAW, MUNICIPIO, PROVINCIA, nuevoNif, nuevoUsuario, type Usuario } from './datos';
import { expect } from './fixtures';
import { abrirAlta, elegir, enRuta, entrar, fila, filasDeDatos, formularioNuevo, menu, pulsar, rellenarFecha } from './pantalla';

/** En su primer acceso, la app lleva al titulado a rellenar sus datos personales. */
export async function primerAccesoTitulado(page: Page, usuario: Usuario): Promise<void> {
  const formulario = formularioNuevo(page, 'Titulado');
  await entrar(page, usuario, 'titulado', '/curriculum/titulado/new');
  await formulario;
}

export async function rellenarDatosPersonales(page: Page, nif: string): Promise<void> {
  await rellenarFecha(page.getByLabel('Fecha de nacimiento'), '15/03/2000');
  await page.getByLabel('Tipo de documento').selectOption({ label: 'NIF/NIE' });
  await page.getByLabel('Nº de documento').fill(nif);
  await elegir(page, page.getByLabel('Provincia', { exact: true }), PROVINCIA);
  await page.getByLabel('Municipio', { exact: true }).selectOption({ label: MUNICIPIO });
  await pulsar(page, 'Guardar');
  await expect(page).toHaveURL(enRuta('titulado', '/'));
}

/** Añade el ciclo DAW obtenido en un centro, desde el listado de formación académica. */
export async function insertarFormacion(page: Page, centro: string, anyo: string): Promise<void> {
  await abrirAlta(page, 'Nueva Formación Académica', 'FormacionAcademica');
  await page.getByLabel('Tipo del título').selectOption({ label: 'Ciclo formativo' });
  await elegir(page, page.getByLabel('Provincia', { exact: true }), PROVINCIA);
  await page.getByLabel('Centro educativo').selectOption({ label: centro });
  await elegir(page, page.getByLabel('Familia', { exact: true }), DAW.familia);
  await elegir(page, page.getByLabel('Grado', { exact: true }), DAW.grado);
  await page.getByLabel('Ciclo', { exact: true }).selectOption({ label: DAW.nombre });
  await page.getByLabel('Fecha de obtención del título').selectOption({ label: anyo });
  await pulsar(page, 'Guardar');
  await expect(page).toHaveURL(enRuta('titulado', /^\/curriculum\/formacionacademica\/search\//));
  await expect(fila(page, DAW.nombre)).toContainText(anyo);
}

/** Añade una experiencia, desde su listado vacío. */
export async function insertarExperiencia(page: Page, empresa: string, puesto: string): Promise<void> {
  await abrirAlta(page, 'Nueva Experiencia laboral', 'ExperienciaLaboral');
  await page.getByLabel('Nombre de la empresa').fill(empresa);
  await rellenarFecha(page.getByLabel('Fecha Inicio'), '01/02/2023');
  await rellenarFecha(page.getByLabel('Fecha final'), '30/06/2024');
  await page.getByLabel('Puesto desempeñado', { exact: true }).fill(puesto);
  await page.getByLabel('Tareas realizadas').fill('Desarrollo y mantenimiento de aplicaciones web.');
  await pulsar(page, 'Guardar');
  await expect(filasDeDatos(page)).toHaveCount(1);
  await expect(fila(page, empresa)).toContainText(puesto);
}

/** Añade el inglés, desde el listado de idiomas vacío. */
export async function insertarIdioma(page: Page, nivel: string): Promise<void> {
  await abrirAlta(page, 'Nuevo Idioma', 'TituloIdioma');
  await page.getByLabel('Idioma', { exact: true }).selectOption({ label: 'Inglés' });
  await page.getByLabel('Nivel', { exact: true }).selectOption({ label: nivel });
  await rellenarFecha(page.getByLabel('Fecha de obtención del título'), '15/05/2023');
  await pulsar(page, 'Guardar');
  await expect(filasDeDatos(page)).toHaveCount(1);
  await expect(fila(page, 'Inglés')).toContainText(nivel);
}

export async function abrirSeccion(
  page: Page,
  seccion: 'Formación académica' | 'Experiencia laboral' | 'Idiomas',
): Promise<void> {
  const rutas = {
    'Formación académica': /^\/curriculum\/formacionacademica\/search\//,
    'Experiencia laboral': /^\/curriculum\/experiencialaboral\/search\//,
    Idiomas: /^\/curriculum\/tituloidioma\/search\//,
  };
  await menu(page, seccion);
  await expect(page).toHaveURL(enRuta('titulado', rutas[seccion]));
}

/** Preparación completa: usuario, datos personales y el título DAW en el centro indicado. */
export async function prepararTitulado(
  admin: Page,
  titulado: Page,
  centro: string,
  sufijo: string,
): Promise<Usuario> {
  const usuario = nuevoUsuario('titulado', sufijo);
  await crearUsuario(admin, 'TITULADO', usuario);
  await primerAccesoTitulado(titulado, usuario);
  await rellenarDatosPersonales(titulado, nuevoNif());
  await abrirSeccion(titulado, 'Formación académica');
  await insertarFormacion(titulado, centro, '2025');
  await expect(filasDeDatos(titulado)).toHaveCount(1);
  return usuario;
}
