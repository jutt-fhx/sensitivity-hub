import { h } from '../utils/dom.js';
import { icon, googleLogo } from '../utils/icons.js';
import { showToast } from './toast.js';
import {
  friendlyAuthError,
  getAuthState,
  loginWithEmail,
  registerWithEmail,
  signInWithGoogle,
} from '../services/auth.js';

let dialog = null;

// Opens the sign-in / registration dialog. tab: 'login' | 'register'
export function openAuthModal(tab = 'login') {
  closeAuthModal();
  const configured = getAuthState().status !== 'unconfigured';
  let mode = tab;

  const errorBox = h('p', { class: 'form-error', role: 'alert', hidden: true });
  const emailInput = h('input', { class: 'input', type: 'email', name: 'email', required: true, autocomplete: 'email', placeholder: 'you@example.com' });
  const passwordInput = h('input', { class: 'input', type: 'password', name: 'password', required: true, minlength: 6, placeholder: 'At least 6 characters' });
  const nameInput = h('input', { class: 'input', type: 'text', name: 'displayName', autocomplete: 'nickname', maxlength: 40, placeholder: 'Your player name (optional)' });
  const nameField = h('label', { class: 'field' }, h('span', {}, 'Display name'), nameInput);
  const submit = h('button', { class: 'btn btn--primary btn--block', type: 'submit' });
  const googleBtn = h('button', { class: 'btn btn--ghost btn--block', type: 'button' }, googleLogo(), 'Continue with Google');
  const title = h('h2', { class: 'modal__title', id: 'auth-title' });
  const tabLogin = h('button', { class: 'tab', type: 'button', role: 'tab' }, 'Sign in');
  const tabRegister = h('button', { class: 'tab', type: 'button', role: 'tab' }, 'Create account');

  function setBusy(busy) {
    [submit, googleBtn, emailInput, passwordInput, nameInput].forEach((el) => { el.disabled = busy || !configured; });
    submit.textContent = busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account';
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = !message;
  }

  function applyMode() {
    title.textContent = mode === 'login' ? 'Welcome back' : 'Join the Hub';
    tabLogin.setAttribute('aria-selected', String(mode === 'login'));
    tabRegister.setAttribute('aria-selected', String(mode === 'register'));
    nameField.hidden = mode === 'login';
    passwordInput.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
    showError('');
    setBusy(false);
  }

  async function run(action, successMessage) {
    showError('');
    setBusy(true);
    try {
      await action();
      closeAuthModal();
      showToast(successMessage, { type: 'success' });
    } catch (error) {
      showError(friendlyAuthError(error));
      setBusy(false);
    }
  }

  tabLogin.addEventListener('click', () => { mode = 'login'; applyMode(); });
  tabRegister.addEventListener('click', () => { mode = 'register'; applyMode(); });
  googleBtn.addEventListener('click', () => run(() => signInWithGoogle(), 'Signed in with Google'));

  const form = h(
    'form',
    {
      class: 'auth-form',
      novalidate: false,
      onSubmit: (event) => {
        event.preventDefault();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        if (mode === 'login') run(() => loginWithEmail({ email, password }), 'Signed in');
        else run(() => registerWithEmail({ email, password, displayName: nameInput.value }), 'Account created');
      },
    },
    nameField,
    h('label', { class: 'field' }, h('span', {}, 'Email'), emailInput),
    h('label', { class: 'field' }, h('span', {}, 'Password'), passwordInput),
    errorBox,
    submit,
  );

  dialog = h(
    'dialog',
    { class: 'modal', 'aria-labelledby': 'auth-title' },
    h(
      'div',
      { class: 'modal__inner' },
      h('button', { class: 'icon-btn modal__close', type: 'button', 'aria-label': 'Close', onClick: closeAuthModal }, icon('x', 18)),
      title,
      h('div', { class: 'tabs', role: 'tablist' }, tabLogin, tabRegister),
      configured
        ? null
        : h('p', { class: 'notice' }, 'Sign-in is not available yet because Firebase is not configured. Copy .env.example to .env and add your Firebase web app values.'),
      googleBtn,
      h('div', { class: 'divider' }, h('span', {}, 'or')),
      form,
    ),
  );

  dialog.addEventListener('click', (event) => { if (event.target === dialog) closeAuthModal(); });
  dialog.addEventListener('close', () => { dialog?.remove(); dialog = null; });
  document.body.append(dialog);
  applyMode();
  dialog.showModal();
  (configured ? emailInput : googleBtn).focus();
}

export function closeAuthModal() {
  if (dialog) {
    const d = dialog;
    dialog = null;
    if (d.open) d.close();
    d.remove();
  }
}
