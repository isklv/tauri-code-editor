/**
 * In-app modal dialogs.
 *
 * `window.prompt`/`window.confirm` are unreliable inside webviews (WebKitGTK and
 * Android WKWebView may suppress them entirely), so the editor ships its own.
 */

let host = null;

function ensureHost() {
  if (host) return host;
  host = document.createElement('div');
  host.className = 'modal-backdrop';
  host.hidden = true;
  document.body.appendChild(host);
  return host;
}

function open({ title, initial, confirmLabel, withInput }) {
  const backdrop = ensureHost();
  backdrop.textContent = '';
  backdrop.hidden = false;

  const box = document.createElement('div');
  box.className = 'modal';

  const heading = document.createElement('div');
  heading.className = 'modal-title';
  heading.textContent = title;
  box.appendChild(heading);

  let input = null;
  if (withInput) {
    input = document.createElement('input');
    input.className = 'modal-input';
    input.value = initial ?? '';
    input.spellcheck = false;
    box.appendChild(input);
  }

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const cancel = document.createElement('button');
  cancel.className = 'tool';
  cancel.textContent = 'Cancel';
  const ok = document.createElement('button');
  ok.className = 'tool primary';
  ok.textContent = confirmLabel ?? 'OK';
  actions.append(cancel, ok);
  box.appendChild(actions);
  backdrop.appendChild(box);

  return new Promise((resolve) => {
    const finish = (value) => {
      backdrop.hidden = true;
      backdrop.textContent = '';
      document.removeEventListener('keydown', onKey, true);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        finish(withInput ? input.value.trim() || null : true);
      }
    };
    document.addEventListener('keydown', onKey, true);
    cancel.addEventListener('click', () => finish(null));
    ok.addEventListener('click', () => finish(withInput ? input.value.trim() || null : true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish(null);
    });
    (input ?? ok).focus();
    input?.select();
  });
}

/** Ask for a line of text. Resolves to the trimmed string, or null if cancelled. */
export function askText(title, initial = '') {
  return open({ title, initial, withInput: true, confirmLabel: 'Create' });
}

/** Ask for confirmation. Resolves to true, or null if cancelled. */
export function askConfirm(title, confirmLabel = 'Yes') {
  return open({ title, withInput: false, confirmLabel });
}

/**
 * Folder chooser used where the system picker is unusable (Android returns
 * `content://` URIs). Offers the named roots plus a free-form path.
 */
export function askFolder(roots, initial = '') {
  const backdrop = ensureHost();
  backdrop.textContent = '';
  backdrop.hidden = false;

  const box = document.createElement('div');
  box.className = 'modal';

  const heading = document.createElement('div');
  heading.className = 'modal-title';
  heading.textContent = 'Open folder';
  box.appendChild(heading);

  const list = document.createElement('div');
  list.className = 'modal-list';
  box.appendChild(list);

  const input = document.createElement('input');
  input.className = 'modal-input';
  input.value = initial;
  input.spellcheck = false;
  input.placeholder = '/path/to/folder';
  box.appendChild(input);

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const cancel = document.createElement('button');
  cancel.className = 'tool';
  cancel.textContent = 'Cancel';
  const ok = document.createElement('button');
  ok.className = 'tool primary';
  ok.textContent = 'Open';
  actions.append(cancel, ok);
  box.appendChild(actions);
  backdrop.appendChild(box);

  return new Promise((resolve) => {
    const finish = (value) => {
      backdrop.hidden = true;
      backdrop.textContent = '';
      document.removeEventListener('keydown', onKey, true);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        finish(input.value.trim() || null);
      }
    };
    document.addEventListener('keydown', onKey, true);

    for (const root of roots) {
      const row = document.createElement('button');
      row.className = 'modal-list-item';
      const name = document.createElement('span');
      name.textContent = root.name;
      const path = document.createElement('span');
      path.className = 'modal-list-path';
      path.textContent = root.path.includes('/alpine/root') ? '/root' : root.path;
      row.append(name, path);
      row.addEventListener('click', () => finish(root.path));
      list.appendChild(row);
    }

    cancel.addEventListener('click', () => finish(null));
    ok.addEventListener('click', () => finish(input.value.trim() || null));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish(null);
    });
    input.focus();
    input.select();
  });
}

/**
 * File chooser dialog fallback for platforms without native picker.
 * Offers named roots and arbitrary path input.
 */
