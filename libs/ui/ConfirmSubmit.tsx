import { useId, useRef, type ReactNode } from "react";

export function ConfirmSubmit({
  label,
  children,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  const title = useId();
  const description = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog ref={dialog} className="confirmation" aria-labelledby={title} aria-describedby={description}>
        <h3 id={title}>{label}?</h3>
        <p id={description}>{children}</p>
        <div>
          <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            type="button"
            disabled={disabled}
            onClick={(event) => {
              dialog.current?.close();
              event.currentTarget.form?.requestSubmit();
            }}
          >
            {label}
          </button>
        </div>
      </dialog>
    </>
  );
}
