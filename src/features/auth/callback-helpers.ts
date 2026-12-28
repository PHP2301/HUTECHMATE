import { sanitizePlainText } from "@/lib/security/sanitize";

export function resolveOAuthDisplayName(
  email: string | null | undefined,
  currentDisplayName: string | null | undefined,
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  const rawCandidate =
    typeof metadata?.full_name === "string"
      ? metadata.full_name
      : typeof metadata?.name === "string"
        ? metadata.name
        : "";
  const candidate = sanitizePlainText(rawCandidate, 80);
  if (candidate.length < 2) {
    return null;
  }

  const normalizedCurrent = (currentDisplayName ?? "").trim().toLowerCase();
  const emailPrefix = (email ?? "").trim().toLowerCase().split("@")[0] ?? "";
  const isDefaultFallback =
    !normalizedCurrent || normalizedCurrent === "sinh viên" || (emailPrefix.length > 0 && normalizedCurrent === emailPrefix);

  return isDefaultFallback && candidate.toLowerCase() !== normalizedCurrent ? candidate : null;
}

export function resolvePostCallbackRedirect(options: {
  type: string | null;
  nextPath: string;
  onboardingCompleted: boolean;
}): string {
  if (options.type === "recovery" || options.nextPath === "/reset-password") {
    return "/reset-password";
  }
  if (!options.onboardingCompleted) {
    return "/onboarding";
  }
  if (options.nextPath === "/onboarding") {
    return "/dashboard";
  }
  return options.nextPath;
}

