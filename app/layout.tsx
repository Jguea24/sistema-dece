import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Sistema DECE",
    template: "%s · Sistema DECE",
  },
  description: "Departamento de Consejería Estudiantil",
  // Sistema interno con datos de menores: no indexar
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0b2852",
  viewportFit: "cover", // iPhone: usa toda la pantalla respetando la zona segura
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script de abajo puede poner data-tema antes de hidratar
    <html lang="es" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Aplica el modo oscuro guardado antes de pintar (evita el destello blanco) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("dece-tema")==="oscuro")document.documentElement.dataset.tema="oscuro"}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
