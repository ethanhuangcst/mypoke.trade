export function trainerInitial(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) return "?";
  return Array.from(trimmed)[0]!.toUpperCase();
}
