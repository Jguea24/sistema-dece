// Opciones del menú lateral y los roles que pueden verlas.
// Al agregar módulos nuevos, añada aquí su entrada.
import type { Rol } from "./tipos";

export type IconoMenu = "inicio" | "agenda" | "estudiantes" | "atenciones" | "casos" | "derivaciones" | "reportes" | "usuarios";

export type GrupoMenu = "General" | "Seguimiento" | "Gestión";

export interface OpcionMenu {
  href: string;
  etiqueta: string;
  icono: IconoMenu;
  grupo: GrupoMenu;
  roles: readonly Rol[];
}

const DECE: readonly Rol[] = ["coordinadora", "profesional"];

export const OPCIONES_MENU: readonly OpcionMenu[] = [
  { href: "/panel", etiqueta: "Inicio", icono: "inicio", grupo: "General", roles: ["coordinadora", "profesional", "docente"] },
  { href: "/panel/agenda", etiqueta: "Agenda", icono: "agenda", grupo: "General", roles: DECE },
  { href: "/panel/estudiantes", etiqueta: "Estudiantes", icono: "estudiantes", grupo: "Seguimiento", roles: DECE },
  { href: "/panel/atenciones", etiqueta: "Atenciones", icono: "atenciones", grupo: "Seguimiento", roles: DECE },
  { href: "/panel/casos", etiqueta: "Casos", icono: "casos", grupo: "Seguimiento", roles: DECE },
  { href: "/panel/derivaciones", etiqueta: "Derivaciones", icono: "derivaciones", grupo: "Seguimiento", roles: DECE },
  { href: "/panel/reportes", etiqueta: "Reportes", icono: "reportes", grupo: "Gestión", roles: DECE },
  { href: "/panel/usuarios", etiqueta: "Usuarios", icono: "usuarios", grupo: "Gestión", roles: ["coordinadora"] },
];

export function opcionesParaRol(rol: Rol) {
  return OPCIONES_MENU.filter((opcion) => opcion.roles.includes(rol));
}
