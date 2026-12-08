'use client';

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type ComponentProps, type InputHTMLAttributes, type ReactNode } from 'react';

export function PageContainer({ className = '', ...props }: ComponentProps<'div'>) {
  return <div {...props} className={`page-container ${className}`} />;
}

export function FormSection({ className = '', ...props }: ComponentProps<'fieldset'>) {
  return <fieldset {...props} className={`form-section ${className}`} />;
}

export function Dialog({ className = '', ...props }: ComponentPropsWithRef<'dialog'>) {
  return <dialog {...props} className={`workspace-dialog ${className}`} />;
}

export function PageHeader({ title, description, actions, badge, titleLevel = 1 }: {
  title: string; description?: string; actions?: ReactNode; badge?: ReactNode; titleLevel?: 1 | 2;
}) {
  const Heading = titleLevel === 1 ? 'h1' : 'h2';
  return <header className="page-header">
    <div><div className="page-heading"><Heading>{title}</Heading>{badge}</div>{description && <p>{description}</p>}</div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }:
  ComponentPropsWithRef<'button'> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) {
  return <button {...props} type={type} className={'ui-button ui-button--' + variant + ' ' + className} />;
}

export function FormField({ label, error, id, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: string; error?: string;
}) {
  const fieldId = useId();
  const inputId = id ?? fieldId;
  return <div className="field">
    <label htmlFor={inputId}>{label}</label>
    <input {...input} id={inputId} aria-invalid={error ? true : input['aria-invalid']}
      aria-describedby={error ? inputId + '-error' : input['aria-describedby']} />
    {error && <span className="error" id={inputId + '-error'}>{error}</span>}
  </div>;
}

export function FilterBar({ children, actions, compact = false, ...props }: ComponentProps<'form'> & { actions: ReactNode; compact?: boolean }) {
  return <form {...props} method="post" className={compact ? 'filter-bar filter-bar--compact' : 'filter-bar'}>
    <div className="crm-fields">{children}</div>
    <div className="crm-actions">{actions}</div>
  </form>;
}

export function FilterSheet({ title, children }: { title: string; children: ReactNode }) {
  const [narrow, setNarrow] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const sync = () => { if (!media.matches) dialog.current?.close(); setNarrow(media.matches); };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  if (!narrow) return <section aria-label="Bộ lọc">{children}</section>;
  return <div>
    <Button ref={trigger} variant="secondary" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>Bộ lọc</Button>
    <Dialog ref={dialog} className="filter-sheet" aria-labelledby={titleId}
      onSubmit={() => dialog.current?.close()} onClose={() => trigger.current?.focus()}>
      <div className="drawer-heading"><h2 id={titleId}>{title}</h2>
        <Button variant="secondary" onClick={() => dialog.current?.close()}>Đóng</Button>
      </div>
      {children}
    </Dialog>
  </div>;
}

const tones: Record<string, string> = {
  active: 'success', ENROLLED: 'success', TRIAL_ATTENDED: 'success', completed: 'success', confirmed: 'success',
  PAID: 'success', PRESENT: 'success', issued: 'info', CONTACTED: 'info', NEW: 'info', TRIAL_SCHEDULED: 'info',
  scheduled: 'info', recorded: 'warning', OVERDUE: 'danger', NO_SHOW: 'danger', absent: 'danger', ABSENT: 'danger',
  PARTIALLY_PAID: 'warning', LATE: 'warning', EXCUSED: 'info', cancelled: 'danger', locked: 'danger',
};

export function StatusBadge({ value, children }: { value: string; children: ReactNode }) {
  return <span className={'status-badge status-badge--' + (tones[value] ?? 'neutral')}>{children}</span>;
}

export function DataCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <article className={'data-card ' + className}>{children}</article>;
}

export type Column<T> = { label: string; render: (row: T) => ReactNode; numeric?: boolean };

export function DataTable<T extends { id: string }>({ label, rows, columns, currentId, onRowActivate }: {
  label: string; rows: T[]; columns: Column<T>[]; currentId?: string; onRowActivate?: (row: T) => void;
}) {
  const tableId = useId();
  return <table className="data-table" role="table" aria-label={label}>
    <thead role="rowgroup"><tr role="row">{columns.map((column, index) => <th key={column.label}
      id={tableId + '-col-' + index} role="columnheader" scope="col"
      className={column.numeric ? 'numeric' : undefined}>{column.label}</th>)}</tr></thead>
    <tbody role="rowgroup">{rows.map((row, rowIndex) => <tr role="row" key={row.id}
      data-current={row.id === currentId || undefined} className={onRowActivate ? 'entity-row' : undefined}
      onClick={onRowActivate && (event => {
        if (!(event.target instanceof Element) || event.target.closest('a, button, input, select, textarea, label')
          || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || window.getSelection()?.type === 'Range') return;
        onRowActivate(row);
      })}>{columns.map((column, index) => {
      const rowHeader = tableId + '-row-' + rowIndex;
      const columnHeader = tableId + '-col-' + index;
      const content = <>{index > 0 && <span className="cell-label" aria-hidden="true">{column.label}</span>}
        <span className="cell-value">{column.render(row)}</span></>;
      return index === 0 ? <th key={column.label} id={rowHeader} headers={columnHeader} scope="row" role="rowheader">{content}</th>
        : <td key={column.label} headers={columnHeader + ' ' + rowHeader} role="cell"
          className={column.numeric ? 'numeric' : undefined}>{content}</td>;
    })}</tr>)}</tbody>
  </table>;
}

export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="empty-state"><p>{title}</p>{action}</div>;
}

export function LoadingState({ compact = false, announce = true }: { compact?: boolean; announce?: boolean }) {
  return <div className={compact ? 'loading-state compact' : 'loading-state'} role={announce ? 'status' : undefined}
    aria-hidden={announce ? undefined : true}>
    <span>Đang tải…</span>{!compact && <span className="loading-lines" aria-hidden="true"><i /><i /><i /></span>}
  </div>;
}

export function ResultsRegion({ loading, compact, className, children }: {
  loading: boolean; compact?: boolean; className: string; children: ReactNode;
}) {
  return <>
    <span className="workspace-visually-hidden" role="status">{loading ? 'Đang tải…' : ''}</span>
    <div className={className} aria-busy={loading}>
      {loading && <LoadingState compact={compact} announce={false} />}
      {children}
    </div>
  </>;
}

export function ErrorState({ message, retry, action }: { message: string; retry?: () => void; action?: ReactNode }) {
  return <div className="error-state"><p role="alert">{message}</p>
    {retry && <Button variant="secondary" onClick={retry}>Tải lại</Button>}{action}
  </div>;
}

export function Pagination({ page, limit, total, busy, onPage }: {
  page: number; limit: number; total: number; busy?: boolean; onPage: (page: number) => void;
}) {
  return <div className="pagination">
    <span role="status">{total} kết quả · Trang {page}</span>
    <div className="crm-actions"><Button variant="secondary" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>Trang trước</Button>
      <Button variant="secondary" disabled={busy || page * limit >= total} onClick={() => onPage(page + 1)}>Trang sau</Button></div>
  </div>;
}
