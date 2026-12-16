// Whether the browser runs on a Mac, iPhone or iPad, where shortcuts use the Command key
export function isApplePlatform(userAgent: string): boolean {
  return /Macintosh|iPhone|iPad|iPod/.test(userAgent);
}

export function getSearchShortcutLabel(userAgent: string): string {
  return isApplePlatform(userAgent) ? "⌘K" : "Ctrl K";
}
