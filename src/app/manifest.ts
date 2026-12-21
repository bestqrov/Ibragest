import type { MetadataRoute } from "next";

/** Installation comme application (PWA) depuis Chrome / Edge. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "IbraGest",
    short_name: "IbraGest",
    description: "Gestion commerciale",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b2257",
    theme_color: "#0b2257",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
