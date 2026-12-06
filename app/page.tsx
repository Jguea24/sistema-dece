import { redirect } from "next/navigation";

// La raíz lleva al panel; el proxy envía a /login si no hay sesión.
export default function Inicio() {
  redirect("/panel");
}
