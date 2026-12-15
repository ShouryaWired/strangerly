export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function formatTime(ts: number) {
  try {
    return new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit" }).format(ts);
  } catch {
    return "";
  }
}

/** Short, stable colour for a stranger's avatar bubble. */
export function colourFor(seed: string) {
  const palette = [
    "#ff8a63",
    "#ffc15e",
    "#9fd8b4",
    "#8ab8ff",
    "#d3a4ff",
    "#ff9ecb",
    "#8ee6d8",
  ];
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) % 9973;
  return palette[h % palette.length];
}

export function randomSeed() {
  return Math.random().toString(36).slice(2, 8);
}
