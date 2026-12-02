export const MEDIA_HOST_ALLOWLIST: readonly string[] = [
  "images.nigeriapropertycentre.com",
  "assets.nigeriapropertycentre.com",
];

export function isAllowedMediaUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return false;
    }
    return MEDIA_HOST_ALLOWLIST.includes(parsed.hostname);
  } catch {
    return false;
  }
}

export function resolveMediaUrl(candidate: string | null | undefined): string | null {
  if (!candidate) {
    return null;
  }
  return isAllowedMediaUrl(candidate) ? candidate : null;
}
