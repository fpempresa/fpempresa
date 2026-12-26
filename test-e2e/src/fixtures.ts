import { test as base, expect, type BrowserContext, type Page, type Request } from '@playwright/test';

type Fixtures = {
  /** Errores que el test provoca a propósito: test.use({ erroresEsperados: [/.../] }). */
  erroresEsperados: RegExp[];
  /** Abre una página con su propia sesión, para tener a varios usuarios dentro a la vez. */
  nuevaSesion: () => Promise<Page>;
};

/** Peticiones al API sin acabar de cada página, y cuándo cambiaron por última vez. */
const red = new WeakMap<Page, { pendientes: Set<Request>; ultimoCambio: number }>();

function seguirPeticiones(page: Page): void {
  const estado = { pendientes: new Set<Request>(), ultimoCambio: Date.now() };
  red.set(page, estado);
  page.on('request', (peticion) => {
    if (peticion.isNavigationRequest() && peticion.frame() === page.mainFrame()) {
      // Al cambiar de documento, las del anterior ya no cuentan.
      estado.pendientes.clear();
      estado.ultimoCambio = Date.now();
    } else if (peticion.url().includes('/api/')) {
      estado.pendientes.add(peticion);
      estado.ultimoCambio = Date.now();
    }
  });
  const acabar = (peticion: Request) => {
    if (estado.pendientes.delete(peticion)) {
      estado.ultimoCambio = Date.now();
    }
  };
  page.on('requestfinished', acabar);
  page.on('requestfailed', acabar);
}

/** Espera a que la página acabe de cargar sus datos: ninguna petición al API pendiente ni nueva en medio segundo. */
export async function esperarReposo(page: Page): Promise<void> {
  const estado = red.get(page)!;
  await expect
    .poll(
      () => {
        const pendientes = [...estado.pendientes].map((peticion) => `${peticion.method()} ${peticion.url()}`);
        return pendientes.length > 0 || Date.now() - estado.ultimoCambio > 500 ? pendientes : 'recién acabadas';
      },
      { message: 'peticiones al API sin acabar', intervals: [100] },
    )
    .toEqual([]);
}

/**
 * Apunta los console.error, las excepciones y las respuestas 4xx/5xx de todas las páginas del contexto.
 * Solo cuenta lo que viene de la app: la portada incrusta un vídeo de YouTube, cuyos errores no son suyos.
 */
function vigilar(context: BrowserContext, baseURL: string, errores: string[], cuerpos: Promise<void>[]): void {
  const origen = new URL(baseURL).origin;
  const esDeLaApp = (url: string) => !/^https?:/.test(url) || new URL(url).origin === origen;

  context.on('console', (mensaje) => {
    const url = mensaje.location().url;
    if (mensaje.type() === 'error' && esDeLaApp(url)) {
      errores.push(`console.error: ${mensaje.text()} @ ${url}`);
    }
  });
  context.on('weberror', (error) => {
    errores.push(`excepción: ${error.error().stack ?? error.error().message}`);
  });
  context.on('response', (respuesta) => {
    if (respuesta.status() >= 400 && esDeLaApp(respuesta.url())) {
      const i = errores.push(`respuesta: ${respuesta.status()} ${respuesta.request().method()} ${respuesta.url()}`) - 1;
      // El cuerpo dice qué ha rechazado el servidor. Puede no estar si la página ya ha cambiado.
      cuerpos.push(
        respuesta.text().then(
          (cuerpo) => void (errores[i] += ` ${cuerpo.slice(0, 500)}`),
          () => undefined,
        ),
      );
    }
  });
}

export const test = base.extend<Fixtures>({
  erroresEsperados: [[], { option: true }],

  nuevaSesion: async ({ browser, baseURL, erroresEsperados }, use) => {
    const errores: string[] = [];
    const cuerpos: Promise<void>[] = [];
    const contextos: BrowserContext[] = [];

    await use(async () => {
      const context = await browser.newContext();
      vigilar(context, baseURL!, errores, cuerpos);
      contextos.push(context);
      const page = await context.newPage();
      seguirPeticiones(page);
      return page;
    });

    await Promise.all(cuerpos);
    for (const context of contextos) {
      await context.close();
    }
    const inesperados = errores.filter((texto) => !erroresEsperados.some((patron) => patron.test(texto)));
    expect(inesperados, 'errores de consola, excepciones o respuestas 4xx/5xx no esperados').toEqual([]);
  },

  // Los tests abren sus páginas con nuevaSesion. Si alguno usa page, también queda vigilada.
  page: async ({ nuevaSesion }, use) => {
    await use(await nuevaSesion());
  },
});

export { expect };
