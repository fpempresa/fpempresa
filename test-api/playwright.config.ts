import { defineConfig } from '@playwright/test';

// La barra final es necesaria: sin ella, al resolver "api/session" se perdería "/fpempresa".
const baseURL = (process.env.BASE_URL ?? 'http://localhost:7080/fpempresa/').replace(/\/*$/, '/');

export default defineConfig({
  testDir: './tests',
  // Los tests van de uno en uno y sin reintentos: un fallo intermitente también hay que verlo.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    // Las trazas guardarían las contraseñas y las cookies. Las peticiones las adjunta src/sesion.ts sin ellas.
    trace: 'off',
  },
});
