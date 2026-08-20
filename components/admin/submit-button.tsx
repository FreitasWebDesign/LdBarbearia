"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

type SubmitButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pendingLabel: ReactNode;
};

/**
 * Keeps a Server Action form from being sent twice while its request is in
 * flight. It intentionally owns no business logic: callers continue to pass
 * the same form action and field values as before.
 */
export function SubmitButton({
  children,
  disabled,
  pendingLabel,
  type = "submit",
  ...buttonProps
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      {...buttonProps}
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      type={type}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
