import { ImageResponse } from "next/og";
import { IconoMain } from "@/lib/icono";

const lados: Record<string, number> = { "32": 32, "192": 192, "512": 512 };

export function generateImageMetadata() {
  return Object.entries(lados).map(([id, lado]) => ({
    id,
    contentType: "image/png",
    size: { width: lado, height: lado },
  }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const lado = lados[String(await id)] ?? 192;
  return new ImageResponse(<IconoMain lado={lado} />, { width: lado, height: lado });
}
