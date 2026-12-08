'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import type { Catalog, Locale } from './copy';

type Field = 'program' | 'contact' | 'channel' | 'consent_accepted';
type Errors = Partial<Record<Field, string>>;

export function TrialForm({ locale, catalog, initialProgram }: {
  locale: Locale;
  catalog: Catalog;
  initialProgram: string;
}) {
  const vi = locale === 'vi';
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState('');
  const [reference, setReference] = useState('');
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ body: string; key: string } | undefined>(undefined);
  const alert = useRef<HTMLDivElement>(null);
  const invalidChannel = vi ? 'Nhập email hoặc số điện thoại hợp lệ.' : 'Enter a valid email address or phone number.';

  function showError(fieldErrors: Errors, description: string) {
    setErrors(fieldErrors);
    setMessage(description);
    requestAnimationFrame(() => alert.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    const program = String(form.get('program') ?? '');
    const contact = String(form.get('contact') ?? '').trim();
    const channel = String(form.get('channel') ?? '').trim();
    const consent_accepted = form.get('consent_accepted') === 'on';
    const invalid: Errors = {};
    if (!catalog.programs.some(item => item.id === program)) {
      invalid.program = vi ? 'Chọn một chương trình.' : 'Choose a program.';
    }
    if (!contact || contact.length > 120) {
      invalid.contact = vi ? 'Nhập tên người liên hệ (tối đa 120 ký tự).' : 'Enter a contact name (up to 120 characters).';
    }
    if (channel.length > 254 || !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(channel)
      || /^\+?[0-9]{7,15}$/.test(channel.replace(/[ ().-]/g, '')))) {
      invalid.channel = invalidChannel;
    }
    if (!consent_accepted) {
      invalid.consent_accepted = vi ? 'Cần đồng ý trước khi gửi.' : 'Consent is required before submitting.';
    }
    if (Object.keys(invalid).length) {
      showError(invalid, vi ? 'Kiểm tra các trường được đánh dấu.' : 'Check the indicated fields.');
      return;
    }
    setMessage('');
    setErrors({});
    inFlight.current = true;
    setPending(true);
    const body = JSON.stringify({ program, contact, channel, locale, consent_accepted, consent_version: catalog.consent_version });
    const uncertain = vi ? 'Chưa xác nhận được kết quả. Hãy thử gửi lại với cùng thông tin.' : 'Could not confirm the result. Retry with the same information.';
    try {
      if (attempt.current?.body !== body) attempt.current = { body, key: crypto.randomUUID() };
      const response = await fetch('/api/v1/public/trial-requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attempt.current.key },
        body, signal: AbortSignal.timeout(12000),
      });
      const result = await response.json() as { reference?: string; code?: string };
      if (response.status === 201 && result.reference) {
        attempt.current = undefined;
        setReference(result.reference);
        requestAnimationFrame(() => alert.current?.focus());
      } else if (response.status === 429) {
        const seconds = Number(response.headers.get('Retry-After'));
        const minutes = seconds > 0 ? Math.ceil(seconds / 60) : 10;
        showError({}, vi ? 'Vui lòng thử lại sau ' + minutes + ' phút.' : 'Please try again in ' + minutes + ' minute(s).');
      } else if (result.code === 'INVALID_CONTACT_CHANNEL') {
        showError({ channel: invalidChannel }, invalidChannel);
      } else if (result.code === 'PROGRAM_NOT_AVAILABLE') {
        showError({ program: vi ? 'Chương trình không còn nhận đăng ký.' : 'This program is no longer accepting requests.' },
          vi ? 'Tải lại trang để xem chương trình hiện có.' : 'Reload the page to see available programs.');
      } else if (response.status === 400 || response.status === 409) {
        showError({}, vi ? 'Không thể gửi thông tin này. Hãy kiểm tra biểu mẫu hoặc tải lại trang.' : 'Could not submit these details. Check the form or reload the page.');
      } else {
        showError({}, uncertain);
      }
    } catch {
      showError({}, uncertain);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  if (reference) return <div className="trial-receipt" role="status" tabIndex={-1} ref={alert}>
    <h2>{vi ? 'Đã tiếp nhận yêu cầu' : 'Request received'}</h2>
    <p>{vi ? 'Mã tiếp nhận:' : 'Reference:'} <strong>{reference}</strong></p>
  </div>;

  function attributes(field: Field) {
    return { id: field, name: field, 'aria-invalid': Boolean(errors[field]),
      'aria-describedby': errors[field] ? field + '-error' : undefined };
  }

  function error(field: Field) {
    return errors[field] && <span className="error" id={field + '-error'}>{errors[field]}</span>;
  }

  const selected = catalog.programs.find(item => item.id === initialProgram)?.id
    ?? (catalog.programs.length === 1 ? catalog.programs[0].id : '');
  return <>
    <p>{vi ? 'Nếu học viên là trẻ em, cha mẹ hoặc người giám hộ cần điền thông tin liên hệ của mình.' : 'For a child learner, a parent or guardian should fill in their own contact details.'}</p>
    {catalog.demo && <p className="trial-notice">{vi ? 'Biểu mẫu kiểm thử. Chỉ dùng thông tin giả lập.' : 'Test form. Use fictional information only.'}</p>}
    <form className="trial-form" method="post" noValidate onSubmit={submit} aria-busy={pending}>
      {message && <div className="error" role="alert" tabIndex={-1} ref={alert}>{message}</div>}
      <fieldset disabled={pending}>
        <div className="field">
          <label htmlFor="program">{vi ? 'Chương trình' : 'Program'}</label>
          <select {...attributes('program')} defaultValue={selected} required>
            <option value="">{vi ? 'Chọn chương trình' : 'Choose a program'}</option>
            {catalog.programs.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>{error('program')}
        </div>
        <div className="field">
          <label htmlFor="contact">{vi ? 'Tên người liên hệ' : 'Contact name'}</label>
          <input {...attributes('contact')} maxLength={120} autoComplete="off" required />{error('contact')}
        </div>
        <div className="field">
          <label htmlFor="channel">{vi ? 'Email hoặc số điện thoại' : 'Email or phone'}</label>
          <input {...attributes('channel')} maxLength={254} autoComplete="off" required />{error('channel')}
        </div>
        <Link href={'/' + locale + '/privacy'} target="_blank" rel="noopener noreferrer">
          {vi ? 'Đọc thông báo quyền riêng tư (mở tab mới)' : 'Read the privacy notice (opens a new tab)'}
        </Link>
        <div>
          <label className="trial-consent" htmlFor="consent_accepted">
            <input {...attributes('consent_accepted')} type="checkbox" required />
            <span>{vi
              ? 'Tôi là học viên trưởng thành hoặc là cha mẹ/người giám hộ và đồng ý cho Hoper liên hệ về yêu cầu này.'
              : 'I am the adult learner or the learner’s parent or guardian, and I agree to be contacted about this request.'}</span>
          </label>
          {error('consent_accepted')}
        </div>
        <button className="public-cta" type="submit">{pending ? (vi ? 'Đang gửi…' : 'Submitting…') : (vi ? 'Gửi yêu cầu' : 'Send request')}</button>
      </fieldset>
    </form>
  </>;
}
