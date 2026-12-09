import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { RegistrationPage } from '../pages/AccountForms';
import { CollaborationPage } from '../pages/CollaborationPage';
import { ConnectionsPage } from '../pages/ConnectionsPage';
import { ChatPanel } from './Chat';
import { ContributionsPage } from '../pages/InvitationsPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { StudentProfile } from '../pages/StudentPages';
import { errorMessage, type Account } from '../services/api';
import { useAuth } from '../services/auth';
import { lifecycleApi, type Inbox } from '../services/lifecycle';
import { useVisiblePolling } from '../services/useVisiblePolling';
import { ForYou } from './ForYou';
import { Home } from './Home';
import { Me } from './Me';
import { RequestView } from './RequestView';
import { Umi } from './mascot/Mascot';
import { Back, go, initials, Navigation } from './ui';

function getRoute() {
  return window.location.hash.replace(/^#\/?/u, '') || 'home';
}

export function UmateApp() {
  const { state, verify, switchAccount } = useAuth();
  const [route, setRoute] = useState(getRoute);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    function updateRoute() {
      setRoute(getRoute());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  if (state.status === 'signedIn') {
    return <StudentApp key={state.account.studentId} account={state.account} route={route} />;
  }

  return <>
    <header className="topbar"><a className="logo" href="#/home">UMate</a></header>
    <main id="app">
      {state.status === 'verifying' && <p role="status">Verifying your session…</p>}
      {state.status === 'unavailable' && <section className="account-panel narrow-view">
        <h1 className="section-title">Session verification</h1>
        <p className="err" role="alert">{state.message}</p>
        <div className="actions">
          <button className="btn" onClick={() => void verify()}>Retry connection</button>
          <button className="btn-sec" onClick={() => { switchAccount(); go('login'); }}>Switch account in this tab</button>
        </div>
      </section>}
      {state.status === 'signedOut' && (route === 'register'
        ? <div className="auth-view"><RegistrationPage onRegistered={() => { setRegistered(true); go('login'); }} /></div>
        : <Login notice={state.notice ?? (registered ? 'Account created. Sign in to continue.' : undefined)}
            onLogin={() => { setRegistered(false); go('home'); }} />)}
    </main>
  </>;
}

/* Demo shortcut, only in `npm run dev`. The password is the public demo one from the README and is not in production builds. */
const DEMO_PASSWORD = 'RetrieverDemo!25';
const DEMO_ACCOUNTS: [string, string][] = [['DEMO-101', 'Requester'], ['DEMO-102', 'Helper A'], ['DEMO-105', 'Aira Lin'], ['DEMO-112', 'Iman Lee']];

function useDemoLogin(after?: () => void) {
  const { login } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signInAs(matricNumber: string) {
    setBusy(true);
    setError('');
    try {
      await login({ matricNumber, password: DEMO_PASSWORD });
      after?.();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return { signInAs, error, busy };
}

function DemoLogin({ onLogin }: { onLogin: () => void }) {
  const { signInAs, error, busy } = useDemoLogin(onLogin);
  return <div className="demo-login">
    <p className="xs muted">Demo: sign in straight away as</p>
    <div className="tags">{DEMO_ACCOUNTS.map(([matric, label]) =>
      <button key={matric} type="button" className="tag" disabled={busy} onClick={() => void signInAs(matric)}>{label}</button>)}</div>
    {error && <p className="err" role="alert">{error}</p>}
  </div>;
}

function DemoSwitch({ current }: { current: string }) {
  const { signInAs, busy } = useDemoLogin(() => go('home'));
  return <select className="demo-switch" aria-label="Switch demo account" disabled={busy} value=""
    onChange={(event) => { if (event.target.value) void signInAs(event.target.value); }}>
    <option value="">Switch to…</option>
    {DEMO_ACCOUNTS.filter(([matric]) => matric !== current).map(([matric, label]) => <option key={matric} value={matric}>{label}</option>)}
  </select>;
}

function Login({ notice, onLogin }: { notice?: string; onLogin: () => void }) {
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await login({ matricNumber: String(fields.get('matricNumber')), password: String(fields.get('password')) });
      onLogin();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="auth-view" aria-labelledby="login-title">
    <div className="auth-intro">
      <Umi width={110} />
      <h1 id="login-title" className="display">Find someone who's been there.</h1>
      <p className="muted">For FSKTM students</p>
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    <form className="auth-fields" onSubmit={submit}>
      <label className="lbl">Matric number
        <input className="field" name="matricNumber" autoComplete="username" required placeholder="Your matric number" />
      </label>
      <label className="lbl">Password
        <input className="field" name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn block" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
    </form>
    <div className="auth-links"><a className="tag" href="#/register">Create an account</a></div>
    {import.meta.env.DEV && <DemoLogin onLogin={onLogin} />}
  </section>;
}

function MeSubpage({ children }: { children: ReactNode }) {
  return <div className="narrow-view"><Back to="me">Me</Back>{children}</div>;
}

function StudentApp({ account, route }: { account: Account; route: string }) {
  const { authorized, logout, switchAccount } = useAuth();
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [inboxError, setInboxError] = useState('');
  const loadInbox = useCallback(async () => {
    try {
      setInbox(await authorized(lifecycleApi.inbox));
      setInboxError('');
    } catch (failure) {
      setInboxError(errorMessage(failure));
    }
  }, [authorized]);
  const poll = useVisiblePolling(loadInbox);
  const refresh = useCallback(() => poll(true), [poll]);

  async function signOut() {
    setError('');
    setSigningOut(true);
    try {
      await logout();
      go('login');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSigningOut(false);
    }
  }

  const [page, id] = route.split('/');
  const accountPages = ['me', 'profile', 'collaboration', 'connections', 'contributions', 'onboarding'];
  const active = accountPages.includes(page) ? 'me' : page === 'foryou' ? 'foryou' : 'home';
  let content: ReactNode;
  switch (page) {
    case 'foryou':
      content = <ForYou key={route} inbox={inbox} error={inboxError} refresh={refresh} initialSelection={id} />;
      break;
    case 'request':
    case 'team':
      content = id ? <RequestView id={id} key={id} /> : <p role="alert">Request not found.</p>;
      break;
    case 'me':
      content = <Me account={account} onLogout={() => void signOut()} signingOut={signingOut} />;
      break;
    case 'profile':
      content = <MeSubpage><StudentProfile /></MeSubpage>;
      break;
    case 'onboarding':
      content = <MeSubpage><OnboardingPage onConfirmed={() => go('me')} /></MeSubpage>;
      break;
    case 'collaboration':
      content = <MeSubpage><CollaborationPage hideRide /></MeSubpage>;
      break;
    case 'connections':
      content = <MeSubpage><ConnectionsPage renderExtra={(item) => <ChatPanel thread={`connection:${item.id}`} name={item.peerName} />} /></MeSubpage>;
      break;
    case 'contributions':
      content = <MeSubpage><ContributionsPage /></MeSubpage>;
      break;
    default:
      content = <Home account={account} inbox={inbox} inboxError={inboxError} />;
  }

  return <>
    <header className="topbar">
      <div className="topbar-start">
        <a className="logo" href="#/home">UMate</a>
        <Navigation active={active} unread={inbox?.unreadCount} />
      </div>
      <div className="topbar-end">
        {import.meta.env.DEV && <DemoSwitch current={account.studentId} />}
        <button className="tab-switch" disabled={signingOut} onClick={() => { switchAccount(); go('login'); }}>
          Switch account in this tab
        </button>
        <a className="avatar me-btn" href="#/me" aria-label="Your profile">{initials(account.fullName)}</a>
      </div>
    </header>
    <main id="app">{error && <p role="alert" className="err">{error}</p>}{content}</main>
    <Navigation active={active} unread={inbox?.unreadCount} mobile />
  </>;
}
