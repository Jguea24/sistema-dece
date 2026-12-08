import { describe, expect, it } from "vitest";
import { esUuid, validarCedula, validarContrasena, validarDatosUsuario } from "@/lib/validacion";
import { iniciales, nombrePropio } from "@/lib/texto";
import { opcionesParaRol } from "@/lib/menu";

// Cédulas ficticias que cumplen el algoritmo (no pertenecen a personas reales conocidas)
const CEDULA_VALIDA = "1712345675";

describe("validarCedula", () => {
  it("acepta cédulas con dígito verificador correcto", () => {
    expect(validarCedula(CEDULA_VALIDA)).toBe(true);
    expect(validarCedula("0900000001")).toBe(true);
    expect(validarCedula("3012345678")).toBe(true); // registrados en el exterior
  });

  it("rechaza verificador, provincia, tercer dígito o longitud incorrectos", () => {
    expect(validarCedula("1712345674")).toBe(false);
    expect(validarCedula("2512345678")).toBe(false);
    expect(validarCedula("1762345675")).toBe(false);
    expect(validarCedula("171234567")).toBe(false);
    expect(validarCedula("17123456ab")).toBe(false);
  });
});

describe("validarContrasena", () => {
  it("exige longitud, mayúscula, minúscula y número", () => {
    expect(validarContrasena("Corta1")).not.toBeNull();
    expect(validarContrasena("sinmayuscula1")).not.toBeNull();
    expect(validarContrasena("SinNumerosAqui")).not.toBeNull();
    expect(validarContrasena("Segura12345")).toBeNull();
  });
});

describe("validarDatosUsuario", () => {
  it("normaliza espacios, correo y cédula", () => {
    const { datos, errores } = validarDatosUsuario(
      { nombres: "  María   José ", apellidos: "Pérez", cedula: "171234567-5", correo: " Ana@Ejemplo.EC ", rol: "profesional" },
      false,
    );
    expect(errores).toEqual({});
    expect(datos.nombres).toBe("María José");
    expect(datos.cedula).toBe(CEDULA_VALIDA);
    expect(datos.correo).toBe("ana@ejemplo.ec");
  });

  it("marca rol inválido, nombres con números y contraseña débil", () => {
    const { errores } = validarDatosUsuario(
      { nombres: "Ana1", apellidos: "P", cedula: "123", correo: "malo", rol: "admin", contrasena: "abc" },
      true,
    );
    expect(Object.keys(errores).sort()).toEqual(["apellidos", "cedula", "contrasena", "correo", "nombres", "rol"]);
  });
});

describe("esUuid", () => {
  it("distingue UUID de otros valores", () => {
    expect(esUuid("3f2504e0-4f89-11d3-9a0c-0305e82c3301")).toBe(true);
    expect(esUuid("1; drop table")).toBe(false);
    expect(esUuid(42)).toBe(false);
  });
});

describe("texto", () => {
  it("convierte nombres en mayúsculas a nombre propio", () => {
    expect(nombrePropio("MARÍA FERNANDA O'NEIL-ÑAUPARI")).toBe("María Fernanda O'Neil-Ñaupari");
    expect(iniciales(" ana ", "pérez")).toBe("AP");
  });
});

describe("menú por rol", () => {
  it("el docente solo ve Inicio y solo la coordinadora ve Usuarios", () => {
    expect(opcionesParaRol("docente").map((o) => o.href)).toEqual(["/panel"]);
    expect(opcionesParaRol("profesional").some((o) => o.href === "/panel/usuarios")).toBe(false);
    expect(opcionesParaRol("coordinadora").some((o) => o.href === "/panel/usuarios")).toBe(true);
  });
});
