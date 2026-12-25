export function relogio(fuso?: string) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: fuso ?? "UTC",
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "UTC",
      dateStyle: "short",
      timeStyle: "short",
    });
  }
}
