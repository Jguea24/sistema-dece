// Configuración de pruebas unitarias (Vitest).
// Solo se prueban módulos puros de lib/: validaciones y utilidades sin red ni base de datos.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [{ find: /^@\//, replacement: fileURLToPath(new URL("./", import.meta.url)) }],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Zona horaria fija para que las fechas den igual en cualquier máquina
    env: { TZ: "America/Guayaquil" },
    reporters: process.env.GITHUB_ACTIONS ? ["default", "junit", "github-actions"] : ["default"],
    outputFile: { junit: "reportes-pruebas/junit.xml" },
  },
});
