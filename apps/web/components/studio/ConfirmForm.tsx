"use client";

import { startTransition, useId, useRef, useState, type ReactNode } from "react";
import { primaryButton, secondaryButton } from "../ui-classes";

/**
 * A form whose submit asks for confirmation in a native modal <dialog> first. The dialog
 * traps focus, closes on Escape, starts on "Cancel" (the safe choice) and returns focus to
 * the button that opened it. Without JavaScript the form submits directly; the server
 * still enforces every rule.
 */
export function ConfirmForm({
  action,
  confirmTitle,
  confirmBody,
  confirmLabel,
  submitLabel,
  submitClassName = primaryButton,
  submitDisabled = false,
  children,
  className,
  testId,
}: {
  action: (formData: FormData) => void;
  confirmTitle: string;
  /** Builds the dialog text from the form's current values. */
  confirmBody: (formData: FormData) => ReactNode;
  confirmLabel: string;
  submitLabel: string;
  submitClassName?: string;
  submitDisabled?: boolean;
  children?: ReactNode;
  className?: string;
  testId?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [body, setBody] = useState<ReactNode>(null);
  const id = useId();

  function close() {
    dialogRef.current?.close();
    triggerRef.current?.focus();
  }

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(event) => {
        event.preventDefault();
        setBody(confirmBody(new FormData(event.currentTarget)));
        dialogRef.current?.showModal();
      }}
      noValidate
      className={className}
      data-testid={testId}
    >
      {children}
      <button ref={triggerRef} type="submit" disabled={submitDisabled} className={submitClassName}>
        {submitLabel}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        onClose={() => triggerRef.current?.focus()}
        className="m-auto max-w-md rounded-lg border border-subtle bg-surface p-6 text-ink backdrop:bg-black/50"
      >
        <h2 id={`${id}-title`} className="text-xl font-semibold mb-2">
          {confirmTitle}
        </h2>
        <div id={`${id}-body`} className="mb-6">
          {body}
        </div>
        <div className="flex flex-wrap gap-4">
          <button type="button" autoFocus onClick={close} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const form = formRef.current;
              dialogRef.current?.close();
              if (!form) return;
              const formData = new FormData(form);
              startTransition(() => action(formData));
            }}
            className={primaryButton}
          >
            {confirmLabel}
          </button>
        </div>
      </dialog>
    </form>
  );
}
