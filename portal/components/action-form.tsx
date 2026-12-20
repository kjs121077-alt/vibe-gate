"use client";

import { startTransition, useActionState } from "react";

export type ActionState = { error: string } | null;

/** Runs a server action, shows its error, and keeps what the user typed when it is refused. */
export function ActionForm({
  action,
  children,
  submit,
  pendingLabel,
  className = "space-y-5",
  stacked = false,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submit: string | { label: string; name: string; value: string; quiet?: boolean; disabled?: boolean }[];
  pendingLabel: string;
  className?: string;
  /** One button per row, as wide as the form. */
  stacked?: boolean;
}) {
  const [state, run, pending] = useActionState(action, null);
  const buttons = typeof submit === "string" ? [{ label: submit, name: "", value: "", quiet: false, disabled: false }] : submit;
  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      {children}
      {state && (
        <p role="alert" className="rounded-md bg-stop-bg px-3 py-2 text-sm text-stop">
          {state.error}
        </p>
      )}
      <div className={stacked ? "grid gap-2" : "flex flex-wrap gap-2"}>
        {buttons.map((b) => (
          <button key={b.value || b.name} name={b.name || undefined} value={b.value || undefined} disabled={pending || b.disabled} className={b.quiet ? "btn-quiet" : "btn-primary"}>
            {pending ? pendingLabel : b.label}
          </button>
        ))}
      </div>
    </form>
  );
}
