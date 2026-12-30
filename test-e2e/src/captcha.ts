import { createDecipheriv } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { expect } from './fixtures';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * La clave con la que la app cifra los captchas (app.captcha.secretKey, en Base32). Sale de CAPTCHA_SECRET_KEY o, si
 * no está, del mismo config.properties con el que se compila la app.
 */
function claveSecreta(): Buffer {
  let clave = process.env.CAPTCHA_SECRET_KEY;
  if (!clave) {
    const entorno = process.env.APP_ENVIRONMENT || 'PRUEBAS';
    const fichero = resolve(__dirname, `../../../private/config.properties.${entorno}`);
    clave = /^app\.captcha\.secretKey\s*=(.*)$/m.exec(readFileSync(fichero, 'utf8'))?.[1];
  }
  if (!clave?.trim()) {
    throw new Error('Falta la clave de los captchas: CAPTCHA_SECRET_KEY o app.captcha.secretKey');
  }
  const bits = [...clave.trim().replace(/=+$/, '')]
    .map((letra) => BASE32.indexOf(letra).toString(2).padStart(5, '0'))
    .join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
}

/** El keyCaptcha es un JWE (A128KW y A128CBC-HS256) que contiene "PALABRA;fecha;aleatorio". */
function descifrar(keyCaptcha: string): string {
  const [, cekCifrada, iv, datos] = keyCaptcha.split('.').map((parte) => Buffer.from(parte, 'base64url'));
  const envoltorio = createDecipheriv('id-aes128-wrap', claveSecreta(), Buffer.alloc(8, 0xa6));
  const cek = Buffer.concat([envoltorio.update(cekCifrada), envoltorio.final()]);
  // La primera mitad de la clave es para la firma; la segunda, para el cifrado.
  const cifrado = createDecipheriv('aes-128-cbc', cek.subarray(16), iv);
  return Buffer.concat([cifrado.update(datos), cifrado.final()]).toString('utf8').split(';')[0];
}

/** Escribe la palabra de la imagen que se ve. Cada captcha vale para un solo intento. */
export async function rellenarCaptcha(page: Page): Promise<void> {
  // Por el src: la imagen no tiene nombre accesible. Está vacío hasta que el servidor da la clave.
  const imagen = page.locator('img[src*="/Captcha/image"]');
  await expect(imagen).toHaveAttribute('src', /keyCaptcha=.+/);
  const src = (await imagen.getAttribute('src'))!;
  const keyCaptcha = new URL(src, page.url()).searchParams.get('keyCaptcha')!;
  await page.getByLabel('Escribe el texto de la siguiente imagen').fill(descifrar(keyCaptcha));
}
