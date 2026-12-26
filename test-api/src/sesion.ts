import { test as base, type APIRequestContext, type APIResponse } from '@playwright/test';

/** Una entidad tal como la devuelve el API. */
export type Entidad = Record<string, any>;

export type Rol = 'administrador' | 'empresa' | 'centro' | 'titulado' | 'site';

export interface Opciones {
  /** Parámetros de la URL, por ejemplo { 'empresa.idEmpresa': 3, $orderby: 'nombre asc' }. */
  parametros?: Record<string, string | number | boolean>;
  /** Cuerpo, que se envía como JSON. */
  datos?: unknown;
  /** Cuerpo, que se envía como un formulario. */
  formulario?: Record<string, string>;
}

/** Lo que ha respondido el API a una petición. Nunca lanza un error por el código: eso lo decide quien la usa. */
export interface Respuesta {
  metodo: string;
  url: string;
  codigo: number;
  texto: string;
  /** El cuerpo ya convertido. Falla si no es JSON. */
  json(): any;
  /** Petición, código y cuerpo, sin datos secretos, para los mensajes de error. */
  resumen: string;
}

const EMAIL_ADMINISTRADOR = 'administrador@fpempresa.net';

/**
 * Las contraseñas de los usuarios, por su correo. Se guardan aparte, y no dentro del usuario,
 * para que no salgan en el informe al comparar o mostrar un usuario.
 */
const contrasenyas = new Map<string, string>([[EMAIL_ADMINISTRADOR, 'administrador']]);

export function recordarContrasenya(email: string, contrasenya: string): void {
  contrasenyas.set(email, contrasenya);
}

const CLAVES_SECRETAS = /passw|contrasenya|token|^clave/i;

/** Copia el valor ocultando los datos secretos. Un secreto a null se deja, porque no revela nada. */
function ocultarSecretos(valor: unknown): unknown {
  if (Array.isArray(valor)) {
    return valor.map(ocultarSecretos);
  }
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([clave, v]) => [
        clave,
        CLAVES_SECRETAS.test(clave) && v !== null && v !== undefined ? '[oculto]' : ocultarSecretos(v),
      ]),
    );
  }
  return valor;
}

/** El cuerpo de la respuesta para el informe: convertido si es JSON y tal cual si no lo es. */
function cuerpoSinSecretos(texto: string): unknown {
  try {
    return ocultarSecretos(JSON.parse(texto));
  } catch {
    return texto;
  }
}

/** Un cliente del API con sus propias cookies: el de un usuario que ha entrado o el de alguien sin sesión. */
export class Sesion {
  constructor(
    private readonly contexto: APIRequestContext,
    /** Quién hace las peticiones. Sale en el informe. */
    readonly nombre: string,
    /** La parte de la URL que le corresponde: api/<rol>/... */
    readonly rol: Rol,
  ) {}

  get(ruta: string, parametros?: Opciones['parametros']): Promise<Respuesta> {
    return this.enviar('GET', ruta, { parametros });
  }

  post(ruta: string, datos?: unknown): Promise<Respuesta> {
    return this.enviar('POST', ruta, { datos });
  }

  put(ruta: string, datos: unknown): Promise<Respuesta> {
    return this.enviar('PUT', ruta, { datos });
  }

  patch(ruta: string, datos?: unknown): Promise<Respuesta> {
    return this.enviar('PATCH', ruta, { datos });
  }

  delete(ruta: string): Promise<Respuesta> {
    return this.enviar('DELETE', ruta);
  }

