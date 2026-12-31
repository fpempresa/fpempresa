import { cambiarEstadoProfesor, crearCentro, crearUsuario, entrarComoAdministrador } from '../../src/administrador';
import { nuevoSufijo, nuevoUsuario } from '../../src/datos';
import { esperarReposo, test, expect } from '../../src/fixtures';
import { enRuta, entrar, menu } from '../../src/pantalla';

const OPCIONES = [
  'Panel de control',
  'Centro',
  'Profesores',
  'Empresas',
  'Ofertas',
  'Estadísticas',
  'Certificar',
  'Mis datos',
];

// Al rechazado se le ve el menú entero, pero solo puede elegir centro. Ninguna opción debe echarlo de la
// aplicación: un 403 del API lleva a la pantalla de acceso. Lo creado no se borra (ver CLAUDE.md).
test('test-015-menu-profesor-rechazado', async ({ nuevaSesion }) => {
  const sufijo = nuevoSufijo();
  const profesor = nuevoUsuario('rechazado', sufijo);
  const centro = `Centro ${sufijo}`;
  const admin = await nuevaSesion();
  const page = await nuevaSesion();

  await test.step('El administrador crea el centro y su profesor, y lo rechaza', async () => {
    await entrarComoAdministrador(admin);
    await crearCentro(admin, centro, `contacto.${sufijo}@example.com`);
    await crearUsuario(admin, 'CENTRO', profesor, centro);
    await cambiarEstadoProfesor(admin, profesor, centro, { antes: 'Aceptado', despues: 'Rechazado' });
  });

  await test.step('El profesor rechazado entra → la app lo lleva a elegir centro', async () => {
    await entrar(page, profesor, 'centro', '/pertenenciacentro');
  });

  for (const opcion of OPCIONES) {
    await test.step(`Pulsar «${opcion}» en el menú → vuelve a elegir centro`, async () => {
      await menu(page, opcion);
      await esperarReposo(page);
      await expect(page).toHaveURL(enRuta('centro', '/pertenenciacentro'));
      await expect(page.getByText('Selecciona el centro educativo al que')).toBeVisible();
    });
  }
});
