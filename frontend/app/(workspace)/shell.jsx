'use client';

import { useEffect, useRef, useState } from 'react';
import { api, homeFor } from '../../client-api.js';
import { nav, roles } from '../../workspace-navigation.js';
import { mountWorkspace } from '../../workspace.js';

export function WorkspaceShell({ account, config, path }) {
  const main = useRef(null);
  const [notice, setNotice] = useState('');
  const home = homeFor(account.role);

  useEffect(() => {
    const target = main.current;
    target.innerHTML = '<p class="loading" role="status">Đang tải…</p>';
    const dispose = mountWorkspace(target, { user:account, config, path, search:location.search });
    function restore(event) {
      if (event.persisted) location.reload();
    }
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pageshow', restore);
      dispose();
    };
  }, [account, config, path]);

  async function logout() {
    try { await api('/auth/logout', { method:'POST' }); }
    catch (error) {
      if (error.code !== 'AUTH_REQUIRED') { setNotice(error.message); return; }
    }
    location.assign('/login');
  }

  return <div className="workspace">
    <aside className="sidebar">
      <a className="brand" href={home}><span className="mark" aria-hidden="true">H</span>Hoper Hub</a>
      <nav aria-label="Điều hướng Hub">{nav.filter(([, , allowed]) => allowed.includes(account.role)).map(([url, name]) => (
        <a key={url} href={url} aria-current={path === url || url !== home && path.startsWith(url + '/') ? 'page' : undefined}>{name}</a>
      ))}</nav>
      <div className="account">
        <strong>{account.name}</strong><span>{roles[account.role]}</span>
        <button type="button" className="text-button" onClick={logout}>Đăng xuất</button>
      </div>
    </aside>
    <main id="main" ref={main}/>
    <div id="notice" role="status" aria-live="polite">{notice}</div>
  </div>;
}
