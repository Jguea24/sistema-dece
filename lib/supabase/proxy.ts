// Lógica del proxy: refresca la sesión de Supabase en cada petición y hace
// una comprobación optimista de acceso. La autorización definitiva se hace
// en el servidor (lib/auth.ts) y en la base de datos (RLS).
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const RUTAS_PRIVADAS = ["/panel"];

export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesParaGuardar) {
          cookiesParaGuardar.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          respuesta = NextResponse.next({ request });
          cookiesParaGuardar.forEach(({ name, value, options }) =>
            respuesta.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Importante: no ejecutar código entre la creación del cliente y getClaims().
  // getClaims() valida el JWT y refresca el token si ha caducado.
  const { data } = await supabase.auth.getClaims();
  const hayUsuario = Boolean(data?.claims?.sub);

  const { pathname } = request.nextUrl;
  const esPrivada = RUTAS_PRIVADAS.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );

  // Sin sesión en una ruta privada → login
  if (!hayUsuario && esPrivada) {
    return redirigirConCookies(request, respuesta, "/login");
  }

  // Con sesión en /login → panel
  if (hayUsuario && pathname === "/login") {
    return redirigirConCookies(request, respuesta, "/panel");
  }

  return respuesta;
}

// Redirige conservando las cookies de sesión ya refrescadas
function redirigirConCookies(
  request: NextRequest,
  respuestaBase: NextResponse,
  destino: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = destino;
  url.search = "";
  const redireccion = NextResponse.redirect(url);
  respuestaBase.cookies.getAll().forEach((cookie) =>
    redireccion.cookies.set(cookie),
  );
  return redireccion;
}
