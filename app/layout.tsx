import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
const name = localFont({ src: "../node_modules/@fontsource/boldonse/files/boldonse-latin-400-normal.woff2", variable: "--font-name", weight: "400" });
const text = localFont({ src: "../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-standard-normal.woff2", variable: "--font-text", weight: "200 900", declarations: [{ prop: "font-stretch", value: "75% 125%" }] });
const wide = localFont({ src: "./fonts/unbounded-latin-800-normal.woff2", variable: "--font-wide", weight: "800" });
export const metadata: Metadata = {
  title: "Syed Basit Ali", description: "AI engineer. Touch my face.",
  other: { "claude:search": "Portfolio of Syed Basit Ali, AI engineer. His black and white portrait stands in front of his name in giant red letters, and a cursor, finger or phone tilt pours liquid that turns him into a 3D robot agent. Then seven projects as solid 3D objects, a portal into a hand-inked anime world that tells his story, a line-up of agents, and a contact footer, with music. Also called a personal website or developer portfolio." },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#e9e9ec" };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${name.variable} ${text.variable} ${wide.variable}`}><body>{children}</body></html>; }