export function askFilePath(roots, initial = '') {
  const backdrop = ensureHost();
  backdrop.textContent = '';
  backdrop.hidden = false;

  const box = document.createElement('div');
  box.className = 'modal';

  const heading = document.createElement('div');
  heading.className = 'modal-title';
  heading.textContent = 'Open file';
  box.appendChild(heading);

  const quickRow = document.createElement('div');
  quickRow.style.display = 'flex';
  quickRow.style.gap = '8px';
  quickRow.style.margin = '8px 0 12px 0';

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  fileInput.style.display = 'none';
  box.appendChild(fileInput);

  const pickDeviceBtn = document.createElement('button');
  pickDeviceBtn.type = 'button';
  pickDeviceBtn.className = 'tool';
  pickDeviceBtn.style.flex = '1';
  pickDeviceBtn.style.fontSize = '12px';
  pickDeviceBtn.style.padding = '8px 10px';
  pickDeviceBtn.textContent = '📁 Choose from device';
  pickDeviceBtn.title = 'Open any file from device storage';

  const newTempBtn = document.createElement('button');
  newTempBtn.type = 'button';
  newTempBtn.className = 'tool';
  newTempBtn.style.flex = '1';
  newTempBtn.style.fontSize = '12px';
  newTempBtn.style.padding = '8px 10px';
  newTempBtn.textContent = '📄 New temporary file';
  newTempBtn.title = 'Open empty buffer in editor';

  quickRow.append(pickDeviceBtn, newTempBtn);
  box.appendChild(quickRow);

  const desc = document.createElement('div');
  desc.style.fontSize = '12px';
  desc.style.color = 'var(--fg-dim, #888)';
  desc.style.margin = '4px 0 8px 0';
  desc.textContent = 'Or enter file path / pick starting location:';
  box.appendChild(desc);

  const input = document.createElement('input');
  input.className = 'modal-input';
  input.value = initial;
  input.spellcheck = false;
  input.placeholder = '/path/to/any/file.ext';
  box.appendChild(input);

  const list = document.createElement('div');
  list.className = 'modal-list';
  box.appendChild(list);

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const cancel = document.createElement('button');
  cancel.className = 'tool';
  cancel.textContent = 'Cancel';
  const ok = document.createElement('button');
  ok.className = 'tool primary';
  ok.textContent = 'Open';
  actions.append(cancel, ok);
  box.appendChild(actions);
  backdrop.appendChild(box);

  return new Promise((resolve) => {
    const finish = (value) => {
      backdrop.hidden = true;
      backdrop.textContent = '';
      document.removeEventListener('keydown', onKey, true);
      resolve(value);
    };

    pickDeviceBtn.addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files?.length) {
        finish({ type: 'files', files: Array.from(fileInput.files) });
      }
    });

    newTempBtn.addEventListener('click', () => {
      finish({ type: 'temp' });
    });

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        const val = input.value.trim();
        finish(val ? { type: 'path', path: val } : null);
      }
    };
    document.addEventListener('keydown', onKey, true);

    for (const root of roots) {
      const row = document.createElement('button');
      row.className = 'modal-list-item';
      const name = document.createElement('span');
      name.textContent = root.name;
      const path = document.createElement('span');
      path.className = 'modal-list-path';
      path.textContent = root.path.includes('/alpine/root') ? '/root' : root.path;
      row.append(name, path);
      row.addEventListener('click', () => {
        input.value = root.path.replace(/\/+$/, '') + '/';
        input.focus();
      });
      list.appendChild(row);
    }

    cancel.addEventListener('click', () => finish(null));
    ok.addEventListener('click', () => {
      const val = input.value.trim();
      finish(val ? { type: 'path', path: val } : null);
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish(null);
    });
    input.focus();
    input.select();
  });
}

/** Show an informative modal dialog with a Close button. */
export function showInfo(title, message) {
  const backdrop = ensureHost();
  backdrop.textContent = '';
  backdrop.hidden = false;

  const box = document.createElement('div');
  box.className = 'modal';

  const heading = document.createElement('div');
  heading.className = 'modal-title';
  heading.textContent = title;
  box.appendChild(heading);

  const body = document.createElement('div');
  body.className = 'modal-body';
  body.style.whiteSpace = 'pre-wrap';
  body.style.fontSize = '13px';
  body.style.lineHeight = '1.6';
  body.style.color = 'var(--fg-dim, #ccc)';
  body.style.margin = '12px 0 20px 0';
  body.textContent = message;
  box.appendChild(body);

  const actions = document.createElement('div');
  actions.className = 'modal-actions';
  const ok = document.createElement('button');
  ok.className = 'tool primary';
  ok.textContent = 'Close';
  actions.appendChild(ok);
  box.appendChild(actions);

  backdrop.appendChild(box);

  return new Promise((resolve) => {
    const finish = () => {
      backdrop.hidden = true;
      backdrop.textContent = '';
      document.removeEventListener('keydown', onKey, true);
      resolve();
    };
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    };
    document.addEventListener('keydown', onKey, true);
    ok.addEventListener('click', finish);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish();
    });
    ok.focus();
  });
}

/**
 * Prompt user when clicking an external URL: open in tab, open in browser, or copy.
 * @param {string} url
 * @returns {Promise<'tab' | 'external' | 'copy' | null>}
 */
export function askLinkAction(url) {
  const backdrop = ensureHost();
  backdrop.textContent = '';
  backdrop.hidden = false;

  const box = document.createElement('div');
  box.className = 'modal';

  const heading = document.createElement('div');
  heading.className = 'modal-title';
  heading.textContent = 'Внешняя ссылка';
  box.appendChild(heading);

  const urlDisplay = document.createElement('div');
  urlDisplay.className = 'modal-url-display';
  urlDisplay.textContent = url;
  box.appendChild(urlDisplay);

  const actions = document.createElement('div');
  actions.className = 'modal-actions modal-actions-stacked';

  const btnTab = document.createElement('button');
  btnTab.className = 'tool primary';
  btnTab.textContent = '🌐 Открыть во вкладке';

  const btnExternal = document.createElement('button');
  btnExternal.className = 'tool';
  btnExternal.textContent = '↗ Открыть в браузере';

  const btnCopy = document.createElement('button');
  btnCopy.className = 'tool';
  btnCopy.textContent = '📋 Скопировать ссылку';

  const btnCancel = document.createElement('button');
  btnCancel.className = 'tool';
  btnCancel.textContent = 'Отмена';

  actions.append(btnTab, btnExternal, btnCopy, btnCancel);
  box.appendChild(actions);
  backdrop.appendChild(box);

  return new Promise((resolve) => {
    const finish = (val) => {
      backdrop.hidden = true;
      backdrop.textContent = '';
      resolve(val);
    };
    btnTab.onclick = () => finish('tab');
    btnExternal.onclick = () => finish('external');
    btnCopy.onclick = () => finish('copy');
    btnCancel.onclick = () => finish(null);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) finish(null);
    };
    btnTab.focus();
  });
}

