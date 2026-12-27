/**
 * Optional sub-path when hosted under GitHub Pages, e.g. /simtok.
 * Set NEXT_PUBLIC_BASE_PATH at build time.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || "";

export function assetPath(path: string): string {
  if (!basePath) return path;
  return `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
}

export function basePathValue(): string {
  return basePath;
}
