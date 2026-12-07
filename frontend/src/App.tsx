import { useCallback, useEffect, useState } from 'react';
import { FoundationPage } from './pages/FoundationPage';
import { LoginPage, RegistrationPage } from './pages/AccountForms';
import { StudentHome, StudentProfile } from './pages/StudentPages';
import { OnboardingPage } from './pages/OnboardingPage';
import { FindHelpPage } from './pages/FindHelpPage';
import { RequestDetailPage, SavedRequestsPage } from './pages/SavedRequestsPage';
import { CollaborationPage } from './pages/CollaborationPage';
import { ConnectionsPage } from './pages/ConnectionsPage';
import { ContributionsPage, InvitationsPage } from './pages/InvitationsPage';
import { useAuth } from './services/auth';
import { errorMessage } from './services/api';
import { lifecycleApi, type Inbox } from './services/lifecycle';
import { useVisiblePolling } from './services/useVisiblePolling';

function currentRoute() { return window.location.hash.slice(1); }
function go(page: string) { window.location.hash = page; }

export function App() {
  const [route, setRoute] = useState(currentRoute);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { state, logout, verify, switchAccount, authorized } = useAuth();
  const viewer = state.status === 'signedIn' ? state.account.studentId : null;
  const showInbox = route === 'invitations';
  const [notifications, setNotifications] = useState<{
    owner: string; count: number; inbox: Inbox | null; error: string;
  } | null>(null);
  const loadNotifications = useCallback(async () => {
    if (!viewer) return;
    try {
      if (showInbox) {
        const inbox = await authorized(lifecycleApi.inbox);
        setNotifications({ owner: viewer, count: inbox.unreadCount, inbox, error: '' });
      } else {
        const { unreadCount } = await authorized(lifecycleApi.unread);
        setNotifications((previous) => ({ owner: viewer, count: unreadCount,
          inbox: previous?.owner === viewer ? previous.inbox : null, error: '' }));
      }
    } catch (failure) {
      if (showInbox) setNotifications((previous) => ({ owner: viewer,
        count: previous?.owner === viewer ? previous.count : 0,
        inbox: previous?.owner === viewer ? previous.inbox : null, error: errorMessage(failure) }));
    }
  }, [authorized, showInbox, viewer]);
  const refreshInbox = useVisiblePolling(loadNotifications, viewer !== null && route !== 'diagnostics');
  const inbox = notifications?.owner === viewer ? notifications : null;

  useEffect(() => {
    function updateRoute() { setRoute(currentRoute()); }
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
      go('login');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  function switchTabAccount() {
    setError('');
    switchAccount();
    go('login');
  }

  if (route === 'diagnostics') return <FoundationPage />;

  return (
    <main className="account-shell">
      <header>
        <h1>Retriever</h1>
        <p>Campus peer support at Universiti Malaya</p>
      </header>

      {state.status === 'verifying' && <p role="status">Verifying your session…</p>}

      {state.status === 'unavailable' && <section aria-labelledby="session-heading">
        <h2 id="session-heading">Session verification</h2>
        <p role="alert" className="error">{state.message}</p>
        <div className="actions">
          <button onClick={() => void verify()}>Retry connection</button>
          <button className="secondary" onClick={switchTabAccount}>Switch account in this tab</button>
        </div>
      </section>}

      {state.status === 'signedOut' && (route === 'register'
        ? <RegistrationPage onRegistered={() => { setRegistered(true); go('login'); }} />
        : <LoginPage notice={state.notice ?? (registered ? 'Account created. Sign in to continue.' : undefined)}
            onLogin={() => { setRegistered(false); go('home'); }} />)}

      {state.status === 'signedIn' && <>
        <nav className="account-nav" aria-label="Account">
          <a href="#home" aria-current={route === '' || route === 'home' ? 'page' : undefined}>Home</a>
          <a href="#find-help" aria-current={route === 'find-help' ? 'page' : undefined}>Find help</a>
          <a href="#requests" aria-current={route === 'requests' ? 'page' : undefined}>My requests</a>
          <a href="#invitations" aria-label="Invitations" aria-current={showInbox ? 'page' : undefined}
            aria-describedby={inbox && inbox.count > 0 ? 'unread-invitations' : undefined}>Invitations
            {inbox && inbox.count > 0 && <span id="unread-invitations" aria-label={`${inbox.count} unread invitations`} className="invitation-count">{inbox.count}</span>}
          </a>
          <a href="#contributions" aria-current={route === 'contributions' ? 'page' : undefined}>My contributions</a>
          <a href="#connections" aria-current={route === 'connections' ? 'page' : undefined}>Connections</a>
          <a href="#profile" aria-current={route === 'profile' ? 'page' : undefined}>Profile</a>
          <a href="#collaboration" aria-current={route === 'collaboration' ? 'page' : undefined}>Collaboration</a>
          <button className="secondary" onClick={switchTabAccount} disabled={busy}>Switch account in this tab</button>
          <button className="secondary" onClick={() => void signOut()} disabled={busy}>{busy ? 'Signing out…' : 'Log out'}</button>
        </nav>
        {error && <p className="error" role="alert">{error}</p>}
        {route === 'profile' && <StudentProfile />}
        {route === 'onboarding' && <OnboardingPage onConfirmed={() => go('profile')} />}
        {route === 'find-help' && <FindHelpPage onSaved={(id) => go(`request/${id}`)} />}
        {route === 'requests' && <SavedRequestsPage />}
        {route.startsWith('request/') && <RequestDetailPage key={route} id={route.slice('request/'.length)} />}
        {route === 'collaboration' && <CollaborationPage />}
        {showInbox && <InvitationsPage inbox={inbox?.inbox ?? null} error={inbox?.error ?? ''} refresh={() => refreshInbox(true)} />}
        {route === 'contributions' && <ContributionsPage />}
        {route === 'connections' && <ConnectionsPage />}
        {!['profile', 'onboarding', 'find-help', 'requests', 'collaboration', 'invitations', 'contributions', 'connections'].includes(route)
          && !route.startsWith('request/') && <StudentHome account={state.account} />}
      </>}

      <footer><a href="#diagnostics">Backend diagnostics</a></footer>
    </main>
  );
}
