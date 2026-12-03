import React, { useState, useEffect } from 'react';
import { API_BASE, getUserId, apiFetch } from '../api';

/**
 * Sign in / create account — opened from the header AND the checkout step.
 * Auth tokens live in HttpOnly cookies set by the server — the browser sends
 * them automatically. This prevents XSS token theft.
 *
 * Also includes forgot-password and reset-password flows.
 */
const AuthModal = ({ open, user, onClose, onAuthed, onSignOut, isLoading }) => {
  const [mode, setMode] = useState('login'); // login | register | forgot | reset
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Start fresh every time the modal opens
  useEffect(() => {
    if (open) {
      setError('');
      setSuccess('');
      setMode('login');
      setForm({ firstName: '', lastName: '', email: '', phone: '', password: '' });
    }
  }, [open]);

  if (!open) return null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          body: JSON.stringify({
            email: form.email.trim(),
            password: form.password,
          })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Login failed');
        }
        const data = await res.json();
        onAuthed(data.user);
      } else if (mode === 'register') {
        const res = await apiFetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          body: JSON.stringify({
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            password: form.password,
            userId: getUserId(), // upgrades this browser's profile — keeps the 30% claim
          })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Registration failed');
        }
        const data = await res.json();
        onAuthed(data.user);
      } else if (mode === 'forgot') {
        const res = await apiFetch(`${API_BASE}/auth/forgot-password`, {
          method: 'POST',
          body: JSON.stringify({ email: form.email.trim() })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Forgot password failed');
        }
        const data = await res.json();
        setSuccess(data.message || 'If this email exists, a reset link has been sent.');
        setMode('login');
      } else if (mode === 'reset') {
        // token comes from URL query or form
        const res = await apiFetch(`${API_BASE}/auth/reset-password`, {
          method: 'POST',
          body: JSON.stringify({
            token: form.resetToken || '',
            password: form.password,
          })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Reset password failed');
        }
        const data = await res.json();
        setSuccess(data.message || 'Password reset successful. You can now sign in.');
        setMode('login');
      }
    } catch (err) {
      setError(err.message || 'Something went wrong — please try again.');
    } finally {
      setBusy(false);
    }
  };

  const overlayClick = (e) => {
    if (e.target.classList.contains('auth-overlay')) onClose();
  };

  return (
    <div className="auth-overlay" onClick={overlayClick} role="dialog" aria-modal="true">
      <div className="auth-modal">
        <button className="auth-close" onClick={onClose} aria-label="Close">✕</button>

        {user ? (
          <>
            <h2>👤 My Account</h2>
            <div className="auth-signed-in">
              <div className="auth-avatar">{String(user.firstName || user.email || '?').charAt(0).toUpperCase()}</div>
              <div>
                <strong>{user.fullName || user.email}</strong>
                <p className="muted small">{user.email}</p>
                {user.emailVerified ? <span style={{ color: '#0b6e4f' }}>✓ Email verified</span> : <span style={{ color: '#be3a34' }}>⚠ Email not verified</span>}
              </div>
            </div>
            <button type="button" className="btn-outline" onClick={onSignOut}>
              SIGN OUT
            </button>
            <p className="muted small" style={{ marginTop: 10 }}>
              Find past bookings under <strong>My Trips</strong> — search by reference or email.
            </p>
          </>
        ) : (
          <>
            <h2>👤 {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : mode === 'forgot' ? 'Forgot Password' : 'Reset Password'}</h2>

            {mode === 'login' || mode === 'register' ? (
              <>
                <div className="auth-tabs">
                  <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
                    Sign In
                  </button>
                  <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
                    Create Account
                  </button>
                </div>

                <form onSubmit={submit}>
                  {mode === 'register' && (
                    <>
                      <div className="auth-row">
                        <div className="auth-field">
                          <label className="checkout-label" htmlFor="authFirst">First name</label>
                          <input id="authFirst" className="checkout-input" value={form.firstName} onChange={set('firstName')} required />
                        </div>
                        <div className="auth-field">
                          <label className="checkout-label" htmlFor="authLast">Last name</label>
                          <input id="authLast" className="checkout-input" value={form.lastName} onChange={set('lastName')} required />
                        </div>
                      </div>

                      <div className="auth-field">
                        <label className="checkout-label" htmlFor="authPhone">Phone (optional)</label>
                        <input id="authPhone" className="checkout-input" type="tel" value={form.phone} onChange={set('phone')} />
                      </div>
                    </>
                  )}

                  <div className="auth-field">
                    <label className="checkout-label" htmlFor="authEmail">Email</label>
                    <input
                      id="authEmail"
                      className="checkout-input"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={set('email')}
                      required
                    />
                  </div>

                  <div className="auth-field">
                    <label className="checkout-label" htmlFor="authPassword">
                      Password{mode === 'register' ? ' (min 6 characters)' : ''}
                    </label>
                    <input
                      id="authPassword"
                      className="checkout-input"
                      type="password"
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={form.password}
                      onChange={set('password')}
                      required
                    />
                  </div>

                  {mode === 'forgot' ? (
                    <button type="button" className="linklike" onClick={() => setMode('forgot')}>Forgot password?</button>
                  ) : (
                    <button type="submit" className="btn-pay" disabled={busy}>
                      {busy ? 'Please wait…' : mode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT'}
                    </button>
                  )}

                  {error && <p className="auth-error">{error}</p>}
                  {success && <p className="auth-error" style={{ color: '#0b6e4f' }}>{success}</p>}
                </form>

                {mode === 'login' && (
                  <p className="muted small" style={{ marginTop: 12 }}>
                    <button type="button" className="linklike" onClick={() => setMode('forgot')}>Forgot password?</button>
                    &nbsp;·&nbsp;
                    Guests can also book without an account — you only need an email address at checkout.
                  </p>
                )}
              </>
            ) : (
              <>
                {mode === 'forgot' && (
                  <>
                    <form onSubmit={submit}>
                      <div className="auth-field">
                        <label className="checkout-label" htmlFor="authEmail">Email</label>
                        <input
                          id="authEmail"
                          className="checkout-input"
                          type="email"
                          autoComplete="email"
                          value={form.email}
                          onChange={set('email')}
                          required
                        />
                      </div>
                      <button type="submit" className="btn-pay" disabled={busy}>
                        {busy ? 'Please wait…' : 'SEND RESET LINK'}
                      </button>
                      {error && <p className="auth-error">{error}</p>}
                      {success && <p className="auth-error" style={{ color: '#0b6e4f' }}>{success}</p>}
                    </form>
                    <p className="muted small" style={{ marginTop: 12 }}>
                      <button type="button" className="linklike" onClick={() => setMode('login')}>Back to sign in</button>
                    </p>
                  </>
                )}

                {mode === 'reset' && (
                  <>
                    <form onSubmit={submit}>
                      <div className="auth-field">
                        <label className="checkout-label" htmlFor="authResetToken">Reset token</label>
                        <input
                          id="authResetToken"
                          className="checkout-input"
                          value={form.resetToken || ''}
                          onChange={set('resetToken')}
                          required
                          placeholder="Paste the token from your email"
                        />
                      </div>
                      <div className="auth-field">
                        <label className="checkout-label" htmlFor="authPassword">
                          New password (min 6 characters)
                        </label>
                        <input
                          id="authPassword"
                          className="checkout-input"
                          type="password"
                          minLength={6}
                          value={form.password}
                          onChange={set('password')}
                          required
                        />
                      </div>
                      <button type="submit" className="btn-pay" disabled={busy}>
                        {busy ? 'Please wait…' : 'RESET PASSWORD'}
                      </button>
                      {error && <p className="auth-error">{error}</p>}
                      {success && <p className="auth-error" style={{ color: '#0b6e4f' }}>{success}</p>}
                    </form>
                    <p className="muted small" style={{ marginTop: 12 }}>
                      <button type="button" className="linklike" onClick={() => setMode('login')}>Back to sign in</button>
                    </p>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AuthModal;
