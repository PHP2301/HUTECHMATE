"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Label, type LabelProps } from "./label";

interface FieldContextValue {
  id: string;
  hintId: string;
  errorId: string;
}

const FieldContext = React.createContext<FieldContextValue | null>(null);

export function useFieldIds() {
  return React.useContext(FieldContext);
}

export interface FieldProps {
  id?: string;
  className?: string;
  children: React.ReactNode;
}

export function Field({ id, className, children }: FieldProps) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;

  const value = React.useMemo<FieldContextValue>(
    () => ({
      id: fieldId,
      hintId: `${fieldId}-hint`,
      errorId: `${fieldId}-error`,
    }),
    [fieldId],
  );

  return (
    <FieldContext.Provider value={value}>
      <div className={cn("flex flex-col gap-1.5", className)}>{children}</div>
    </FieldContext.Provider>
  );
}

export type FieldLabelProps = LabelProps;

export function FieldLabel({ htmlFor, className, ...props }: FieldLabelProps) {
  const ctx = React.useContext(FieldContext);
  return (
    <Label
      htmlFor={htmlFor ?? ctx?.id}
      className={className}
      {...props}
    />
  );
}

export interface FieldHintProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
}

export function FieldHint({ id, className, children, ...props }: FieldHintProps) {
  const ctx = React.useContext(FieldContext);
  return (
    <p
      id={id ?? ctx?.hintId}
      className={cn("text-xs leading-relaxed text-text-secondary", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export interface FieldErrorProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children?: React.ReactNode;
}

export function FieldError({ id, className, children, ...props }: FieldErrorProps) {
  const ctx = React.useContext(FieldContext);
  if (!children) {
    return null;
  }
  return (
    <p
      id={id ?? ctx?.errorId}
      role="alert"
      className={cn("text-xs font-medium leading-relaxed text-[#DC2626]", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export interface ErrorSummaryItem {
  field?: string;
  message: string;
}

export interface ErrorSummaryProps {
  title?: string;
  errors: Array<string | ErrorSummaryItem>;
  focusTrigger?: number;
  className?: string;
}

export function ErrorSummary({
  title = "Vui lòng kiểm tra lại thông tin đã nhập",
  errors,
  focusTrigger = 0,
  className,
}: ErrorSummaryProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (errors.length > 0 && focusTrigger > 0) {
      containerRef.current?.focus();
    }
  }, [errors.length, focusTrigger]);

  if (errors.length === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      role="alert"
      tabIndex={-1}
      className={cn(
        "rounded-lg border border-[#FCA5A5] bg-[#FFEDEA] p-4 text-sm text-[#991B1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div className="space-y-1.5">
          <p className="font-semibold text-[#991B1B]">{title}</p>
          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#B91C1C]">
            {errors.map((err, index) => {
              const item = typeof err === "string" ? { message: err } : err;
              return (
                <li key={`${item.field ?? "err"}-${index}`}>
                  {item.field ? (
                    <a
                      href={`#${item.field}`}
                      className="underline underline-offset-2 hover:text-[#7F1D1D]"
                    >
                      {item.message}
                    </a>
                  ) : (
                    item.message
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
