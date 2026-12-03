"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ToastVariant = "default" | "success" | "warning" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastRecord extends ToastInput {
  id: string;
  variant: ToastVariant;
  exiting?: boolean;
}

interface ToastContextValue {
  toast: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const variantStyles: Record<ToastVariant, string> = {
  default: "border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]",
  success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]",
  warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]",
  error: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  switch (variant) {
    case "success":
      return (
        <CheckCircle2
          className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "warning":
      return (
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    case "error":
      return (
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
    default:
      return (
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      );
  }
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastRecord[]>([]);
  const timersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const dismiss = React.useCallback((id: string) => {
    if (timersRef.current.has(`${id}:exit`)) {
      return;
    }
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, exiting: true } : item)),
    );
    const exitTimer = setTimeout(() => {
      timersRef.current.delete(`${id}:exit`);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 160);
    timersRef.current.set(`${id}:exit`, exitTimer);
  }, []);

  const toast = React.useCallback(
    ({ title, description, variant = "default", durationMs = 4000 }: ToastInput) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          dismiss(id);
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismiss],
  );

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const value = React.useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Thông báo hệ thống"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role={item.variant === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3.5 shadow-md",
              item.exiting ? "motion-safe:slide-out" : "motion-safe:slide-in",
              variantStyles[item.variant],
            )}
          >
            <ToastIcon variant={item.variant} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-medium leading-snug">{item.title}</p>
              {item.description && (
                <p className="text-xs leading-relaxed opacity-90">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Đóng thông báo"
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 cursor-pointer before:absolute before:-inset-2 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
