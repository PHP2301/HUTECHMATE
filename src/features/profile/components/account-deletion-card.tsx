"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorSummary, Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { requestAccountDeletionAction } from "@/features/profile/actions";

export function AccountDeletionCard({
  email,
  deletionRequestedAt,
}: {
  email: string;
  deletionRequestedAt: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirmationText, setConfirmationText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  async function handleDeleteRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await requestAccountDeletionAction({ confirmationText });
      if (!result.ok) {
        setErrorMessage(result.error.message);
        setFocusTrigger((n) => n + 1);
        return;
      }

      toast({
        title: "Đã ghi nhận yêu cầu xóa tài khoản",
        description: result.data.message,
        variant: "success",
      });
      router.push("/login");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="border-[#FECACA]">
      <CardHeader>
        <CardTitle className="text-[#DC2626]">Yêu cầu xóa tài khoản</CardTitle>
        <CardDescription>
          Email tài khoản hiện tại: <span className="font-medium text-[#0F172A]">{email}</span>. Khi xác nhận,
          phiên đăng nhập sẽ bị đóng và tài khoản chuyển sang trạng thái chờ xóa.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {deletionRequestedAt ? (
          <p className="text-sm text-[#B45309]">
            Bạn đã gửi yêu cầu xóa tài khoản lúc {deletionRequestedAt}.
          </p>
        ) : null}

        <ErrorSummary
          errors={errorMessage ? [{ field: "confirmationText", message: errorMessage }] : []}
          focusTrigger={focusTrigger}
        />

        <form onSubmit={handleDeleteRequest} className="space-y-4" noValidate>
          <Field id="confirmationText">
            <FieldLabel required>Nhập &quot;XOA TAI KHOAN&quot; để xác nhận</FieldLabel>
            <Input
              id="confirmationText"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder="XOA TAI KHOAN"
              error={Boolean(errorMessage)}
            />
            <FieldError>{errorMessage ?? undefined}</FieldError>
          </Field>
          <Button type="submit" variant="destructive" loading={isSubmitting}>
            Gửi yêu cầu xóa tài khoản
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
