import { describe, expect, it } from "vitest";
import { resolveOAuthDisplayName, resolvePostCallbackRedirect } from "@/features/auth/callback-helpers";

describe("OAuth callback helpers", () => {
  it("adopts sanitized Google full_name when profile only has email-prefix fallback", () => {
    expect(
      resolveOAuthDisplayName("minh.anh@gmail.com", "minh.anh", {
        full_name: "Nguyễn Minh Anh",
      }),
    ).toBe("Nguyễn Minh Anh");

    expect(
      resolveOAuthDisplayName("student@gmail.com", "Sinh viên", {
        name: "Trần Gia Bảo\u0000",
      }),
    ).toBe("Trần Gia Bảo");
  });

  it("preserves an existing custom display name", () => {
    expect(
      resolveOAuthDisplayName("minh.anh@gmail.com", "Anh HUTECH", {
        full_name: "Nguyễn Minh Anh",
      }),
    ).toBeNull();
  });

  it("routes recovery links directly to /reset-password regardless of onboarding state", () => {
    expect(
      resolvePostCallbackRedirect({
        type: "recovery",
        nextPath: "/reset-password",
        onboardingCompleted: false,
      }),
    ).toBe("/reset-password");
  });

  it("routes new Google users to /onboarding and returning users to /dashboard or nextPath", () => {
    expect(
      resolvePostCallbackRedirect({
        type: null,
        nextPath: "/dashboard",
        onboardingCompleted: false,
      }),
    ).toBe("/onboarding");

    expect(
      resolvePostCallbackRedirect({
        type: null,
        nextPath: "/onboarding",
        onboardingCompleted: true,
      }),
    ).toBe("/dashboard");

    expect(
      resolvePostCallbackRedirect({
        type: null,
        nextPath: "/projects",
        onboardingCompleted: true,
      }),
    ).toBe("/projects");
  });
});

