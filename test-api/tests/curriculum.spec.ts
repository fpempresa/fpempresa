import { comprobarPermitido, comprobarProhibido, comprobarSinCambios, leer } from '../src/comprobar';
import {
  crearCentro,
  crearCurriculum,
  crearExperiencia,
  crearFormacion,
  crearIdioma,
  crearUsuarioTitulado,
  fechaHaceAnyos,
  modificar,
  type Cambios,
} from '../src/datos';
import { expect, test, type Entidad, type Sesion } from '../src/sesion';

interface Titulares {
  /** La sesión de quien ataca, que es el dueño del registro. */
  sesion: Sesion;
  /** El currículum del dueño. */
  propio: Entidad;
  /** El currículum de la víctima, sin formación, experiencia ni idiomas. */
  ajeno: Entidad;
}

async function crearTitulares(admin: Sesion, entrar: (usuario: Entidad) => Promise<Sesion>): Promise<Titulares> {
  const sesion = await entrar(await crearUsuarioTitulado(admin));
  const propio = await crearCurriculum(sesion);
  const ajeno = await crearCurriculum(await entrar(await crearUsuarioTitulado(admin)));
  expect(ajeno.idTitulado).not.toBe(propio.idTitulado);
  return { sesion, propio, ajeno };
}

/**
 * El dueño no puede pasar el registro al currículum ajeno, pero sí hacer el mismo PUT con el cambio permitido.
 * La ruta es la del registro a partir del rol, por ejemplo FormacionAcademica/3.
 */
async function comprobarNoSePuedeMover(
  admin: Sesion,
  { sesion, propio, ajeno }: Titulares,
  ruta: string,
  cambioPermitido: Cambios,
): Promise<void> {
  const rutaAdmin = `api/administrador/${ruta}`;
  const rutaTitulado = `api/titulado/${ruta}`;
  const antes = await leer(admin, rutaAdmin);
  expect(antes.titulado.idTitulado).toBe(propio.idTitulado);
  // Si ya tuviera ese valor, el uso legítimo no probaría nada.
  expect(antes).not.toMatchObject(cambioPermitido);

  comprobarProhibido(await modificar(sesion, rutaTitulado, { titulado: { idTitulado: ajeno.idTitulado } }));
  await comprobarSinCambios(admin, rutaAdmin, antes);

  // El titulado se envía igual que en el ataque, así que lo que se rechaza es que sea el de otro.
  const permitido = { ...cambioPermitido, titulado: { idTitulado: propio.idTitulado } };
  comprobarPermitido(await modificar(sesion, rutaTitulado, permitido), 200);
  expect(await leer(admin, rutaAdmin)).toMatchObject(permitido);
}

test('CUR-1 un titulado no puede mover su formación al currículum de otro', async ({ admin, entrar }) => {
  const titulares = await crearTitulares(admin, entrar);
  const formacion = await crearFormacion(titulares.sesion, titulares.propio, await crearCentro(admin));

  await comprobarNoSePuedeMover(admin, titulares, `FormacionAcademica/${formacion.idFormacionAcademica}`, {
    fecha: fechaHaceAnyos(2),
  });
});

test('CUR-2 un titulado no puede mover su experiencia laboral al currículum de otro', async ({ admin, entrar }) => {
  const titulares = await crearTitulares(admin, entrar);
  const experiencia = await crearExperiencia(titulares.sesion, titulares.propio);

  await comprobarNoSePuedeMover(admin, titulares, `ExperienciaLaboral/${experiencia.idExperienciaLaboral}`, {
    puestoTrabajo: 'Analista',
  });
});

test('CUR-3 un titulado no puede mover su idioma al currículum de otro', async ({ admin, entrar }) => {
  const titulares = await crearTitulares(admin, entrar);
  const idioma = await crearIdioma(titulares.sesion, titulares.propio);

  await comprobarNoSePuedeMover(admin, titulares, `TituloIdioma/${idioma.idTituloIdioma}`, { nivelIdioma: 'B2' });
});
