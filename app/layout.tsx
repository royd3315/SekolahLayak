import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "SekolahLayak",
  description: "Pantau revitalisasi dan laporkan kerusakan fasilitas sekolah.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}