import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import type { BrandSettings } from "@/types";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildIntroSvg(title: string, subtitle: string, primary: string, accent: string): string {
  return `<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1920" fill="${primary}"/>
    <rect x="80" y="900" width="920" height="2" fill="${accent}" opacity="0.4"/>
    <text x="540" y="870" font-family="serif" font-size="72"
          fill="${accent}" text-anchor="middle" font-weight="400" font-style="italic">${escapeXml(title)}</text>
    <text x="540" y="940" font-family="sans-serif" font-size="28"
          fill="${accent}" text-anchor="middle" opacity="0.7" letter-spacing="6">${escapeXml(subtitle.toUpperCase())}</text>
  </svg>`;
}

function buildOutroSvg(studioName: string, handle: string, primary: string, accent: string): string {
  return `<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1920" fill="${primary}"/>
    <circle cx="540" cy="840" r="60" fill="${accent}" opacity="0.15"/>
    <text x="540" y="900" font-family="serif" font-size="52"
          fill="${accent}" text-anchor="middle" font-weight="400">${escapeXml(studioName)}</text>
    <text x="540" y="950" font-family="sans-serif" font-size="24"
          fill="${accent}" text-anchor="middle" opacity="0.6" letter-spacing="3">${escapeXml(handle)}</text>
  </svg>`;
}

export async function generateBrandCard(opts: {
  type: "intro" | "outro";
  title?: string;
  subtitle?: string;
  studioName?: string;
  handle?: string;
  logoPath?: string;
  brand?: BrandSettings | null;
  output: string;
}): Promise<string> {
  const primary = opts.brand?.primary_color || "#1A1210";
  const accent = opts.brand?.accent_color || "#C8A882";
  const studioName = opts.studioName || opts.brand?.studio_name || "Studio";
  const handle = opts.handle || opts.brand?.studio_handle || "";

  const svg =
    opts.type === "intro"
      ? buildIntroSvg(opts.title ?? "Before → After", opts.subtitle ?? studioName, primary, accent)
      : buildOutroSvg(studioName, handle, primary, accent);

  await sharp(Buffer.from(svg)).png().toFile(opts.output);

  if (opts.logoPath) {
    try {
      const logoBuffer = await fs.readFile(opts.logoPath);
      const resizedLogo = await sharp(logoBuffer)
        .resize(180, 180, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();

      const tmp = opts.output + ".tmp.png";
      await sharp(opts.output)
        .composite([{ input: resizedLogo, gravity: "north", top: 200, left: 450 }])
        .toFile(tmp);
      await fs.rename(tmp, opts.output);
    } catch {
      // Logo composite failed — card without logo is fine
    }
  }

  return opts.output;
}
