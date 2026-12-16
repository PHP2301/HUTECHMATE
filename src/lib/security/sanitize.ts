const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Strips control characters and normalizes whitespace in user-entered text.
 * React escapes text nodes by default; never pass user text to dangerouslySetInnerHTML.
 */
export function sanitizePlainText(input: string, maxLength = 2000): string {
  const cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return cleaned.slice(0, maxLength);
}

export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Validates relative redirect path to prevent open-redirect vulnerabilities.
 */
export function sanitizeRedirectPath(nextPath: string | null | undefined, fallback = "/dashboard"): string {
  if (!nextPath) {
    return fallback;
  }
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\") || trimmed.includes("://") || /[\r\n\t]/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function sanitizeHttpUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
