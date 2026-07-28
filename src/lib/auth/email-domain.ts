export function extractEmailDomain(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.indexOf("@");
  if (at < 0 || at === trimmed.length - 1) return null;
  return trimmed.slice(at + 1);
}

export function isEmailDomainAllowedClient(email: string, allowed: readonly string[]): boolean {
  const domain = extractEmailDomain(email);
  if (!domain) return false;
  return allowed.map((d) => d.toLowerCase()).includes(domain);
}
