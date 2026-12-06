// Catálogos, tipos y validación de la ficha del estudiante.
// Se usa en el cliente (validación inmediata) y en el servidor (validación definitiva).
import { validarCedula } from "./validacion";

// ---------------------------------------------------------------------
// Catálogos (deben coincidir con los enum/check de la base de datos)
// ---------------------------------------------------------------------
export const CURSOS = {
  inicial_1: "Inicial 1",
  inicial_2: "Inicial 2",
  egb_1: "1.º EGB",
  egb_2: "2.º EGB",
  egb_3: "3.º EGB",
  egb_4: "4.º EGB",
  egb_5: "5.º EGB",
  egb_6: "6.º EGB",
  egb_7: "7.º EGB",
  egb_8: "8.º EGB",
  egb_9: "9.º EGB",
  egb_10: "10.º EGB",
  bgu_1: "1.º BGU",
  bgu_2: "2.º BGU",
  bgu_3: "3.º BGU",
} as const;
export type Curso = keyof typeof CURSOS;

export const JORNADAS = { matutina: "Matutina", vespertina: "Vespertina", nocturna: "Nocturna" } as const;
export type Jornada = keyof typeof JORNADAS;

export const TIPOS_DOCUMENTO = { cedula: "Cédula", pasaporte: "Pasaporte", otro: "Otro documento" } as const;
export type TipoDocumento = keyof typeof TIPOS_DOCUMENTO;

export const PARENTESCOS = {
  madre: "Madre",
  padre: "Padre",
  abuelo: "Abuelo/a",
  tio: "Tío/a",
  hermano: "Hermano/a",
  tutor_legal: "Tutor/a legal",
  otro: "Otro",
} as const;
export type Parentesco = keyof typeof PARENTESCOS;

export const TIPOS_DISCAPACIDAD = {
  fisica: "Física",
  intelectual: "Intelectual",
  auditiva: "Auditiva",
  visual: "Visual",
  psicosocial: "Psicosocial",
  multiple: "Múltiple",
  otra: "Otra",
} as const;

export const VIVE_CON = {
  ambos_padres: "Ambos padres",
  madre: "Solo con la madre",
  padre: "Solo con el padre",
  abuelos: "Abuelos",
  otros_familiares: "Otros familiares",
  tutor_legal: "Tutor/a legal",
  otro: "Otra persona o situación",
} as const;

export const PARALELOS = "ABCDEFGHIJ".split("");
export const MAX_CONTACTOS_ADICIONALES = 4;

// ---------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------
export interface Estudiante {
  id: string;
  tipo_documento: TipoDocumento;
  numero_documento: string;
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string | null;
  curso: Curso;
  paralelo: string;
  jornada: Jornada;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Contacto {
  nombres_completos: string;
  parentesco: string;
  numero_documento: string;
  telefono: string;
  telefono_alterno: string;
  correo: string;
  direccion: string;
  es_representante_legal: boolean;
}

export interface DatosRelevantes {
  tiene_discapacidad: boolean;
  tipo_discapacidad: string;
  porcentaje_discapacidad: string;
  enfermedades: string;
  medicacion: string;
  vive_con: string;
  vive_con_detalle: string;
  observaciones: string;
}

/** Lo que envía el formulario: todo como texto, tal como lo escribió el usuario. */
export interface FichaEstudiante {
  estudiante: {
    tipo_documento: string;
    numero_documento: string;
    nombres: string;
    apellidos: string;
    fecha_nacimiento: string;
    curso: string;
    paralelo: string;
    jornada: string;
  };
  representante: Contacto;
  contactos: Contacto[];
  relevantes: DatosRelevantes;
}

export type ErroresFicha = Record<string, string>;

export const CONTACTO_VACIO: Contacto = {
  nombres_completos: "",
  parentesco: "",
  numero_documento: "",
  telefono: "",
  telefono_alterno: "",
  correo: "",
  direccion: "",
  es_representante_legal: false,
};

export const FICHA_VACIA: FichaEstudiante = {
  estudiante: {
    tipo_documento: "cedula",
    numero_documento: "",
    nombres: "",
    apellidos: "",
    fecha_nacimiento: "",
    curso: "",
    paralelo: "",
    jornada: "",
  },
  representante: { ...CONTACTO_VACIO, es_representante_legal: true },
  contactos: [],
  relevantes: {
    tiene_discapacidad: false,
    tipo_discapacidad: "",
    porcentaje_discapacidad: "",
    enfermedades: "",
    medicacion: "",
    vive_con: "",
    vive_con_detalle: "",
    observaciones: "",
  },
};

// ---------------------------------------------------------------------
// Utilidades de presentación
// ---------------------------------------------------------------------
export function etiquetaCurso(e: Pick<Estudiante, "curso" | "paralelo">) {
  return `${CURSOS[e.curso] ?? e.curso} "${e.paralelo}"`;
}

/** Edad en años cumplidos a partir de una fecha AAAA-MM-DD. */
export function calcularEdad(fecha: string | null): number | null {
  if (!fecha) return null;
  const [a, m, d] = fecha.split("-").map(Number);
  const hoy = new Date();
  let edad = hoy.getFullYear() - a;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) edad--;
  return edad;
}