  /** Hace la petición y la deja en el informe, sin cabeceras, cookies ni contraseñas. */
  async enviar(metodo: string, ruta: string, opciones: Opciones = {}): Promise<Respuesta> {
    if (ruta.startsWith('/')) {
      throw new Error(`La ruta '${ruta}' no puede empezar por '/', o se perdería el contexto de la aplicación`);
    }

    const parametros = Object.entries(opciones.parametros ?? {});
    const url = ruta + (parametros.length > 0 ? '?' + parametros.map(([n, v]) => `${n}=${v}`).join('&') : '');

    return test.step(`${metodo} ${url} (${this.nombre})`, async () => {
      let respuesta: APIResponse;
      let texto: string;
      try {
        respuesta = await this.contexto.fetch(ruta, {
          method: metodo,
          params: opciones.parametros,
          data: opciones.datos,
          form: opciones.formulario,
          // Una redirección no es una respuesta del API: se quiere ver tal cual.
          maxRedirects: 0,
        });
        texto = await respuesta.text();
      } catch (error) {
        // El error original incluye las cabeceras, y por tanto la cookie: solo se deja su primera línea.
        const causa = String((error as Error).message).split('\n')[0];
        throw new Error(`No se ha podido hacer la petición ${metodo} ${url}. ¿Está arrancada la app? ${causa}`);
      }

      const codigo = respuesta.status();
      const enviado = opciones.datos ?? opciones.formulario;
      const cuerpo = cuerpoSinSecretos(texto);
      const resumen = `${metodo} ${url} -> ${codigo}\n${texto === '' ? '(cuerpo vacío)' : JSON.stringify(cuerpo, null, 2)}`;
      await test.info().attach(`${metodo} ${url} -> ${codigo}`, {
        contentType: 'application/json',
        body: JSON.stringify(
          { quien: this.nombre, metodo, url, enviado: ocultarSecretos(enviado), codigo, respuesta: cuerpo },
          null,
          2,
        ),
      });

      return {
        metodo,
        url,
        codigo,
        texto,
        resumen,
        json() {
          try {
            return JSON.parse(texto);
          } catch {
            throw new Error(`La respuesta no es JSON: ${resumen}`);
          }
        },
      };
    });
  }
}

interface Utilidades {
  /** Entra con un usuario creado con src/datos.ts y devuelve su sesión. Cada llamada abre una sesión nueva. */
  entrar: (usuario: Entidad) => Promise<Sesion>;
  /** Sesión del administrador. */
  admin: Sesion;
  /** Cliente sin sesión. */
  anonimo: Sesion;
}

/** El test de Playwright con las sesiones ya preparadas. Se cierran solas al acabar cada test. */
export const test = base.extend<Utilidades & { abrirContexto: () => Promise<APIRequestContext> }>({
  abrirContexto: async ({ playwright, baseURL }, use) => {
    const contextos: APIRequestContext[] = [];
    await use(async () => {
      const contexto = await playwright.request.newContext({
        baseURL,
        extraHTTPHeaders: { Accept: 'application/json' },
      });
      contextos.push(contexto);
      return contexto;
    });
    for (const contexto of contextos) {
      await contexto.dispose();
    }
  },

  entrar: async ({ abrirContexto }, use) => {
    await use(async (usuario) => {
      const password = contrasenyas.get(usuario.email);
      if (password === undefined) {
        // No se intenta con otra: las contraseñas erróneas bloquean la cuenta.
        throw new Error(`No se sabe la contraseña de '${usuario.email}': hay que crearlo con src/datos.ts`);
      }

      const contexto = await abrirContexto();
      const rol = String(usuario.tipoUsuario).toLowerCase() as Rol;
      const sesion = new Sesion(contexto, `${rol} ${usuario.email}`, rol);
      const respuesta = await sesion.enviar('POST', 'api/session', { formulario: { login: usuario.email, password } });
      const cookies = (await contexto.storageState()).cookies;
      if (respuesta.codigo !== 200 || !cookies.some((cookie) => cookie.name === 'XSRF-TOKEN' && cookie.value !== '')) {
        throw new Error(`No ha podido entrar '${usuario.email}': ${respuesta.resumen}`);
      }
      return sesion;
    });
  },

  admin: async ({ entrar }, use) => {
    await use(await entrar({ email: EMAIL_ADMINISTRADOR, tipoUsuario: 'ADMINISTRADOR' }));
  },

  anonimo: async ({ abrirContexto }, use) => {
    await use(new Sesion(await abrirContexto(), 'sin sesión', 'site'));
  },
});

export { expect } from '@playwright/test';
