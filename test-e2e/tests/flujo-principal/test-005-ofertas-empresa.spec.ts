import { entrarComoAdministrador } from '../../src/administrador';
import { DAW, GA, nuevoSufijo } from '../../src/datos';
import { prepararEmpresa } from '../../src/empresa';
import { puestos } from '../../src/escenario';
import { test } from '../../src/fixtures';
import { abrirOferta, comprobarCiclo, comprobarListado, crearOfertaDeEmpresa } from '../../src/ofertas';

// Lo creado no se borra (ver CLAUDE.md).
test('test-005-ofertas-empresa', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const ofertas = puestos(sufijo);
  const admin = await nuevaSesion();
  const page = await nuevaSesion();

  await test.step('Preparar una empresa sin centro y su usuario', async () => {
    await entrarComoAdministrador(admin);
    await prepararEmpresa(admin, page, sufijo);
    await comprobarListado(page, []);
  });

  // De ciclos distintos: una empresa sin centro no puede repetir ciclo en la misma provincia en 60 días.
  await test.step('Crear la oferta DAW, con la provincia y el municipio de la empresa → aviso, y sale en el listado', async () => {
    await crearOfertaDeEmpresa(page, ofertas.empDaw, DAW);
  });

  await test.step('Crear la oferta GA → aviso, y sale en el listado', async () => {
    await crearOfertaDeEmpresa(page, ofertas.empGa, GA);
  });

  await test.step('Listado → las dos ofertas, y ninguna más', async () => {
    await comprobarListado(page, [ofertas.empDaw, ofertas.empGa]);
  });

  await test.step('Abrir cada oferta → tiene marcado solo su ciclo', async () => {
    await abrirOferta(page, 'empresa', ofertas.empDaw);
    await comprobarCiclo(page, DAW);
    await abrirOferta(page, 'empresa', ofertas.empGa);
    await comprobarCiclo(page, GA);
  });
});
