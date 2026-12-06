import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist-sans",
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
  themeColor: "#0f3d3e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
