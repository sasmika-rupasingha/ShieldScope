import { useRef, useState, type FormEvent } from "react";
import { Icon } from "./Icon";

export type FormErrors = Record<string, string>;

/**
 * Client-side validation flow: run `validate`, focus the first invalid field on error,
 * otherwise show "Saving…" briefly and call `onValid`.
 * (Validation is repeated on the server once the API is connected.)
 */
export function useFormSubmit(validate: () => FormErrors, onValid: () => void) {
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      onValid();
    }, 450);
  };
  return { errors, saving, submit, formRef };
}

/** Summary shown above a form that failed validation. */
export function ErrorSummary({ errors }: { errors: FormErrors }) {
  const n = Object.keys(errors).length;
  if (!n) return null;
  return (
    <div className="callout callout--error" role="alert">
      <Icon name="info" size={18} />
      <p>{n === 1 ? "One thing needs fixing before saving." : `${n} things need fixing before saving.`}</p>
    </div>
  );
}

/** Cancel + submit buttons for a form that lives in a Panel footer. */
export function FormFooter({ formId, saving, label, onCancel }: { formId: string; saving: boolean; label: string; onCancel: () => void }) {
  return (
    <>
      <button type="button" className="btn btn--text" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" form={formId} className="btn btn--primary" disabled={saving}>
        {saving ? <span className="spinner" aria-hidden="true" /> : <Icon name="check" size={18} />}
        {saving ? "Saving…" : label}
      </button>
    </>
  );
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
