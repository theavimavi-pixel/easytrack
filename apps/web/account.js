// Sign-in page. Text is always set with textContent (never innerHTML). The session lives in an HttpOnly cookie that this script cannot read.
const $ = (id) => document.getElementById(id);
let dev = false;

async function call(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let data = {};
  try { data = await r.json(); } catch { /* an empty or non-JSON reply is understood from its status code */ }
  return { status: r.status, data };
}

function show(user) {
  $('signed-out').hidden = user !== null;
  $('signed-in').hidden = user === null;
  if (user) {
    $('who').textContent = user.email;
    $('role').textContent = user.admin ? 'You are an administrator.' : 'You are signed in.';
    $('admin-link').hidden = !user.admin;
  }
}

async function load() {
  try {
    const { data } = await call('/v1/auth/me');
    dev = data.dev === true;
    $('devnote').hidden = !dev;
    show(data.user ?? null);
  } catch { $('msg').textContent = 'Cannot reach the server.'; }
}

$('email-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('email').value.trim();
  if (!email) { $('msg').textContent = 'Enter your email address.'; return; }
  const { status } = await call('/v1/auth/request-code', { email });
  if (status === 202) {
    $('code-form').hidden = false;
    $('msg').textContent = dev ? 'A code was printed on the server console (development version).' : 'We sent a 6-digit code to your email. It works for 10 minutes.';
    $('code').focus();
  } else if (status === 400) $('msg').textContent = 'That does not look like an email address.';
  else if (status === 429) $('msg').textContent = 'Too many codes were requested. Please wait a few minutes.';
  else $('msg').textContent = 'Something went wrong. Please try again.';
});

$('code-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { status, data } = await call('/v1/auth/verify-code', { email: $('email').value.trim(), code: $('code').value.trim() });
  if (status === 200) {
    $('code').value = '';
    $('code-form').hidden = true;
    show(data.user);
    $('msg').textContent = 'You are signed in.';
  } else if (status === 429) $('msg').textContent = 'Too many attempts. Please wait a minute.';
  else $('msg').textContent = 'That code did not work. Check it, or ask for a new one.';
});

$('signout').addEventListener('click', async () => {
  await call('/v1/auth/sign-out', {});
  show(null);
  $('msg').textContent = 'You are signed out.';
});

load();
