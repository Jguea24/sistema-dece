// Tipos compartidos del módulo de usuarios.

export const ROLES = ["coordinadora", "profesional", "docente"] as const;
export type Rol = (typeof ROLES)[number];

export const NOMBRE_ROL: Record<Rol, string> = {
  coordinadora: "Coordinadora DECE",
  profesional: "Psicólogo/a o profesional DECE",
  docente: "Docente o tutor",
};

export interface Perfil {
  id: string;
  nombres: string;
  apellidos: string;
  cedula: string;
  rol: Rol;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

// Perfil + correo (que vive en auth.users)
export interface UsuarioConCorreo extends Perfil {
  correo: string;
}

// Estado devuelto por las Server Actions a los formularios
export interface EstadoFormulario {
  ok: boolean;
  mensaje?: string;
  errores?: Partial<Record<string, string>>;
  // Valores enviados (nunca contraseñas), para no borrar el formulario si hay error
  valores?: Partial<Record<string, string>>;
}
