import { createDecipheriv } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Lo mismo que test-e2e/src/captcha.ts: son dos proyectos de npm independientes. Si cambia el cifrado, hay que cambiar los dos.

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

/** La palabra de un captcha. El keyCaptcha es un JWE (A128KW y A128CBC-HS256) que contiene "PALABRA;fecha;aleatorio". */
export function resolverCaptcha(keyCaptcha: string): string {
  const [, cekCifrada, iv, datos] = keyCaptcha.split('.').map((parte) => Buffer.from(parte, 'base64url'));
  const envoltorio = createDecipheriv('id-aes128-wrap', claveSecreta(), Buffer.alloc(8, 0xa6));
  const cek = Buffer.concat([envoltorio.update(cekCifrada), envoltorio.final()]);
  // La primera mitad de la clave es para la firma; la segunda, para el cifrado.
  const cifrado = createDecipheriv('aes-128-cbc', cek.subarray(16), iv);
  return Buffer.concat([cifrado.update(datos), cifrado.final()]).toString('utf8').split(';')[0];
}
