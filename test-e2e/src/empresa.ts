import type { Page } from '@playwright/test';
import { crearEmpresa, crearUsuario } from './administrador';
import { nuevoUsuario, type Usuario } from './datos';
import { entrar } from './pantalla';

/** Preparación completa: el administrador crea la empresa, sin centro, y su usuario, y este entra. */
export async function prepararEmpresa(admin: Page, empresa: Page, sufijo: string): Promise<Usuario> {
  const usuario = nuevoUsuario('empresa', sufijo);
  const nombre = `Empresa ${sufijo}`;
  await crearEmpresa(admin, nombre, usuario);
  await crearUsuario(admin, 'EMPRESA', usuario, nombre);
  await entrar(empresa, usuario, 'empresa');
  return usuario;
}
