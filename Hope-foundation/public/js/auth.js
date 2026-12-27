/* ============================================================
   auth.js — Login, register, forgot password, reset password
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  bindLogin();
  bindRegister();
  bindForgot();
  bindReset();
});

function bindLogin() {
  const form = document.getElementById('loginForm');
  if (!form) return;
  const btn = document.getElementById('loginSubmitBtn');
  const msg = document.getElementById('loginMessage');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(form);
    if (!validateRequired(form)) return;
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!/\S+@\S+\.\S+/.test(email)) { markInvalid(document.getElementById('loginEmail'), true); return; }
    
    btn.disabled = true;
    btn.textContent = 'Logging in…';
    setMessage(msg, '', 'info');
    
    try {
      const data = await API.post('/api/auth/login', { email, password });
      setMessage(msg, 'Login successful. Redirecting…', 'success');
      const role = data.user && data.user.role;
      const target = (role === 'admin' || role === 'superadmin') ? './admin.html' : './dashboard.html';
      setTimeout(() => window.location.href = target, 600);
    } catch (err) {
      setMessage(msg, err.message || 'Login failed.', 'error');
      btn.disabled = false;
      btn.textContent = 'Log In';
    }
  });
}

function bindRegister() {
  const form = document.getElementById('registerForm');
  if (!form) return;
  const btn = document.getElementById('registerSubmitBtn');
  const msg = document.getElementById('registerMessage');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(form);
    if (!validateRequired(form)) return;
    
    const full_name = document.getElementById('regFullName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const phone = document.getElementById('regPhone') ? document.getElementById('regPhone').value.trim() : '';
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regPasswordConfirm').value;
    
    if (!/\S+@\S+\.\S+/.test(email)) { markInvalid(document.getElementById('regEmail'), true); return; }
    if (password.length < 8) { markInvalid(document.getElementById('regPassword'), true); return; }
    if (password !== confirm) { markInvalid(document.getElementById('regPasswordConfirm'), true); return; }
    
    btn.disabled = true;
    btn.textContent = 'Creating account…';
    setMessage(msg, '', 'info');
    
    try {
      await API.post('/api/auth/register', { full_name, email, phone, password, password_confirm: confirm });
      setMessage(msg, 'Account created. Redirecting to login…', 'success');
      setTimeout(() => window.location.href = './login.html', 900);
    } catch (err) {
      setMessage(msg, err.message || 'Registration failed.', 'error');
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
}

function bindForgot() {
  const form = document.getElementById('forgotForm');
  if (!form) return;
  const btn = document.getElementById('forgotSubmitBtn');
  const msg = document.getElementById('forgotMessage');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(form);
    if (!validateRequired(form)) return;
    
    const email = document.getElementById('forgotEmail').value.trim();
    if (!/\S+@\S+\.\S+/.test(email)) { markInvalid(document.getElementById('forgotEmail'), true); return; }
    
    btn.disabled = true;
    btn.textContent = 'Sending…';
    setMessage(msg, '', 'info');
    
    try {
      const data = await API.post('/api/auth/forgot-password', { email });
      let text = data.message || 'If that email is registered, a reset code has been sent.';
      if (data.devCode) text += ' (Code: ' + data.devCode + ')';
      setMessage(msg, text, 'success');
    } catch (err) {
      setMessage(msg, err.message || 'Could not process request.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send Reset Link';
    }
  });
}

function bindReset() {
  const form = document.getElementById('resetForm');
  if (!form) return;
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';
  const tokenInput = document.getElementById('resetToken');
  if (tokenInput) tokenInput.value = token;
  const btn = document.getElementById('resetSubmitBtn');
  const msg = document.getElementById('resetMessage');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors(form);
    if (!validateRequired(form)) return;
    
    const password = document.getElementById('resetPassword').value;
    const confirm = document.getElementById('resetPasswordConfirm').value;
    
    if (password.length < 8) { markInvalid(document.getElementById('resetPassword'), true); return; }
    if (password !== confirm) { markInvalid(document.getElementById('resetPasswordConfirm'), true); return; }
    
    btn.disabled = true;
    btn.textContent = 'Updating…';
    setMessage(msg, '', 'info');
    
    try {
      await API.post('/api/auth/reset-password', { token, password, password_confirm: confirm });
      setMessage(msg, 'Password updated. Redirecting to login…', 'success');
      setTimeout(() => window.location.href = './login.html', 1200);
    } catch (err) {
      setMessage(msg, err.message || 'Could not reset password.', 'error');
      btn.disabled = false;
      btn.textContent = 'Update Password';
    }
  });
}