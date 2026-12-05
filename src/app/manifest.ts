import type { MetadataRoute } from "next";

/** Installable app (PWA): one codebase for the web and for Android and iPhone home screens. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Ponte Pilas · Santa Cruz",
    short_name: "Ponte Pilas",
    description: "Acopio y recojo ciudadano de residuos especiales en Santa Cruz de la Sierra.",
    lang: "es",
    start_url: "/es",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5fdcd",
    theme_color: "#fafbf7",
    categories: ["utilities", "lifestyle"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
