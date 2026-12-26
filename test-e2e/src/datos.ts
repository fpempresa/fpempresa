import { randomInt } from 'node:crypto';

export type TipoUsuario = 'EMPRESA' | 'CENTRO' | 'TITULADO';

export type Usuario = {
  correo: string;
  contrasenya: string;
  nombre: string;
  apellidos: string;
};

export const ADMINISTRADOR = { correo: 'administrador@fpempresa.net', contrasenya: 'administrador' };

/** El nombre de la provincia tal como sale en las listas, y su municipio. */
export const PROVINCIA = 'Valencia/Valéncia';
export const MUNICIPIO = 'Valencia';

export type Ciclo = { familia: string; grado: string; nombre: string; ley: string };

export const DAW: Ciclo = {
  familia: 'Informática y Comunicaciones',
  grado: 'Grado superior',
  nombre: 'Desarrollo de Aplicaciones Web',
  ley: 'LOE',
};

export const GA: Ciclo = {
  familia: 'Administración y Gestión',
  grado: 'Grado medio',
  nombre: 'Gestión Administrativa',
  ley: 'LOE',
};

/** Sufijo único: hace que cada ejecución de cada test tenga sus propios datos. */
export function nuevoSufijo(): string {
  return `${Date.now()}-${randomInt(1000, 10_000)}`;
}

export function nuevoUsuario(tipo: string, sufijo: string): Usuario {
  return {
    correo: `${tipo}.${sufijo}@example.com`,
    contrasenya: 'Prueba#2026',
    nombre: 'Prueba',
    apellidos: `${tipo} ${sufijo}`,
  };
}

/** Un NIF válido al azar: el número de documento no se puede repetir en la app. */
export function nuevoNif(): string {
  const numero = randomInt(10_000_000, 100_000_000);
  return `${numero}${'TRWAGMYFPDXBNJZSQVHLCKE'[numero % 23]}`;
}

/** La fecha de hoy como la muestra la app. */
export function hoy(): string {
  const fecha = new Date();
  const dosCifras = (n: number) => String(n).padStart(2, '0');
  return `${dosCifras(fecha.getDate())}/${dosCifras(fecha.getMonth() + 1)}/${fecha.getFullYear()}`;
}
