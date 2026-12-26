import type { Page } from '@playwright/test';
import { entrarComoAdministrador } from './administrador';
import { crearEmpresaDelCentro, prepararCentro } from './centro';
import { DAW, GA, type Usuario } from './datos';
import { prepararEmpresa } from './empresa';
import { abrirVisible, inscribirseEnCentro, inscribirseEnEmpresa } from './inscripcion';
import { crearOfertaDeCentro, crearOfertaDeEmpresa } from './ofertas';
import { prepararTitulado } from './titulado';

/** Los puestos de las ofertas de un test. La clave dice quién la publica y de qué ciclo es. */
export function puestos(sufijo: string) {
  return {
    empDaw: `Oferta empresa DAW ${sufijo}`,
    empGa: `Oferta empresa GA ${sufijo}`,
    aDaw: `Oferta centro A DAW ${sufijo}`,
    aGa: `Oferta centro A GA ${sufijo}`,
    bDaw: `Oferta centro B DAW ${sufijo}`,
    bGa: `Oferta centro B GA ${sufijo}`,
  };
}

function contactoDeCentro(letra: 'A' | 'B', sufijo: string): string {
  return `Escribir a contacto.${letra.toLowerCase()}.${sufijo}@example.com`;
}

export type Escenario = {
  sufijo: string;
  ofertas: ReturnType<typeof puestos>;
  admin: Page;
  empresa: Page;
  profesorA: Page;
  titulado: Page;
  usuarioTitulado: Usuario;
};

/**
 * Una empresa sin centro, el centro A con su profesor y su empresa, y un titulado DAW del centro A, todos con su
 * sesión abierta; y las ofertas DAW de la empresa y del centro A, que son las que ve el titulado.
 */
export async function prepararEscenario(nuevaSesion: () => Promise<Page>, sufijo: string): Promise<Escenario> {
  const [admin, empresa, profesorA, titulado] = [
    await nuevaSesion(),
    await nuevaSesion(),
    await nuevaSesion(),
    await nuevaSesion(),
  ];
  const ofertas = puestos(sufijo);
  await entrarComoAdministrador(admin);
  await prepararEmpresa(admin, empresa, sufijo);
  const { centro } = await prepararCentro(admin, profesorA, 'A', sufijo);
  const usuarioTitulado = await prepararTitulado(admin, titulado, centro, sufijo);

  await crearOfertaDeEmpresa(empresa, ofertas.empDaw, DAW);
  await crearEmpresaDelCentro(profesorA, `Empresa del centro A ${sufijo}`);
  await publicarEnCentro(profesorA, 'A', ofertas.aDaw, 'DAW', sufijo);
  return { sufijo, ofertas, admin, empresa, profesorA, titulado, usuarioTitulado };
}

export async function publicarEnCentro(
  profesor: Page,
  letra: 'A' | 'B',
  puesto: string,
  ciclo: 'DAW' | 'GA',
  sufijo: string,
): Promise<void> {
  await crearOfertaDeCentro(
    profesor,
    puesto,
    ciclo === 'DAW' ? DAW : GA,
    `Empresa del centro ${letra} ${sufijo}`,
    contactoDeCentro(letra, sufijo),
  );
}

/** El centro B, con su profesor ya dentro, su empresa y sus dos ofertas. */
export async function prepararCentroB(admin: Page, profesorB: Page, sufijo: string): Promise<void> {
  const ofertas = puestos(sufijo);
  await prepararCentro(admin, profesorB, 'B', sufijo);
  await crearEmpresaDelCentro(profesorB, `Empresa del centro B ${sufijo}`);
  await publicarEnCentro(profesorB, 'B', ofertas.bDaw, 'DAW', sufijo);
  await publicarEnCentro(profesorB, 'B', ofertas.bGa, 'GA', sufijo);
}

/** Las ofertas GA de la empresa y del centro A, que el titulado no ve. */
export async function publicarOfertasGa({ empresa, profesorA, ofertas, sufijo }: Escenario): Promise<void> {
  await crearOfertaDeEmpresa(empresa, ofertas.empGa, GA);
  await publicarEnCentro(profesorA, 'A', ofertas.aGa, 'GA', sufijo);
}

/** El titulado se inscribe en las dos ofertas que ve. */
export async function inscribirEnLasDos({ titulado, ofertas, sufijo }: Escenario): Promise<void> {
  await abrirVisible(titulado, ofertas.empDaw);
  await inscribirseEnEmpresa(titulado);
  await abrirVisible(titulado, ofertas.aDaw);
  await inscribirseEnCentro(titulado, contactoDeCentro('A', sufijo));
}
