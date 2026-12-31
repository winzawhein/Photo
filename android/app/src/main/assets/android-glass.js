(() => {
  if (document.getElementById('npt-glass')) return;
  const style = document.createElement('style');
  style.id = 'npt-glass';
  style.nonce = document.querySelector('style[nonce],script[nonce]')?.nonce || '';
  style.textContent = `
    dialog#npt-picker {
      position:fixed; inset:auto 0 12px; margin:auto; padding:10px; border-radius:28px;
      width:min(480px,calc(100% - 24px)); box-sizing:border-box; color:#142239;
      max-height:78vh; max-height:78dvh; overflow:hidden; background:#f6fbfcf5;
      border:1px solid #ffffffef; box-shadow:0 16px 54px #041e3340,inset 0 1px white;
      font:inherit; pointer-events:auto;
    }
    #npt-picker[open] {display:flex;flex-direction:column;gap:8px}
    #npt-picker::backdrop {background:#071d343d}
    #npt-picker header {display:flex;align-items:center;gap:12px;padding-left:10px;flex:none}
    #npt-picker strong {flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #npt-picker button,#npt-picker input {color:inherit;font:inherit;border:0;margin:0;box-sizing:border-box;
      background:#fff9;min-height:48px;border-radius:16px;padding:10px 14px;touch-action:manipulation}
    #npt-picker header button {font-size:24px;line-height:1;border-radius:50%;width:48px}
    #npt-picker input {width:100%;font-size:16px;flex:none}
    #npt-picker section {overflow:auto;overscroll-behavior:contain;min-height:0;touch-action:pan-y}
    #npt-picker section button {width:100%;display:flex;align-items:center;text-align:start;
      line-height:1.6;overflow-wrap:anywhere;background:transparent;white-space:normal}
    #npt-picker section button[hidden] {display:none}
    #npt-picker section button[aria-pressed=true] {color:#006469;background:#bfefebbd;font-weight:600}
    #npt-picker button[aria-pressed=true]::after {content:'✓';margin-inline-start:auto;padding-inline-start:12px}
    #npt-picker button:disabled {opacity:.45}
    #npt-picker button:active {background:#90deda99}
    #npt-picker button:focus-visible {outline:2px solid #00797d;outline-offset:-2px}
    html body .photo-full-view .photo-full-caption {
      width:fit-content;max-width:calc(100% - 88px);box-sizing:border-box;padding:0 14px;
      border-radius:24px;gap:12px;left:12px;right:auto;top:8px;height:44px
    }
    html body .photo-full-view :is(.photo-full-caption,.photo-full-arrow,button[data-slot=dialog-close]),
    html body .photo-full-view > button:last-child:not(.photo-full-arrow) {
      background:linear-gradient(145deg,#ffffff26,#ffffff09),#111c27bd;
      box-shadow:inset 0 0 0 1px #ffffff36,0 4px 16px #0002;color:white
    }
    @supports (backdrop-filter:blur(1px)) {
      dialog#npt-picker {background:#f3fafbd9;backdrop-filter:blur(24px) saturate(155%)}
      .photo-full-view :is(.photo-full-caption,.photo-full-arrow,button[data-slot=dialog-close],button:last-child) {
        backdrop-filter:blur(14px) saturate(145%)
      }
    }
    @media(prefers-reduced-motion:no-preference) {
      #npt-picker[open] {animation:npt-rise .22s ease-out}
      @keyframes npt-rise {from {opacity:0;transform:translateY(24px)}}
    }
  `;
  document.head.append(style);
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  let current;
  const eligible = s => s instanceof HTMLSelectElement && !s.multiple && s.size <= 1 &&
    !s.matches(':disabled') && s.options.length && !s.querySelector('optgroup');
  function picker(s) {
    const mm = /^(my|mm)/i.test(document.documentElement.lang) ||
      /[က-အ]/.test(s.selectedOptions[0]?.label || '');
    const dialog = document.createElement('dialog');
    dialog.id = 'npt-picker';
    function add(parent, tag, text) {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      if (tag === 'button') el.type = 'button';
      parent.append(el);
      return el;
    }
    const head = add(dialog,'header');
    const label = s.labels?.[0];
    const title = s.getAttribute('aria-label') || (label?.contains(s) ?
      label.firstChild?.textContent?.trim() : label?.textContent?.trim()) || (mm?'ရွေးချယ်ရန်':'Select');
    dialog.setAttribute('aria-label',title);
    add(head,'strong',title);
    const close = add(head,'button','×');
    close.setAttribute('aria-label',mm?'ပိတ်ရန်':'Close');
    close.onclick = () => dialog.close();
    const search = s.options.length > 8 ? add(dialog,'input') : null;
    const list = add(dialog,'section');
    for (const opt of s.options) {
      if (opt.hidden) continue;
      const row = add(list,'button',opt.label || '—');
      row.disabled = opt.disabled;
      row.setAttribute('aria-pressed',String(opt.selected));
      row.onclick = () => {
        dialog.close();
        if (!s.isConnected || !s.contains(opt) || opt.selected || opt.disabled || s.disabled) return;
        s.selectedIndex = opt.index;
        for (const type of ['input','change']) s.dispatchEvent(new Event(type,{bubbles:true}));
      };
    }
    if (search) {
      search.type = 'search';
      search.placeholder = mm?'ရှာရန်':'Search';
      search.setAttribute('aria-label',search.placeholder);
      const empty = add(dialog,'small',mm?'ရှာမတွေ့ပါ':'No matches');
      empty.hidden = true;
      search.oninput = () => {
        const q = search.value.trim().toLowerCase();
        for (const row of list.children) row.hidden = !row.textContent.toLowerCase().includes(q);
        empty.hidden = !!list.querySelector('button:not([hidden])');
      };
    }
    dialog.onclick = e => {
      const r = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) dialog.close();
    };
    dialog.onclose = () => { dialog.remove(); if (current === dialog) current = null; };
    (s.closest('[role="dialog"],dialog') || document.body).append(dialog);
    current = dialog;
    dialog.showModal();
    const selected = list.querySelector('[aria-pressed=true]');
    selected?.scrollIntoView({block:'center'});
  }
  // Suppress the system picker only for simple, single-choice fields.
  document.addEventListener('mousedown',e => { if (eligible(e.target)) e.preventDefault(); },true);
  document.addEventListener('click',e => {
    if (!eligible(e.target)) return;
    e.preventDefault();
    if (!current?.open) picker(e.target);
  },true);
  window.__nptBack = () => {
    if (current?.open) { current.close(); return true; }
    const close = document.querySelector('.photo-full-view button[data-slot="dialog-close"], .photo-full-view > button:last-child:not(.photo-full-arrow)');
    if (!close) return false;
    close.click();
    return true;
  };
})();
