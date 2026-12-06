// Utilidades de texto para la interfaz.

/** "MARIA FERNANDA" → "Maria Fernanda" (los nombres se guardan en mayúsculas). */
export function nombrePropio(texto: string) {
  return texto
    .toLocaleLowerCase("es")
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, letra: string) => sep + letra.toLocaleUpperCase("es"));
}

/** Iniciales para el avatar: "Maria", "Gutierres" → "MG". */
export function iniciales(nombres: string, apellidos: string) {
  return `${nombres.trim()[0] ?? ""}${apellidos.trim()[0] ?? ""}`.toLocaleUpperCase("es");
}
