import { expect } from '@playwright/test';
import type { Entidad, Respuesta, Sesion } from './sesion';

/**
 * La petición forma parte de la preparación del test y tiene que haber ido bien.
 * Devuelve el cuerpo ya convertido, o undefined si está vacío.
 */
export function exigirPreparacion(respuesta: Respuesta, codigo: number): any {
  expect(respuesta.codigo, `Falla la preparación del test: ${respuesta.resumen}`).toBe(codigo);
  return respuesta.texto === '' ? undefined : respuesta.json();
}

/**
 * El uso legítimo está permitido y responde con ese código exacto.
 * Devuelve el cuerpo ya convertido, o undefined si está vacío.
 */
export function comprobarPermitido(respuesta: Respuesta, codigo: number): any {
  expect(respuesta.codigo, `Se esperaba que estuviera permitido: ${respuesta.resumen}`).toBe(codigo);
  return respuesta.texto === '' ? undefined : respuesta.json();
}

/** Rechazado por falta de permisos: 403 con el cuerpo vacío. */
export function comprobarProhibido(respuesta: Respuesta): void {
  expect(respuesta.codigo, `Se esperaba un 403: ${respuesta.resumen}`).toBe(403);
  expect(respuesta.texto === '', `Se esperaba un 403 con el cuerpo vacío: ${respuesta.resumen}`).toBe(true);
}

/** Rechazado por una regla de negocio: 400 y, como único mensaje, exactamente ese. */
export function comprobarReglaNegocio(respuesta: Respuesta, mensaje: string): void {
  expect(respuesta.codigo, `Se esperaba un 400: ${respuesta.resumen}`).toBe(400);
  const mensajes = (respuesta.json() as Entidad[]).map((businessMessage) => businessMessage.message);
  expect(mensajes, `El mensaje no es el esperado: ${respuesta.resumen}`).toEqual([mensaje]);
}

/** Lee un dato, que tiene que poder leerse, y lo devuelve. */
export async function leer(sesion: Sesion, ruta: string): Promise<Entidad> {
  const respuesta = await sesion.get(ruta);
  expect(respuesta.codigo, `No se ha podido leer el dato: ${respuesta.resumen}`).toBe(200);
  return respuesta.json();
}

/** Quita los $toString: algunos llevan la dirección del objeto Java, que es distinta en cada lectura. */
function sinToString(valor: any): any {
  if (Array.isArray(valor)) {
    return valor.map(sinToString);
  }
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor)
        .filter(([clave]) => clave !== '$toString')
        .map(([clave, v]) => [clave, sinToString(v)]),
    );
  }
  return valor;
}

/** Vuelve a leer un dato y comprueba que está igual que en la lectura anterior, hecha con la misma ruta. */
export async function comprobarSinCambios(sesion: Sesion, ruta: string, antes: Entidad): Promise<void> {
  const ahora = await leer(sesion, ruta);
  expect(sinToString(ahora), `Ha cambiado ${ruta}`).toEqual(sinToString(antes));
}
