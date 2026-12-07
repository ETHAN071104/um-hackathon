import { useState, type FormEvent } from 'react';
import { accountApi, errorMessage } from '../services/api';
import { useAuth } from '../services/auth';

export function LoginPage({ notice, onLogin }: { notice?: string; onLogin: () => void }) {
  const { login } = useAuth();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    try {
      await login({ matricNumber: String(data.get('matricNumber')), password: String(data.get('password')) });
      onLogin();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-panel" aria-labelledby="login-heading">
      <h2 id="login-heading">Sign in</h2>
      {notice && <p role="status" className="notice">{notice}</p>}
      <form className="account-form" onSubmit={submit}>
        <label htmlFor="login-matric">Matric number</label>
        <input id="login-matric" name="matricNumber" autoComplete="username" required />
        <label htmlFor="login-password">Password</label>
        <div className="input-action">
          <input id="login-password" name="password" type={visible ? 'text' : 'password'}
            autoComplete="current-password" required />
          <button className="secondary" type="button" onClick={() => setVisible(!visible)}
            aria-controls="login-password">{visible ? 'Hide password' : 'Show password'}</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="form-navigation">New to Retriever? <a href="#register">Create an account</a></p>
    </section>
  );
}

export function RegistrationPage({ onRegistered }: { onRegistered: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    try {
      await accountApi.register({ fullName: String(data.get('fullName')), matricNumber: String(data.get('matricNumber')),
        programme: String(data.get('programme')), yearOfStudy: Number(data.get('yearOfStudy')),
        password: String(data.get('password')), passwordConfirmation: String(data.get('passwordConfirmation')) });
      onRegistered();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-panel" aria-labelledby="register-heading">
      <h2 id="register-heading">Create an account</h2>
      <form className="account-form" onSubmit={submit}>
        <label htmlFor="register-name">Full name</label>
        <input id="register-name" name="fullName" autoComplete="name" required />
        <label htmlFor="register-matric">Matric number</label>
        <input id="register-matric" name="matricNumber" autoComplete="username" required />
        <label htmlFor="register-programme">Programme</label>
        <input id="register-programme" name="programme" required />
        <label htmlFor="register-year">Year of study</label>
        <input id="register-year" name="yearOfStudy" type="number" min="1" max="7" step="1" required />
        <label htmlFor="register-password">Password</label>
        <input id="register-password" name="password" type="password" autoComplete="new-password"
          aria-describedby="password-note" required />
        <p id="password-note" className="field-note">Use at least eight characters.</p>
        <label htmlFor="register-confirmation">Confirm password</label>
        <input id="register-confirmation" name="passwordConfirmation" type="password" autoComplete="new-password" required />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="form-navigation">Already registered? <a href="#login">Sign in</a></p>
    </section>
  );
}
