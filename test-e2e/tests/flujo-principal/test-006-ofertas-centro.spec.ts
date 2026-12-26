import { entrarComoAdministrador } from '../../src/administrador';
import { crearEmpresaDelCentro, prepararCentro } from '../../src/centro';
import { DAW, GA, nuevoSufijo } from '../../src/datos';
import { prepararEmpresa } from '../../src/empresa';
import { publicarEnCentro, puestos } from '../../src/escenario';
import { test } from '../../src/fixtures';
import { abrirOferta, comprobarCiclo, comprobarListado } from '../../src/ofertas';

// Lo creado no se borra (ver CLAUDE.md).
test('test-006-ofertas-centro', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const ofertas = puestos(sufijo);
  const admin = await nuevaSesion();
  const centros = [
    { letra: 'A' as const, page: await nuevaSesion(), daw: ofertas.aDaw, ga: ofertas.aGa },
    { letra: 'B' as const, page: await nuevaSesion(), daw: ofertas.bDaw, ga: ofertas.bGa },
  ];

  await test.step('Preparar una empresa sin centro, y los dos centros con su profesor', async () => {
    await entrarComoAdministrador(admin);
    await prepararEmpresa(admin, await nuevaSesion(), sufijo);
    for (const { letra, page } of centros) {
      await prepararCentro(admin, page, letra, sufijo);
    }
  });

  // Las dos antes que las ofertas: así el diálogo de elegir empresa podría ofrecer la del otro centro.
  await test.step('Cada profesor crea la empresa de su centro → sale en su listado', async () => {
    for (const { letra, page } of centros) {
      await crearEmpresaDelCentro(page, `Empresa del centro ${letra} ${sufijo}`);
    }
  });

  for (const { letra, page, daw, ga } of centros) {
    await test.step(`El profesor ${letra} crea sus dos ofertas → el diálogo solo ofrece la empresa de su centro`, async () => {
      await publicarEnCentro(page, letra, daw, 'DAW', sufijo);
      await publicarEnCentro(page, letra, ga, 'GA', sufijo);
    });
  }

  for (const { letra, page, daw, ga } of centros) {
    await test.step(`Listado del profesor ${letra} → sus dos ofertas, y ninguna más; cada una con su ciclo`, async () => {
      await comprobarListado(page, [daw, ga]);
      await abrirOferta(page, 'centro', daw);
      await comprobarCiclo(page, DAW);
      await abrirOferta(page, 'centro', ga);
      await comprobarCiclo(page, GA);
    });
  }
});
