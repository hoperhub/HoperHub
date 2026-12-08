'use client';

import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { ApiError, errorMessages } from './api';
import { Button, FormField, FormSection } from './ui';

const FormErrors = createContext<Record<string, string>>({});

export function Field({ initial, ...props }: Omit<ComponentProps<typeof FormField>, 'defaultValue'> & { initial?: string }) {
  const errors = useContext(FormErrors);
  return <FormField {...props} error={props.error ?? errors[props.name ?? '']} defaultValue={initial} />;
}

export function Select({ label, name, items, initial, empty = 'Tất cả', required }: {
  label: string; name: string; items: { id: string; name: string }[]; initial?: string; empty?: string; required?: boolean;
}) {
  const error = useContext(FormErrors)[name];
  const id = useId();
  return <label className="field">{label}<select name={name} defaultValue={initial ?? ''} required={required}
    aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined}>
    <option value="">{empty}</option>
    {initial && !items.some(item => item.id === initial) && <option value={initial} hidden>Lựa chọn hiện tại</option>}
    {items.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
  </select>{error && <span className="error" id={id}>{error}</span>}</label>;
}

export function Action({ title, children, submit, primary = false, submitLabel = 'Lưu', danger = false, reset = true, open, blocked = false, feedbackVersion }: {
  title?: string; children: ReactNode; submit: (fields: FormData) => Promise<void>;
  primary?: boolean; submitLabel?: string; danger?: boolean; reset?: boolean; open?: boolean; blocked?: boolean; feedbackVersion?: number;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const feedback = useRef<HTMLParagraphElement>(null);
  const fieldsRef = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (!error) return;
    const invalid = fieldsRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid && Object.keys(fieldErrors).length === 1) invalid.focus();
    else feedback.current?.focus();
  }, [error, fieldErrors]);
  useEffect(() => { setError(''); setFieldErrors({}); }, [feedbackVersion]);
  const busy = useRef(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || blocked) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    busy.current = true;
    setPending(true);
    setError('');
    setFieldErrors({});
    try {
      await submit(fields);
      if (reset) form.reset();
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(Object.fromEntries(Object.entries(error.fields).map(([name, message]) => [name, errorMessages[message] ?? message])));
      }
      setError(error instanceof Error ? error.message : 'Không thể lưu thay đổi.');
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  const form = <form method="post" onSubmit={onSubmit} aria-busy={pending}>
      <FormSection ref={fieldsRef} disabled={pending}>
        <FormErrors.Provider value={fieldErrors}>{children}</FormErrors.Provider>
        <Button variant={danger ? 'danger' : 'primary'} type="submit" disabled={blocked}>{pending ? 'Đang lưu…' : submitLabel}</Button>
      </FormSection>
      {error && <p role="alert" className="error" tabIndex={-1} ref={feedback}>{error}</p>}
    </form>;
  return title ? <details open={open} className={primary ? 'primary-action' : undefined}>
    <summary>{title}</summary>{form}
  </details> : form;
}

