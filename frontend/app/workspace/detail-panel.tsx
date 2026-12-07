'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, Dialog } from './ui';

export function DetailPanel({ label, href, children, close, previous, next, busy, task = false }: {
  label: string; href: string; children: ReactNode; close: () => void;
  previous?: () => void; next?: () => void; busy?: boolean; task?: boolean;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    const desktop = window.matchMedia('(min-width: 1360px)');
    const synchronize = () => {
      dialog.close();
      if (desktop.matches) dialog.show();
      else dialog.showModal();
      closeButton.current?.focus({ preventScroll: true });
    };
    synchronize();
    desktop.addEventListener('change', synchronize);
    return () => { desktop.removeEventListener('change', synchronize); dialog.close(); };
  }, []);
  useEffect(() => { panel.current?.scrollTo(0, 0); }, [href]);
  return <Dialog ref={panel} className="detail-panel" aria-label={label} onCancel={event => {
    event.preventDefault();
    close();
  }} onKeyDown={event => {
    if (event.key === 'Escape' && !event.currentTarget.matches(':modal') && !event.defaultPrevented) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }}>
    <div className="detail-panel-header">
      <strong>{label}</strong>
      <div className="detail-panel-tools">
      {!task && <div className="detail-panel-history">
        <Button variant="ghost" aria-label="Hồ sơ trước" disabled={!previous || busy} onClick={previous}>↑</Button>
        <Button variant="ghost" aria-label="Hồ sơ sau" disabled={!next || busy} onClick={next}>↓</Button>
      </div>}
        <Link className="detail-panel-open" href={href} aria-label={task ? 'Mở trang chi tiết' : 'Mở hồ sơ đầy đủ'}
          title={task ? 'Mở trang chi tiết' : 'Mở hồ sơ đầy đủ'}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 5h6v6M19 5l-8 8M17 13v6H5V7h6" />
          </svg>
        </Link>
        <Button ref={closeButton} variant="ghost" aria-label={task ? 'Đóng công việc' : 'Đóng hồ sơ'} onClick={close}>
          <span aria-hidden="true">×</span>
        </Button>
      </div>
    </div>
    {children}
  </Dialog>;
}

export function DetailTabs({ sections }: {
  sections: { key: string; label: string; content: ReactNode }[];
}) {
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(sections[0].key);
  const active = sections.find(section => section.key === selected) ?? sections[0];
  return <>
    <div ref={tabs} className="detail-tabs" role="tablist" aria-label="Mục hồ sơ" onKeyDown={event => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const current = sections.indexOf(active);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? sections.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + sections.length) % sections.length;
      setSelected(sections[next].key);
      tabs.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
    }}>
      {sections.map(section => <Button key={section.key} variant="ghost" role="tab"
        id={id + '-tab-' + section.key} aria-selected={active === section}
        aria-controls={id + '-panel-' + section.key} tabIndex={active === section ? 0 : -1}
        onClick={() => setSelected(section.key)}>{section.label}</Button>)}
    </div>
    {sections.map(section => <div key={section.key} role="tabpanel" id={id + '-panel-' + section.key}
      aria-labelledby={id + '-tab-' + section.key} hidden={active !== section} tabIndex={0}>
      {section.content}
    </div>)}
  </>;
}
