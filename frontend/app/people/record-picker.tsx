'use client';

import { useEffect, useState } from 'react';

export function RecordPicker({ kind, name, label, required, currency }: {
  kind: 'students' | 'guardians' | 'finance/programs' | 'finance/enrollments' | 'finance/guardians' | 'finance/invoices';
  name: string; label: string; required?: boolean; currency?: string;
}) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const finance = kind.startsWith('finance/');
      const params = new URLSearchParams({ limit: '25' });
      if (!finance) params.set('state', 'active');
      if (currency) params.set('currency', currency);
      if (query.trim()) params.set('q', query.trim());
      try {
        const response = await fetch('/api/' + (finance ? 'v2' : 'v1') + '/' + kind + '?' + params, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error();
        const { items } = await response.json();
        if (!controller.signal.aborted) { setOptions(items); setError(false); }
      } catch {
        if (!controller.signal.aborted) { setOptions([]); setError(true); }
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [kind, query, currency]);
  return <div className="crm-fields">
    <label className="field">Tìm: {label}<input type="search" value={query} maxLength={120} onChange={event => {
      setOptions([]); setQuery(event.target.value);
    }} /></label>
    <label className="field">{label}<select name={name} required={required} key={query} defaultValue="">
      <option value="">{required ? 'Chọn hồ sơ' : 'Không chọn'}</option>
      {options.map(item => <option key={item.id} value={item.id}>{item.name} · {item.id.slice(0, 8)}</option>)}
    </select></label>
    {error && <span role="alert">Không tải được danh sách.</span>}
  </div>;
}
