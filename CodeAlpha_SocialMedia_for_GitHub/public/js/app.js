/* Nukkad - shared front-end helpers (every page) */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------- theme (applied immediately, no flash) ---------- */
(function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) { /* ignore */ }
  const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
})();

/* ---------- storage ---------- */
function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v === null || v === undefined ? fallback : v;
  } catch (e) { return fallback; }
}
const Store = {
  get token() { try { return localStorage.getItem('token'); } catch (e) { return null; } },
  get user() { return readJSON('user', null); },
  setAuth(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  setUser(user) { localStorage.setItem('user', JSON.stringify(user)); },
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/index.html';
  },
};

/* ---------- helpers ---------- */
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (Store.token) headers.Authorization = 'Bearer ' + Store.token;
  let res;
  try {
    res = await fetch('/api' + path, { ...options, headers });
  } catch (e) {
    throw new Error('Cannot reach the server. Is it running?');
  }
  let data = {};
  try { data = await res.json(); } catch (e) { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && Store.token && /expired/i.test(data.error || '')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    const err = new Error(data.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}

function esc(str) {
  return String(str === undefined || str === null ? '' : str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function timeAgo(dateStr) {
  const d = new Date(String(dateStr).replace(' ', 'T') + 'Z');
  if (isNaN(d)) return '';
  const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 604800) return Math.floor(s / 86400) + 'd';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function toast(message, action) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.innerHTML = '<span>' + esc(message) + '</span>' + (action ? '<button type="button" id="toast-action">' + esc(action.label) + '</button>' : '');
  if (action) $('#toast-action', el).onclick = () => { el.classList.remove('show'); action.fn(); };
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), action ? 4200 : 2400);
}

/* Avatar made from the person's initials. Colour comes from the username. */
function avatarHtml(user, size) {
  const name = String(user.name || user.username || '?').trim();
  const parts = name.split(/\s+/);
  const initials = (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  let h = 0;
  const key = String(user.username || name);
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360;
  return '<span class="avatar s' + (size || 40) + '" style="background:linear-gradient(135deg,hsl(' + h + ' 62% 48%),hsl(' + ((h + 40) % 360) + ' 62% 38%))" aria-hidden="true">' + esc(initials) + '</span>';
}

function requireLogin(message) {
  if (Store.token) return true;
  toast(message || 'Please log in first.', { label: 'Log in', fn: () => { location.href = '/login.html'; } });
  return false;
}

/* ---------- modal + confirm ---------- */
function openModal(html, cls) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal-root';
  m.innerHTML = '<div class="overlay show"></div><div class="modal ' + (cls || '') + '" role="dialog" aria-modal="true">' +
    '<button type="button" class="icon-btn modal-x" aria-label="Close">&#10005;</button>' + html + '</div>';
  document.body.appendChild(m);
  document.body.style.overflow = 'hidden';
  $('.overlay', m).addEventListener('click', closeModal);
  $('.modal-x', m).addEventListener('click', closeModal);
  return m;
}
function closeModal() {
  const m = $('.modal-root');
  if (m) m.remove();
  document.body.style.overflow = '';
}
function confirmBox(title, text, okLabel) {
  return new Promise((resolve) => {
    const m = openModal('<h2>' + esc(title) + '</h2><p class="muted">' + esc(text) + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn outline" id="c-no">Cancel</button>' +
      '<button type="button" class="btn danger" id="c-yes">' + esc(okLabel || 'Delete') + '</button></div>', 'small');
    $('#c-no', m).focus();
    $('#c-no', m).onclick = () => { closeModal(); resolve(false); };
    $('#c-yes', m).onclick = () => { closeModal(); resolve(true); };
    $('.overlay', m).addEventListener('click', () => resolve(false));
    $('.modal-x', m).addEventListener('click', () => resolve(false));
  });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

/* ---------- follow buttons (work anywhere on any page) ---------- */
function followBtn(u) {
  return '<button type="button" class="btn small follow-btn' + (u.following ? ' on' : '') + '" data-username="' + esc(u.username) +
    '" aria-pressed="' + !!u.following + '">' + (u.following ? 'Following' : 'Follow') + '</button>';
}
function setFollowState(btn, on) {
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? 'Following' : 'Follow';
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.follow-btn');
  if (!b) return;
  if (!requireLogin('Log in to follow people.')) return;
  const username = b.dataset.username;
  b.disabled = true;
  try {
    const r = await api('/users/' + encodeURIComponent(username) + '/follow', { method: 'POST' });
    $$('.follow-btn').filter((x) => x.dataset.username === username).forEach((x) => setFollowState(x, r.following));
    document.dispatchEvent(new CustomEvent('followchange', { detail: { username, following: r.following, followers: r.followers } }));
    toast(r.following ? 'You are now following @' + username : 'Unfollowed @' + username);
  } catch (err) {
    toast(err.message);
  } finally {
    b.disabled = false;
  }
});

/* ---------- navbar ---------- */
const ICON_MOON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const ICON_HOME = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/></svg>';

function renderNav() {
  const user = Store.user;
  const nav = document.createElement('header');
  nav.className = 'nav';
  nav.innerHTML =
    '<div class="nav-inner">' +
      '<a class="logo" href="/index.html"><span class="logo-mark">N</span><span class="logo-text">Nukkad</span></a>' +
      '<div class="nsearch" id="nsearch">' +
        '<input id="nsearch-input" type="search" placeholder="Search people" aria-label="Search people" autocomplete="off">' +
        '<div class="nsearch-results" id="nsearch-results" hidden></div>' +
      '</div>' +
      '<div class="nav-actions">' +
        '<a class="icon-btn" href="/index.html" aria-label="Home">' + ICON_HOME + '</a>' +
        '<button type="button" class="icon-btn" id="theme-btn" aria-label="Switch light or dark mode">' + ICON_MOON + '</button>' +
        (user
          ? '<a class="nav-me" href="/profile.html?u=' + encodeURIComponent(user.username) + '" aria-label="My profile">' + avatarHtml(user, 34) + '</a>' +
            '<button type="button" class="btn small ghost" id="logout-btn">Log out</button>'
          : '<a class="btn small ghost" href="/login.html">Log in</a><a class="btn small accent" href="/register.html">Sign up</a>') +
      '</div>' +
    '</div>';
  document.body.prepend(nav);

  $('#theme-btn').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
  });
  const out = $('#logout-btn');
  if (out) out.addEventListener('click', () => Store.logout());

  // live people search
  const input = $('#nsearch-input');
  const box = $('#nsearch-results');
  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) { box.hidden = true; return; }
    timer = setTimeout(async () => {
      try {
        const list = await api('/users/search?q=' + encodeURIComponent(q));
        box.innerHTML = list.length
          ? list.map((u) => '<a href="/profile.html?u=' + encodeURIComponent(u.username) + '">' + avatarHtml(u, 32) +
              '<span><strong>' + esc(u.name) + '</strong><small>@' + esc(u.username) + '</small></span></a>').join('')
          : '<p class="nsearch-empty">No people found.</p>';
        box.hidden = false;
      } catch (e) { box.hidden = true; }
    }, 200);
  });
  document.addEventListener('click', (e) => { if (!$('#nsearch').contains(e.target)) box.hidden = true; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { box.hidden = true; input.blur(); } });
}

document.addEventListener('DOMContentLoaded', renderNav);
