import { defineConfig, devices } from '@playwright/test';

// La barra final es necesaria: sin ella, al resolver "site/index.html" se perdería "/fpempresa".
const baseURL = (process.env.BASE_URL ?? 'http://localhost:7080/fpempresa/').replace(/\/*$/, '/');

export default defineConfig({
  testDir: './tests',
  // Cada spec crea sus propios datos, así que los ficheros se pueden ejecutar a la vez.
  workers: 3,
  // Un reintento escondería un fallo intermitente.
  retries: 0,
  // Cada test prepara todos sus datos por pantalla, con varios usuarios: necesita más de los 30 s por defecto.
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    // Las trazas guardarían las contraseñas y las cookies. Para depurar en local: --trace retain-on-failure.
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
