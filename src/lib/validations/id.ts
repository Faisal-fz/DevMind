// Server actions can be called with anything, so don't trust an id argument's type
export function isValidId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0;
}
