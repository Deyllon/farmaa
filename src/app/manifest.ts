import type { MetadataRoute } from "next";

import { brand } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Farmaa",
    short_name: "Farmaa",
    description: brand.tagline,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: brand.colors.white,
    theme_color: brand.colors.blue,
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any"
      },
      {
        src: "/icons/maskable-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable"
      }
    ],
    shortcuts: [
      {
        name: "Buscar produto",
        short_name: "Buscar",
        url: "/buscar",
        icons: [{ src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" }]
      },
      {
        name: "Painel da farmácia",
        short_name: "Farmácia",
        url: "/farmacia",
        icons: [{ src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" }]
      }
    ]
  };
}
