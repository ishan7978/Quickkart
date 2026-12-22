const COORD_PATTERN = /^\s*-?\d{1,3}(\.\d+)?\s*,\s*-?\d{1,3}(\.\d+)?\s*$/;

/** True when the "address" is really just "lat, lng". */
export function looksLikeCoordinates(value: string | undefined | null): boolean {
  return !value || COORD_PATTERN.test(value);
}

/** Human-friendly place name: never raw coordinates, and trimmed to the first few parts. */
export function placeName(
  point: { address?: string; label?: string } | null | undefined,
  fallback = 'Current location'
): string {
  if (!point) return '';
  if (looksLikeCoordinates(point.address)) return fallback;
  const parts = (point.address as string)
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.slice(0, 3).join(', ');
}
