export function normalizeHex(color: string | undefined, fallback = "#2563eb"): string {
  if (!color?.startsWith("#") || color.length !== 7) return fallback;
  return color;
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = normalizeHex(hex).slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function mixHex(hex: string, target: [number, number, number], weight: number): string {
  const h = normalizeHex(hex).slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const w = Math.min(1, Math.max(0, weight));
  const mix = (c: number, t: number) => Math.round(c * (1 - w) + t * w);
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(mix(r, target[0]))}${toHex(mix(g, target[1]))}${toHex(mix(b, target[2]))}`;
}

export function darkenHex(hex: string, amount: number): string {
  return mixHex(hex, [0, 0, 0], amount);
}

export function lightenHex(hex: string, amount: number): string {
  return mixHex(hex, [255, 255, 255], amount);
}
