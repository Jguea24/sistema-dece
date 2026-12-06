// Opciones del menú lateral y los roles que pueden verlas.
// Al agregar módulos nuevos, añada aquí su entrada.
import type { Rol } from "./tipos";

export type IconoMenu = "inicio" | "usuarios";

export interface OpcionMenu {
  href: string;
  etiqueta: string;
  icono: IconoMenu;
  roles: readonly Rol[];
}

export const OPCIONES_MENU: readonly OpcionMenu[] = [
  { href: "/panel", etiqueta: "Inicio", icono: "inicio", roles: ["coordinadora", "profesional", "docente"] },
  { href: "/panel/usuarios", etiqueta: "Usuarios", icono: "usuarios", roles: ["coordinadora"] },
];

export function opcionesParaRol(rol: Rol) {
  return OPCIONES_MENU.filter((opcion) => opcion.roles.includes(rol));
}
