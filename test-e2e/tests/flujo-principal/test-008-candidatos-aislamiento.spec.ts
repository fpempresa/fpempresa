import { DAW, hoy, nuevoSufijo } from '../../src/datos';
import { inscribirEnLasDos, prepararCentroB, prepararEscenario, publicarOfertasGa } from '../../src/escenario';
import { test, expect } from '../../src/fixtures';
import { comprobarCandidatos, comprobarListado } from '../../src/ofertas';
import { aceptarAviso, enRuta, fila, filasDeDatos, pulsar } from '../../src/pantalla';
import { abrirSeccion, insertarExperiencia, insertarIdioma } from '../../src/titulado';

// El profesor B pide una oferta del centro A, y el servidor lo deniega.
test.use({ erroresEsperados: [/403.*\/api\/centro\/Oferta\/\d+/] });

// Lo creado no se borra (ver CLAUDE.md).
test('test-008-candidatos-aislamiento', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const empresaAnterior = `Empresa Anterior ${sufijo}`;
  const profesorB = await nuevaSesion();

  const escenario = await test.step('Preparar las seis ofertas y un titulado con currículum inscrito en dos', async () => {
    const preparado = await prepararEscenario(nuevaSesion, sufijo);
    await publicarOfertasGa(preparado);
    await prepararCentroB(preparado.admin, profesorB, sufijo);
    await abrirSeccion(preparado.titulado, 'Experiencia laboral');
    await insertarExperiencia(preparado.titulado, empresaAnterior, 'Programador web');
    await abrirSeccion(preparado.titulado, 'Idiomas');
    await insertarIdioma(preparado.titulado, 'B2');
    await inscribirEnLasDos(preparado);
    return preparado;
  });
  const { empresa, profesorA, ofertas, usuarioTitulado } = escenario;
  const candidato = `${usuarioTitulado.nombre} ${usuarioTitulado.apellidos}`;

  await test.step('Empresa: su oferta GA → ningún candidato', async () => {
    await comprobarCandidatos(empresa, 'empresa', ofertas.empGa, 0);
    await expect(empresa.getByRole('link', { name: 'Ver los candidatos' })).toBeHidden();
  });

  await test.step('Empresa: su oferta DAW → un candidato, el titulado, y el PDF de su currículum responde 200', async () => {
    await comprobarCandidatos(empresa, 'empresa', ofertas.empDaw, 1);
    // La pantalla pide por adelantado el PDF de cada candidato: es la misma dirección que «Descargar PDF curriculum».
    const respuestaPdf = empresa.waitForResponse(/\/api\/empresa\/Candidato\/\d+\/curriculum\.pdf/);
    await empresa.getByRole('link', { name: 'Ver los candidatos' }).click();
    await expect(filasDeDatos(empresa)).toHaveCount(1);
    await expect(fila(empresa, candidato)).toContainText(hoy());
    const pdf = await respuestaPdf;
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    await expect(empresa.getByRole('link', { name: 'Descargar PDF curriculum' })).toHaveAttribute(
      'href',
      new RegExp(`${new URL(pdf.url()).pathname}$`),
    );
  });

  await test.step('Empresa: «Ver Currículum» → su título, su experiencia y su idioma', async () => {
    await pulsar(empresa, 'Ver Currículum');
    await expect(empresa.getByText(candidato, { exact: true })).toBeVisible();
    await expect(fila(empresa, DAW.nombre)).toContainText(`Centro A ${sufijo}`);
    await empresa.getByRole('tab', { name: 'Experiencia Laboral' }).click();
    await expect(fila(empresa, empresaAnterior)).toContainText('Programador web');
    await empresa.getByRole('tab', { name: 'Idiomas' }).click();
    await expect(fila(empresa, 'Inglés')).toContainText('B2');
  });

  await test.step('Profesor A: solo ve sus ofertas; en la DAW, el titulado y su fecha; en la GA, nadie', async () => {
    await comprobarListado(profesorA, [ofertas.aDaw, ofertas.aGa]);
    await comprobarCandidatos(profesorA, 'centro', ofertas.aGa, 0);
    await comprobarCandidatos(profesorA, 'centro', ofertas.aDaw, 1);
    await expect(profesorA.getByRole('listitem').filter({ hasText: candidato })).toContainText(hoy());
  });
  const idOfertaDeA = profesorA.url().split('/').pop()!;

  await test.step('Profesor B: solo ve sus ofertas, sin candidatos', async () => {
    await comprobarListado(profesorB, [ofertas.bDaw, ofertas.bGa]);
    await comprobarCandidatos(profesorB, 'centro', ofertas.bDaw, 0);
    await comprobarCandidatos(profesorB, 'centro', ofertas.bGa, 0);
  });

  for (const ruta of ['oferta/edit', 'candidatos/edit']) {
    await test.step(`Profesor B: abrir por URL #!/${ruta} de la oferta del centro A → 403 y no se ven sus datos`, async () => {
      const denegada = profesorB.waitForResponse((r) => r.url().includes(`/api/centro/Oferta/${idOfertaDeA}`));
      // La app dice que ha caducado la sesión ante cualquier 403, aunque no sea así, y lleva a la pantalla de acceso.
      const aviso = await aceptarAviso(profesorB, () =>
        profesorB.goto(`centro/index.html#!/${ruta}/${idOfertaDeA}`),
      );
      expect(aviso).toBe('La sesión ha caducado');
      const respuesta = await denegada;
      expect(respuesta.status()).toBe(403);
      await expect(profesorB).toHaveURL(enRuta('site', '/login'));
      await expect(profesorB.getByText(ofertas.aDaw)).toHaveCount(0);
    });
  }
});
