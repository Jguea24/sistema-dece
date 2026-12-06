// Validaciones compartidas entre cliente y servidor.
// El servidor SIEMPRE vuelve a validar: la validación del cliente es solo para la experiencia de uso.
import { ROLES, type Rol } from "./tipos";

/**
 * Valida una cédula ecuatoriana (persona natural) con el algoritmo oficial del Registro Civil:
 * - 10 dígitos.
 * - Código de provincia (2 primeros dígitos): 01–24, o 30 para ecuatorianos registrados en el exterior.
 * - Tercer dígito menor a 6.
 * - Dígito verificador (módulo 10): los 9 primeros dígitos se multiplican por 2,1,2,1,...;
 *   si un producto es mayor que 9 se le resta 9; se suman y el verificador es (10 - suma % 10) % 10.
 */
export function validarCedula(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;

  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;

  if (Number(cedula[2]) >= 6) return false;

  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const suma = coeficientes.reduce((acumulado, coeficiente, i) => {
    let producto = Number(cedula[i]) * coeficiente;
    if (producto > 9) producto -= 9;
    return acumulado + producto;
  }, 0);

  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(cedula[9]);
}

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Letras (incluye tildes y ñ), espacios, apóstrofo y guion
const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;

export interface DatosUsuario {
  nombres: string;
  apellidos: string;
  cedula: string;
  correo: string;
  rol: Rol;
}

export interface DatosNuevoUsuario extends DatosUsuario {
  contrasena: string;
}

type Errores = Partial<Record<keyof DatosNuevoUsuario, string>>;

// Normaliza espacios repetidos
function limpiar(valor: unknown): string {
  return typeof valor === "string" ? valor.trim().replace(/\s+/g, " ") : "";
}

/** Valida y normaliza los datos de un usuario. Si incluirContrasena es true, la valida también. */
export function validarDatosUsuario(
  entrada: Record<string, unknown>,
  incluirContrasena: boolean,
): { datos: DatosNuevoUsuario; errores: Errores } {
  const datos: DatosNuevoUsuario = {
    nombres: limpiar(entrada.nombres),
    apellidos: limpiar(entrada.apellidos),
    cedula: limpiar(entrada.cedula).replace(/\D/g, ""),
    correo: limpiar(entrada.correo).toLowerCase(),
    rol: limpiar(entrada.rol) as Rol,
    contrasena: typeof entrada.contrasena === "string" ? entrada.contrasena : "",
  };

  const errores: Errores = {};

  if (datos.nombres.length < 2 || datos.nombres.length > 100) {
    errores.nombres = "Ingrese los nombres (entre 2 y 100 caracteres).";
  } else if (!REGEX_NOMBRE.test(datos.nombres)) {
    errores.nombres = "Los nombres solo pueden contener letras y espacios.";
  }

  if (datos.apellidos.length < 2 || datos.apellidos.length > 100) {
    errores.apellidos = "Ingrese los apellidos (entre 2 y 100 caracteres).";
  } else if (!REGEX_NOMBRE.test(datos.apellidos)) {
    errores.apellidos = "Los apellidos solo pueden contener letras y espacios.";
  }

  if (!/^\d{10}$/.test(datos.cedula)) {
    errores.cedula = "La cédula debe tener exactamente 10 dígitos.";
  } else if (!validarCedula(datos.cedula)) {
    errores.cedula = "La cédula ingresada no es válida.";
  }

  if (!REGEX_CORREO.test(datos.correo) || datos.correo.length > 254) {
    errores.correo = "Ingrese un correo electrónico válido.";
  }

  if (!ROLES.includes(datos.rol)) {
    errores.rol = "Seleccione un rol válido.";
  }

  if (incluirContrasena) {
    const error = validarContrasena(datos.contrasena);
    if (error) errores.contrasena = error;
  }

  return { datos, errores };
}

/** Contraseña temporal: mínimo 10 caracteres, con mayúscula, minúscula y número. */
export function validarContrasena(contrasena: string): string | null {
  if (contrasena.length < 10 || contrasena.length > 72) {
    return "La contraseña debe tener entre 10 y 72 caracteres.";
  }
  if (!/[a-z]/.test(contrasena) || !/[A-Z]/.test(contrasena) || !/\d/.test(contrasena)) {
    return "Debe incluir al menos una mayúscula, una minúscula y un número.";
  }
  return null;
}

// Valida que un id tenga formato UUID
export function esUuid(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor)
  );
}
