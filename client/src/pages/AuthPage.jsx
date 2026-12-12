import { useState } from 'react';
import { Link } from 'react-router';

// One form for both Log in and Register
export default function AuthPage({ mode, auth }) {
  const registering = mode === 'register';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.target));
    setBusy(true);
    setError('');
    try {
      await (registering ? auth.register(details) : auth.login(details));
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form className="card" onSubmit={submit}>
        <p className="brand">📄 DocAssist</p>
        <h1>{registering ? 'Create your account' : 'Log in'}</h1>
        {(error || auth.problem) && <p className="error" role="alert">{error || auth.problem}</p>}

        {registering && (
          <label>Name<input name="name" type="text" autoComplete="name" required maxLength={60} /></label>
        )}
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={200} /></label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            required
            minLength={registering ? 8 : 1}
            maxLength={100}
          />
        </label>
        {registering && <p className="hint">At least 8 characters.</p>}

        <button type="submit" disabled={busy}>{busy ? 'Please wait...' : registering ? 'Register' : 'Log in'}</button>
        <p className="hint">
          {registering
            ? <>Already registered? <Link to="/login">Log in</Link></>
            : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </form>
    </main>
  );
}
