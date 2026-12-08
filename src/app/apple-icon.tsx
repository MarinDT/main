import { ImageResponse } from "next/og";
import { IconoMain } from "@/lib/icono";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<IconoMain lado={180} />, size);
}
