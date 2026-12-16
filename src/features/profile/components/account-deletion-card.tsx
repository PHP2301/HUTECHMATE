"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorSummary, Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { requestAccountDeletionAction } from "@/features/profile/actions";

export function AccountDeletionCard({
  deletionRequestedAt,
}: {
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
    <details className="group rounded-2xl border border-border bg-surface" open={deletionRequestedAt ? true : undefined}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-5 text-sm font-semibold text-error hover:bg-surface-subtle [&::-webkit-details-marker]:hidden">
        <Trash2 className="size-4 shrink-0" aria-hidden="true" />
        Yêu cầu xóa tài khoản
        <ChevronDown className="ml-auto size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-border p-5">
        <p className="text-sm text-text-secondary">
          Gửi yêu cầu sẽ đăng xuất bạn và đưa tài khoản vào trạng thái chờ xóa.
        </p>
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
      </div>
    </details>
  );
}
