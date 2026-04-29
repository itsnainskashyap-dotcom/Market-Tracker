export function maskAccountNumber(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length <= 4) return "*".repeat(trimmed.length);
  return `${"*".repeat(trimmed.length - 4)}${trimmed.slice(-4)}`;
}

export function maskUpiId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 1) return `**${trimmed.slice(-2)}`;
  const prefix = trimmed.slice(0, atIndex);
  const suffix = trimmed.slice(atIndex);
  if (prefix.length <= 2) return `${prefix.charAt(0)}*${suffix}`;
  return `${prefix.slice(0, 2)}${"*".repeat(prefix.length - 2)}${suffix}`;
}

export function maskEmail(value: string | null | undefined): string {
  if (!value) return "";
  const [local, domain] = value.split("@");
  if (!domain) {
    if (local.length <= 2) return `${local.charAt(0)}*`;
    return `${local.slice(0, 2)}***`;
  }
  if (local.length <= 2) return `${local.charAt(0)}***@${domain}`;
  return `${local.slice(0, 2)}${"*".repeat(Math.min(local.length - 2, 4))}@${domain}`;
}

export function maskPhone(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.length <= 4) return value;
  return `${"*".repeat(digits.length - 4)}${digits.slice(-4)}`;
}
