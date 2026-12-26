import { nuevoSufijo } from '../../src/datos';
import { inscribirEnLasDos, prepararEscenario } from '../../src/escenario';
import { test, expect } from '../../src/fixtures';
import {
  abrirInscrita,
  comprobarOfertasInscritas,
  comprobarOfertasVisibles,
  desinscribirseDeCentro,
  desinscribirseDeEmpresa,
} from '../../src/inscripcion';
import { comprobarCandidatos } from '../../src/ofertas';

// Lo creado no se borra (ver CLAUDE.md).
test('test-009-desinscripcion', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();

  const escenario = await test.step('Preparar las dos ofertas y un titulado inscrito en ellas → es candidato', async () => {
    const preparado = await prepararEscenario(nuevaSesion, sufijo);
    await inscribirEnLasDos(preparado);
    await comprobarCandidatos(preparado.empresa, 'empresa', preparado.ofertas.empDaw, 1);
    await comprobarCandidatos(preparado.profesorA, 'centro', preparado.ofertas.aDaw, 1);
    await comprobarOfertasInscritas(preparado.titulado, [preparado.ofertas.empDaw, preparado.ofertas.aDaw]);
    return preparado;
  });
  const { empresa, profesorA, titulado, ofertas, usuarioTitulado } = escenario;

  await test.step('Desinscribirse de la oferta de la empresa → aviso', async () => {
    await abrirInscrita(titulado, ofertas.empDaw);
    await desinscribirseDeEmpresa(titulado);
  });

  await test.step('Desinscribirse de la oferta del centro → diálogo', async () => {
    await abrirInscrita(titulado, ofertas.aDaw);
    await desinscribirseDeCentro(titulado);
  });

  await test.step('Las dos dejan «Ofertas inscritas» y vuelven a «Todas las ofertas»', async () => {
    await comprobarOfertasInscritas(titulado, []);
    await comprobarOfertasVisibles(titulado, sufijo, [ofertas.empDaw, ofertas.aDaw]);
  });

  await test.step('Empresa → ningún candidato, y sin «Ver los candidatos»', async () => {
    await comprobarCandidatos(empresa, 'empresa', ofertas.empDaw, 0);
    await expect(empresa.getByRole('link', { name: 'Ver los candidatos' })).toBeHidden();
  });

  await test.step('Profesor A → ningún candidato: el titulado ya no aparece', async () => {
    await comprobarCandidatos(profesorA, 'centro', ofertas.aDaw, 0);
    await expect(profesorA.getByText(usuarioTitulado.apellidos)).toHaveCount(0);
  });
});
