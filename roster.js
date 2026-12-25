// Shifts and holiday pay days. Everything is stored on this device.
// Shifts live in Calendar's "events" list, which Mini Me reads too (rules in the Calander-app README).
// Only touch the shifts in it. Show anything the user typed with textContent only.
(() => {
  const Pay = window.PayDays;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } },
  };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => iso(new Date());
  const parseIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(parseIso(s)) === s;
  const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const longDay = (s) => {
    const day = parseIso(s).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: s.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' });
    return s === today() ? 'Today, ' + day : s === addDays(today(), 1) ? 'Tomorrow, ' + day : day;
  };

  // ---- Shift rules (the same as in calendar.js) ----
  const JOBS = ['DoorDash', 'Support work', 'Cleaning'];
  const isShift = (e) => (e.kind ? e.kind === 'shift' : !!e.time && e.src !== 'my-life' && (e.src === 'roster' || /dash|support|ndis|care|clean|shift|work\b/i.test(e.title)));
  const overnight = (e) => !!(e.time && e.end && e.end < e.time); // finishes the next day
  const timeText = (e) => (e.time ? e.time + (e.end ? ' – ' + e.end + (overnight(e) ? ' (next day)' : '') : '') : 'All day');

  // Always read the list fresh, because Calendar may have changed it.
  const read = () => { const l = store.get('events', []); return Array.isArray(l) ? l : []; };
  const shifts = () => read().filter((e) => e && isDate(e.date) && e.title && isShift(e)).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  function change(fn) {
    const list = read();
    fn(list);
    if (list.length > 3000) list.sort((a, b) => b.date.localeCompare(a.date)); // Mini Me reads the first 3000 only
    const ok = store.set('events', list);
    render();
    if (!ok) toast('Could not save. This device\'s storage may be full.');
    return ok;
  }

  let timer = 0, undo = null;
  function toast(text, undoFn, calendar) {
    undo = undoFn || null;
    $('toastText').textContent = text;
    $('toastUndo').hidden = !undo;
    $('toastCal').hidden = !calendar;
    $('toast').hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { $('toast').hidden = true; undo = null; }, 10000);
  }
  $('toastUndo').addEventListener('click', () => { const fn = undo; undo = null; $('toast').hidden = true; if (fn) fn(); });

  // ---- Add or change a shift ----
  const dlg = $('shiftDlg'), form = $('shiftForm');
  let editing = null, job = '', filled = '|';
  const times = () => $('fTime').value + '|' + $('fEnd').value;
  JOBS.concat('Other').forEach((name) => {
    const b = el('button', 'btn', name);
    b.type = 'button'; b.dataset.job = name;
    b.addEventListener('click', () => pickJob(name));
    $('fJobs').append(b);
  });
  function pickJob(name) {
    job = name;
    $('fJobs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.job === name)));
    $('fTitleRow').hidden = name !== 'Other';
    $('fError').textContent = '';
    // A new shift starts with the last times used for that job, unless you already typed some.
    const last = store.get('shift-times', {})[name];
    if (!editing && last && times() === filled) {
      $('fTime').value = last[0]; $('fEnd').value = last[1]; filled = times(); hint();
    }
  }
  function hint() {
    const date = $('fDate').value, time = $('fTime').value, end = $('fEnd').value, h = isDate(date) && Pay.on(date);
    $('fHint').textContent = [overnight({ time, end }) && isDate(date) ? 'Finishes the next day, ' + parseIso(addDays(date, 1)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ' at ' + end + '.' : '',
      h ? h.name + ', holiday pay day.' : ''].filter(Boolean).join(' ');
  }
  ['fDate', 'fTime', 'fEnd'].forEach((id) => $(id).addEventListener('input', hint));
  function open(item, date) {
    editing = item || null;
    const it = item || {}, known = JOBS.includes(it.title);
    form.reset();
    $('shiftHead').textContent = item ? 'Change shift' : 'Add shift';
    $('fDate').value = it.date || date || today();
    $('fTime').value = it.time || ''; $('fEnd').value = it.end || ''; $('fNotes').value = it.notes || '';
    $('fTitle').value = known ? '' : (it.title || '').replace(/\s*\bshift$/i, '');
    $('fFrom').textContent = it.src === 'roster' ? 'From a roster file. Importing that file again replaces changes you make here.' : '';
    filled = '|';
    pickJob(item ? (known ? it.title : 'Other') : '');
    $('fDelete').hidden = !item;
    hint();
    if (!dlg.open) dlg.showModal();
  }
  $('addBtn').addEventListener('click', () => open());
  $('fCancel').addEventListener('click', () => dlg.close());
  $('fDelete').addEventListener('click', () => {
    const { id } = editing;
    let at = -1, gone = null;
    dlg.close();
    change((l) => { at = l.findIndex((x) => x.id === id); if (at >= 0) [gone] = l.splice(at, 1); });
    if (gone) toast('Shift deleted.', () => change((l) => l.splice(Math.min(at, l.length), 0, gone)));
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const date = $('fDate').value, time = $('fTime').value, end = $('fEnd').value;
    // Mini Me spots work by the title, so a shift always has the job's name or the word "shift" in it.
    let title = job === 'Other' ? $('fTitle').value.trim() : job;
    if (job === 'Other' && !/shift/i.test(title)) title = title ? title + ' shift' : 'Shift';
    const problem = !job ? 'Pick a job first.' : !isDate(date) ? 'Pick a date.' : !(time && end) ? 'A shift needs a start and an end time.'
      : time === end ? 'The start and end are the same.' : '';
    $('fError').textContent = problem;
    if (problem) return;
    const id = editing ? editing.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    const saved = change((l) => {
      const at = l.findIndex((x) => x.id === id);
      const item = Object.assign({ id, src: 'calendar' }, at < 0 ? editing : l[at], { title: title.slice(0, 120), date, time, end, notes: $('fNotes').value.trim().slice(0, 1000), kind: 'shift' });
      if (at < 0) l.push(item); else l[at] = item;
    });
    if (!saved) return; // keep the form open so nothing typed is lost
    store.set('shift-times', Object.assign(store.get('shift-times', {}), { [job]: [time, end] }));
    dlg.close();
    toast('Saved. Calendar and Mini Me show it too.', null, true);
  });

  // ---- Lists ----
  const button = (label, cls, fn) => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
  function renderShifts() {
    const box = $('shifts');
    box.replaceChildren();
    // Yesterday's shift stays while it could still be going after midnight.
    const list = shifts().filter((s) => s.date >= today() || (s.date === addDays(today(), -1) && overnight(s)));
    if (!list.length) box.append(el('p', 'card muted', 'No shifts coming up.'));
    list.forEach((s) => {
      const item = el('div', 'card row-item shift'), h = Pay.on(s.date);
      item.append(el('div', 'row-title', longDay(s.date)), el('p', 'row-meta', s.title + ', ' + timeText(s)));
      if (h) item.append(el('p', 'row-meta', '$ Holiday pay day: ' + h.name + '. ' + h.note));
      const acts = el('div', 'form-actions');
      acts.append(button('Change', 'btn', () => open(s)));
      item.append(acts); box.append(item);
    });
  }
  function renderPay() {
    const box = $('payDays'), st = Pay.state(), all = shifts();
    box.replaceChildren();
    $('payNote').textContent = (st ? 'Public holidays for ' + Pay.STATES[st] + '. Change your state in Settings.' : 'Choose your state in Settings to see all of them.')
      + ' Check with your work which days pay extra.';
    Pay.next(today(), 8).forEach((h) => {
      const item = el('div', 'card row-item'), shift = all.find((s) => s.date === h.date), plan = Pay.plan(h.date);
      item.append(el('div', 'row-title', h.name), el('p', 'row-meta', longDay(h.date) + (h.note ? '. ' + h.note : '')));
      item.append(el('p', 'row-meta', shift ? '✓ You have a shift, ' + timeText(shift) : plan === 'asked' ? 'You asked for a shift' : plan === 'skip' ? 'Taking it off' : 'No shift yet'));
      if (!shift) {
        const acts = el('div', 'form-actions'), set = (p) => () => { Pay.setPlan(h.date, p); render(); };
        if (plan !== 'skip') acts.append(button('Add shift', 'btn solid', () => open(null, h.date)));
        if (plan) acts.append(button('Change my mind', 'btn', set('')));
        else acts.append(button('I asked for one', 'btn', set('asked')), button('Taking it off', 'btn', set('skip')));
        item.append(acts);
      }
      box.append(item);
    });
  }
  function render() { renderShifts(); renderPay(); }

  const sel = $('stateSelect');
  if (!Pay.state()) sel.append(new Option('Choose your state', ''));
  Object.keys(Pay.STATES).forEach((k) => sel.append(new Option(Pay.STATES[k], k)));
  sel.value = Pay.state();
  sel.addEventListener('change', () => { Pay.setState(sel.value); render(); });

  // ---- Settings: the apps that show your shifts ----
  const Apps = window.MyApps, linked = [Apps.byId('calendar'), Apps.byId('mini-me')];
  function renderApps() {
    const box = $('appCards'), open = !!box.querySelector('details[open]');
    const addr = Apps.addresses(linked, renderApps);
    addr.open = open;
    box.replaceChildren(...linked.map((a) => { const item = el('div', 'item'); item.append(Apps.row(a)); return item; }), addr);
    $('toastCal').href = Apps.url(linked[0]);
  }
  renderApps();

  window.addEventListener('storage', () => { render(); renderApps(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); renderApps(); } });
  window.rosterApp = { add: (date) => open(null, isDate(date) ? date : '') };
  render();
  if (window.pendingAdd) window.rosterApp.add(window.pendingAdd.date);
})();
