export function formatTime(ts: number) {
  try {
    return new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit" }).format(ts);
  } catch {
    return "";
  }
}
