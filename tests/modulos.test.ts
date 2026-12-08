import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { validarAtencion } from "@/lib/atenciones";
import { validarAccion, validarCambioEstado, validarCaso } from "@/lib/casos";
import { diasCalendario, mesVecino, sumarDias, validarCita, validarEstadoCita } from "@/lib/citas";
import { diasDesde, validarDerivacion, validarRespuesta } from "@/lib/derivaciones";
import { leerPeriodo, porcentaje, rangoPeriodo } from "@/lib/reportes";

// "Hoy" fijo: 15 de junio de 2026, 10:00 en Ecuador
beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T15:00:00Z"));
});
afterAll(() => vi.useRealTimers());

const ID = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
const ID2 = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

describe("atenciones", () => {
  it("acepta una atención individual válida", () => {
    const { errores } = validarAtencion({ fecha: "2026-06-10", tipo: "individual", motivo: "academico", observaciones: "Seguimiento", estudiantes: [ID] });
    expect(errores).toEqual({});
  });

  it("rechaza fechas futuras y estudiantes faltantes", () => {
    const { errores } = validarAtencion({ fecha: "2026-06-16", tipo: "grupal", motivo: "academico", observaciones: "x", estudiantes: [ID] });
    expect(errores.fecha).toBeDefined();
    expect(errores.estudiantes).toBeDefined();
  });

  it("descarta ids que no son UUID y duplicados", () => {
    const { datos } = validarAtencion({ estudiantes: [ID, ID, "1 or 1=1"] });
    expect(datos.estudiantes).toEqual([ID]);
  });
});

describe("casos", () => {
  it("valida la apertura del caso", () => {
    const ok = validarCaso({ estudiante_id: ID, categoria: "violencia", prioridad: "alta", descripcion: "Situación", profesional_id: ID2, fecha_apertura: "2026-06-15" });
    expect(ok.errores).toEqual({});
    const mal = validarCaso({ categoria: "inventada", fecha_apertura: "2019-12-31" });
    expect(Object.keys(mal.errores).sort()).toEqual(["categoria", "descripcion", "estudiante_id", "fecha_apertura", "prioridad", "profesional_id"]);
  });

  it("no permite registrar manualmente acciones automáticas", () => {
    expect(validarAccion({ fecha: "2026-06-15", tipo: "apertura", descripcion: "x" }).errores.tipo).toBeDefined();
    expect(validarAccion({ fecha: "2026-06-15", tipo: "llamada", descripcion: "x" }).errores).toEqual({});
  });

  it("cerrar un caso exige motivo", () => {
    expect(validarCambioEstado("cerrado", "")).toEqual({ error: "Indique el motivo de cierre." });
    expect(validarCambioEstado("cerrado", "Resuelto")).toEqual({ estado: "cerrado", motivo: "Resuelto" });
    expect(validarCambioEstado("en_seguimiento", "ignorado")).toEqual({ estado: "en_seguimiento", motivo: null });
  });
});

describe("agenda de citas", () => {
  const base = { fecha: "2026-06-20", hora_inicio: "08:00", hora_fin: "08:45", tipo: "estudiante", estudiante_id: ID, profesional_id: ID2, asunto: "Seguimiento" };

  it("acepta una cita válida", () => {
    expect(validarCita(base).errores).toEqual({});
  });

  it("controla horario, orden de horas y plazo de un año", () => {
    expect(validarCita({ ...base, hora_inicio: "05:30" }).errores.hora_inicio).toBeDefined();
    expect(validarCita({ ...base, hora_fin: "07:59" }).errores.hora_fin).toBeDefined();
    expect(validarCita({ ...base, fecha: "2027-07-01" }).errores.fecha).toBeDefined();
  });

  it("una reunión con representantes exige participantes", () => {
    expect(validarCita({ ...base, tipo: "representante" }).errores.participantes).toBeDefined();
  });

  it("no se marca como atendida una cita futura; cancelar exige motivo", () => {
    expect("error" in validarEstadoCita("atendida", "", "2026-06-16")).toBe(true);
    expect("error" in validarEstadoCita("atendida", "", "2026-06-15")).toBe(false);
    expect("error" in validarEstadoCita("cancelada", "", "2026-06-20")).toBe(true);
  });

  it("calcula fechas y el calendario mensual", () => {
    expect(sumarDias("2026-02-28", 1)).toBe("2026-03-01");
    expect(mesVecino("2026-01", -1)).toBe("2025-12");
    const dias = diasCalendario("2026-06");
    expect(dias.length % 7).toBe(0);
    expect(dias[0]).toBe("2026-06-01"); // junio de 2026 empieza en lunes
  });
});

describe("derivaciones", () => {
  const base = { estudiante_id: ID, institucion: "msp", fecha_derivacion: "2026-06-01", medio: "oficio", motivo: "Valoración" };

  it("acepta una derivación válida y exige detalle para «otro»", () => {
    expect(validarDerivacion(base).errores).toEqual({});
    expect(validarDerivacion({ ...base, institucion: "otro" }).errores.institucion_detalle).toBeDefined();
  });

  it("la respuesta no puede ser anterior a la derivación", () => {
    const r = validarRespuesta({ estado: "respondida", fecha_respuesta: "2026-05-30", respuesta: "Ok" }, "2026-06-01");
    expect(r.errores.fecha_respuesta).toBeDefined();
    const p = validarRespuesta({ estado: "pendiente", fecha_respuesta: "2026-06-02", respuesta: "x" }, "2026-06-01");
    expect(p.datos).toEqual({ estado: "pendiente", fecha_respuesta: "", respuesta: "" });
  });

  it("cuenta los días de espera", () => {
    expect(diasDesde("2026-06-01")).toBe(14);
  });
});

describe("reportes", () => {
  it("calcula los rangos de cada periodo", () => {
    expect(rangoPeriodo("mes", "2026-03-10")).toEqual({ desde: "2026-03-01", hasta: "2026-03-10" });
    expect(rangoPeriodo("mes_anterior", "2026-03-10")).toEqual({ desde: "2026-02-01", hasta: "2026-02-28" });
    expect(rangoPeriodo("ultimos_12", "2026-01-15")).toEqual({ desde: "2025-02-01", hasta: "2026-01-15" });
  });

  it("ignora rangos inválidos o mayores a 3 años en la URL", () => {
    expect(leerPeriodo({ desde: "2026-01-01", hasta: "2026-03-31" }).periodo).toBe("");
    expect(leerPeriodo({ desde: "2020-01-01", hasta: "2026-01-01" }).periodo).toBe("anio");
    expect(leerPeriodo({ periodo: "inventado" })).toEqual({ desde: "2026-01-01", hasta: "2026-06-15", periodo: "anio" });
  });

  it("formatea porcentajes sin dividir entre cero", () => {
    expect(porcentaje(1, 3)).toBe("33 %");
    expect(porcentaje(5, 0)).toBe("—");
  });
});
