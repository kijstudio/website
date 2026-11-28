import type { SanityImageSource } from "@sanity/image-url/lib/types/types";
import { urlFor } from "./image";
import { getSiteSettings } from "./sanity";

const MAX_DESCRIPTION_LENGTH = 155;

// Static fallback (1200×630, cropped from /images/contact.jpg)
export const DEFAULT_SHARE_IMAGE = {
  url: "/images/og-default.jpg",
  width: 1200,
  height: 630,
  alt: "KIJ Studio — architectural visualization & interior design",
};

// 1200×630 crop of a Sanity image for Open Graph / Twitter cards
export function shareImageFromSanity(source: SanityImageSource, alt: string) {
  return {
    url: urlFor(source)
      .width(1200)
      .height(630)
      .fit("crop")
      .format("jpg")
      .quality(85)
      .url(),
    width: 1200,
    height: 630,
    alt,
  };
}

// Site-wide share image: Sanity "Site Settings → Default share image",
// falling back to the static file until one is uploaded.
export async function getDefaultShareImage() {
  const settings = await getSiteSettings();
  const image = settings?.shareImage;
  return image?.asset
    ? shareImageFromSanity(
        image as SanityImageSource,
        image.alt || DEFAULT_SHARE_IMAGE.alt,
      )
    : DEFAULT_SHARE_IMAGE;
}

// "COURT BUILDING" -> "Court Building"; mixed-case titles are left as-is.
export function displayTitle(title: string): string {
  if (title !== title.toUpperCase()) return title;
  return title
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());
}

// Collapse whitespace and cut to ~155 chars at a word boundary.
// Returns undefined for blank input (Sanity often stores " " or " \n").
export function cleanDescription(text?: string | null): string | undefined {
  const clean = text
    ?.trim()
    // a line break after an unpunctuated heading becomes a sentence break
    .replace(/([^\s.!?:;—–])[ \t]*\n\s*/g, "$1. ")
    .replace(/\s+/g, " ");
  if (!clean) return undefined;
  if (clean.length <= MAX_DESCRIPTION_LENGTH) return clean;
  const cut = clean.slice(0, MAX_DESCRIPTION_LENGTH - 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,.;:—–-]+$/, "") + "…";
}

export function visualizationDescription(project: {
  title: string;
  description?: string | null;
}): string {
  return (
    cleanDescription(project.description) ??
    `${displayTitle(project.title)} — architectural visualization by KIJ Studio. Photorealistic 3D renderings created by our Kraków-based team of architects.`
  );
}

export function interiorDescription(project: {
  title: string;
  description?: string | null;
  location?: string | null;
  livingArea?: number | null;
}): string {
  const fromCms = cleanDescription(project.description);
  if (fromCms) return fromCms;

  const name = [displayTitle(project.title), project.location]
    .filter(Boolean)
    .join(", ");
  const area = project.livingArea ? `${project.livingArea} m² ` : "";
  return `${name} — ${area}interior design by KIJ Studio, Kraków. See the full project gallery with photorealistic 3D visualizations.`;
}
