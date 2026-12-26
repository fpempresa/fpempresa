import type { Page } from '@playwright/test';
import { crearCentro, crearUsuario, entrarComoAdministrador } from '../../src/administrador';
import { DAW, nuevoNif, nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { test, expect } from '../../src/fixtures';
import {
  enRuta,
  entrar,
  fila,
  filasDeDatos,
  menu,
  pulsar,
  respuestaDeBusqueda,
  salir,
} from '../../src/pantalla';
import {
  abrirSeccion,
  insertarExperiencia,
  insertarFormacion,
  insertarIdioma,
  primerAccesoTitulado,
  rellenarDatosPersonales,
} from '../../src/titulado';

/** En la pantalla de borrado, confirma y espera al listado, ya vacío. */
async function borrar(page: Page, entidad: string): Promise<void> {
  const listado = respuestaDeBusqueda(page, entidad);
  await pulsar(page, 'Borrar');
  await (await listado).finished();
  await expect(filasDeDatos(page)).toHaveCount(0);
}

// No se prueba el registro público: pide un captcha. Lo creado no se borra (ver CLAUDE.md).
test('test-004-curriculum', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const usuario = nuevoUsuario('titulado', sufijo);
  const nif = nuevoNif();
  const centro = `Centro A ${sufijo}`;
  const empresa = `Empresa Anterior ${sufijo}`;
  const admin = await nuevaSesion();
  const page = await nuevaSesion();

  await test.step('El administrador crea el centro y el titulado', async () => {
    await entrarComoAdministrador(admin);
    await crearCentro(admin, centro, `contacto.a.${sufijo}@example.com`);
    await crearUsuario(admin, 'TITULADO', usuario);
  });

  await test.step('Primer acceso → pide los datos personales, y al guardarlos salen en el resumen', async () => {
    await primerAccesoTitulado(page, usuario);
    await rellenarDatosPersonales(page, nif);
    await expect(page.getByRole('cell', { name: nif })).toBeVisible();
  });

  await test.step('Formación académica: insertar → sale en el listado', async () => {
    await abrirSeccion(page, 'Formación académica');
    await insertarFormacion(page, centro, '2024');
    await expect(filasDeDatos(page)).toHaveCount(1);
    await expect(fila(page, DAW.nombre)).toContainText(centro);
  });

  await test.step('Formación académica: cambiar el año → sale el nuevo', async () => {
    await page.getByRole('link', { name: DAW.nombre }).click();
    const anyo = page.getByLabel('Fecha de obtención del título');
    await expect(anyo.locator('option:checked')).toHaveText('2024');
    await anyo.selectOption({ label: '2025' });
    await pulsar(page, 'Actualizar');
    await expect(fila(page, DAW.nombre)).toContainText('2025');
  });

  await test.step('Formación académica: la pantalla de borrado muestra el año, y al borrar desaparece', async () => {
    await fila(page, DAW.nombre).getByRole('button').click();
    await expect(page).toHaveURL(enRuta('titulado', /^\/curriculum\/formacionacademica\/delete\//));
    await expect(page.getByLabel('Centro educativo').locator('option:checked')).toHaveText(centro);
    await expect(page.getByLabel('Fecha de obtención del título').locator('option:checked')).toHaveText('2025');
    await borrar(page, 'FormacionAcademica');
  });

  await test.step('Formación académica: volver a insertar el mismo título → se admite', async () => {
    await insertarFormacion(page, centro, '2025');
    await expect(filasDeDatos(page)).toHaveCount(1);
  });

  await test.step('Experiencia laboral: insertar → sale en el listado', async () => {
    await abrirSeccion(page, 'Experiencia laboral');
    await insertarExperiencia(page, empresa, 'Programador web');
  });

  await test.step('Experiencia laboral: cambiar el puesto → sale el nuevo', async () => {
    await page.getByRole('link', { name: empresa }).click();
    const puesto = page.getByLabel('Puesto desempeñado', { exact: true });
    await expect(puesto).toHaveValue('Programador web');
    await puesto.fill('Programador web senior');
    await pulsar(page, 'Actualizar');
    await expect(fila(page, empresa)).toContainText('Programador web senior');
  });

  await test.step('Experiencia laboral: borrar → desaparece, y volver a insertarla se admite', async () => {
    await fila(page, empresa).getByRole('button').click();
    await expect(page.getByLabel('Nombre de la empresa')).toHaveValue(empresa);
    await borrar(page, 'ExperienciaLaboral');
    await insertarExperiencia(page, empresa, 'Programador web senior');
  });

  await test.step('Idiomas: insertar → sale en el listado', async () => {
    await abrirSeccion(page, 'Idiomas');
    await insertarIdioma(page, 'B1');
  });

  await test.step('Idiomas: cambiar el nivel → sale el nuevo', async () => {
    await page.getByRole('link', { name: 'Inglés' }).click();
    const nivel = page.getByLabel('Nivel', { exact: true });
    await expect(nivel.locator('option:checked')).toHaveText('B1');
    await nivel.selectOption({ label: 'B2' });
    await pulsar(page, 'Actualizar');
    await expect(fila(page, 'Inglés')).toContainText('B2');
  });

  await test.step('Idiomas: borrar → desaparece, y volver a insertarlo se admite', async () => {
    await fila(page, 'Inglés').getByRole('button').click();
    await expect(page.getByLabel('Idioma', { exact: true }).locator('option:checked')).toHaveText('Inglés');
    await borrar(page, 'TituloIdioma');
    await insertarIdioma(page, 'B2');
  });

  const comprobarResumen = async () => {
    await expect(page).toHaveURL(enRuta('titulado', '/'));
    await expect(fila(page, DAW.nombre)).toHaveCount(1);
    await expect(fila(page, DAW.nombre)).toContainText(centro);
    await expect(fila(page, DAW.nombre)).toContainText('2025');
    await expect(fila(page, empresa)).toHaveCount(1);
    await expect(fila(page, empresa)).toContainText('Programador web senior');
    await expect(fila(page, empresa)).toContainText('01/02/2023 - 30/06/2024');
    await expect(fila(page, 'Inglés')).toHaveCount(1);
    await expect(fila(page, 'Inglés')).toContainText('B2');
  };

  await test.step('Resumen → un título, una experiencia y un idioma', async () => {
    await menu(page, 'Resumen');
    await comprobarResumen();
  });

  await test.step('Salir y volver a entrar → el mismo resumen', async () => {
    await salir(page);
    await entrar(page, usuario, 'titulado');
    await comprobarResumen();
  });
});