/** Minúsculas y sin tildes, igual que la columna "busqueda" de la base. */
export function normalizarBusqueda(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

// ---------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------
const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
const REGEX_DOCUMENTO = /^[A-Z0-9-]{4,20}$/;
const REGEX_TELEFONO = /^\+?[0-9]{7,15}$/;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const texto = (v: unknown, max = 2000) =>
  typeof v === "string" ? v.trim().replace(/[ \t]+/g, " ").slice(0, max) : "";
const soloDigitosTelefono = (v: unknown) => texto(v, 30).replace(/[\s()-]/g, "");
const documento = (v: unknown) => texto(v, 30).toUpperCase().replace(/\s/g, "");

function validarContacto(entrada: Partial<Contacto> | undefined, prefijo: string, errores: ErroresFicha, esRepresentante: boolean): Contacto {
  const c: Contacto = {
    nombres_completos: texto(entrada?.nombres_completos, 150),
    parentesco: texto(entrada?.parentesco, 30),
    numero_documento: documento(entrada?.numero_documento),
    telefono: soloDigitosTelefono(entrada?.telefono),
    telefono_alterno: soloDigitosTelefono(entrada?.telefono_alterno),
    correo: texto(entrada?.correo, 254).toLowerCase(),
    direccion: texto(entrada?.direccion, 300),
    es_representante_legal: esRepresentante,
  };

  if (c.nombres_completos.length < 3) errores[`${prefijo}.nombres_completos`] = "Ingrese los nombres completos.";
  else if (!REGEX_NOMBRE.test(c.nombres_completos)) errores[`${prefijo}.nombres_completos`] = "Solo letras y espacios.";
  if (!(c.parentesco in PARENTESCOS)) errores[`${prefijo}.parentesco`] = "Seleccione el parentesco.";
  if (c.numero_documento && !REGEX_DOCUMENTO.test(c.numero_documento)) errores[`${prefijo}.numero_documento`] = "Documento no válido (4 a 20 letras o números).";
  if (!REGEX_TELEFONO.test(c.telefono)) errores[`${prefijo}.telefono`] = "Teléfono no válido (7 a 15 dígitos).";
  if (c.telefono_alterno && !REGEX_TELEFONO.test(c.telefono_alterno)) errores[`${prefijo}.telefono_alterno`] = "Teléfono no válido (7 a 15 dígitos).";
  if (c.correo && !REGEX_CORREO.test(c.correo)) errores[`${prefijo}.correo`] = "Correo no válido.";
  return c;
}

/** Valida y normaliza la ficha completa. Los errores usan rutas como "estudiante.nombres" o "contactos.0.telefono". */
export function validarFicha(entrada: Partial<FichaEstudiante> | null | undefined): { ficha: FichaEstudiante; errores: ErroresFicha } {
  const errores: ErroresFicha = {};
  const e = entrada?.estudiante;
  const r = entrada?.relevantes;

  const estudiante = {
    tipo_documento: texto(e?.tipo_documento, 20),
    numero_documento: documento(e?.numero_documento),
    nombres: texto(e?.nombres, 100),
    apellidos: texto(e?.apellidos, 100),
    fecha_nacimiento: texto(e?.fecha_nacimiento, 10),
    curso: texto(e?.curso, 20),
    paralelo: texto(e?.paralelo, 1).toUpperCase(),
    jornada: texto(e?.jornada, 20),
  };

  if (!(estudiante.tipo_documento in TIPOS_DOCUMENTO)) errores["estudiante.tipo_documento"] = "Seleccione el tipo de documento.";
  if (estudiante.tipo_documento === "cedula") {
    if (!/^\d{10}$/.test(estudiante.numero_documento)) errores["estudiante.numero_documento"] = "La cédula debe tener 10 dígitos.";
    else if (!validarCedula(estudiante.numero_documento)) errores["estudiante.numero_documento"] = "La cédula no es válida.";
  } else if (!REGEX_DOCUMENTO.test(estudiante.numero_documento)) {
    errores["estudiante.numero_documento"] = "Documento no válido (4 a 20 letras o números).";
  }
  if (estudiante.nombres.length < 2 || !REGEX_NOMBRE.test(estudiante.nombres)) errores["estudiante.nombres"] = "Ingrese los nombres (solo letras).";
  if (estudiante.apellidos.length < 2 || !REGEX_NOMBRE.test(estudiante.apellidos)) errores["estudiante.apellidos"] = "Ingrese los apellidos (solo letras).";
  if (estudiante.fecha_nacimiento) {
    const fecha = new Date(`${estudiante.fecha_nacimiento}T00:00:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(estudiante.fecha_nacimiento) || Number.isNaN(fecha.getTime())) {
      errores["estudiante.fecha_nacimiento"] = "Fecha no válida.";
    } else if (estudiante.fecha_nacimiento < "1990-01-01" || fecha > new Date()) {
      errores["estudiante.fecha_nacimiento"] = "La fecha debe estar entre 1990 y hoy.";
    }
  }
  if (!(estudiante.curso in CURSOS)) errores["estudiante.curso"] = "Seleccione el curso.";
  if (!PARALELOS.includes(estudiante.paralelo)) errores["estudiante.paralelo"] = "Seleccione el paralelo.";
  if (!(estudiante.jornada in JORNADAS)) errores["estudiante.jornada"] = "Seleccione la jornada.";

  const representante = validarContacto(entrada?.representante, "representante", errores, true);
  const listaContactos = Array.isArray(entrada?.contactos) ? entrada.contactos.slice(0, MAX_CONTACTOS_ADICIONALES) : [];
  const contactos = listaContactos.map((c, i) => validarContacto(c, `contactos.${i}`, errores, false));

  const relevantes: DatosRelevantes = {
    tiene_discapacidad: r?.tiene_discapacidad === true,
    tipo_discapacidad: texto(r?.tipo_discapacidad, 20),
    porcentaje_discapacidad: texto(r?.porcentaje_discapacidad, 3),
    enfermedades: texto(r?.enfermedades, 1000),
    medicacion: texto(r?.medicacion, 1000),
    vive_con: texto(r?.vive_con, 30),
    vive_con_detalle: texto(r?.vive_con_detalle, 300),
    observaciones: texto(r?.observaciones, 2000),
  };

  if (relevantes.tiene_discapacidad) {
    if (!(relevantes.tipo_discapacidad in TIPOS_DISCAPACIDAD)) errores["relevantes.tipo_discapacidad"] = "Seleccione el tipo de discapacidad.";
    if (relevantes.porcentaje_discapacidad) {
      const p = Number(relevantes.porcentaje_discapacidad);
      if (!Number.isInteger(p) || p < 1 || p > 100) errores["relevantes.porcentaje_discapacidad"] = "Entre 1 y 100.";
    }
  } else {
    relevantes.tipo_discapacidad = "";
    relevantes.porcentaje_discapacidad = "";
  }
  if (relevantes.vive_con && !(relevantes.vive_con in VIVE_CON)) errores["relevantes.vive_con"] = "Seleccione una opción.";
  if (relevantes.vive_con === "otro" && !relevantes.vive_con_detalle) errores["relevantes.vive_con_detalle"] = "Indique con quién vive.";

  return { ficha: { estudiante, representante, contactos, relevantes }, errores };
}
