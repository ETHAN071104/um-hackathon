import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { accountApi, onboardingApi, ApiError, errorMessage, type Account, type LoginInput, type ManualAssessment,
  type ProfileDetails, type ProfileProposal } from './api';

const STORAGE_KEY = 'retriever.session';

type AuthState =
  | { status: 'verifying' }
  | { status: 'unavailable'; message: string }
  | { status: 'signedOut'; notice?: string }
  | { status: 'signedIn'; account: Account };

interface AuthContextValue {
  authorized: <T>(operation: (token: string) => Promise<T>) => Promise<T>;
  state: AuthState;
  login: (input: LoginInput) => Promise<void>;
  logout: () => Promise<void>;
  switchAccount: () => void;
  verify: () => Promise<void>;
  loadProfile: () => Promise<Account>;
  updateProfile: (profile: Partial<ProfileDetails>) => Promise<Account>;
  updateAvailability: (available: boolean) => Promise<Account>;
  analyzeProfile: (description: string) => Promise<ProfileProposal>;
  proposeManualProfile: (assessment: ManualAssessment) => Promise<ProfileProposal>;
  confirmProfile: (proposalId: string) => Promise<Account>;
  discardProfile: (proposalId: string) => Promise<{ status: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialToken] = useState(() => sessionStorage.getItem(STORAGE_KEY));
  const token = useRef(initialToken);
  const [state, setState] = useState<AuthState>({ status: initialToken ? 'verifying' : 'signedOut' });

  const clearSession = useCallback((notice?: string) => {
    token.current = null;
    sessionStorage.removeItem(STORAGE_KEY);
    setState({ status: 'signedOut', notice });
  }, []);

  const authorized = useCallback(async <T,>(operation: (value: string) => Promise<T>): Promise<T> => {
    const current = token.current;
    if (!current) throw new ApiError(401, 'Sign in to continue.');
    try {
      const result = await operation(current);
      if (token.current !== current) throw new ApiError(401, 'Sign in to continue.');
      return result;
    } catch (error) {
      if (token.current === current && error instanceof ApiError && error.status === 401) {
        clearSession('Your session ended. Sign in again.');
      }
      throw error;
    }
  }, [clearSession]);

  const verify = useCallback(async () => {
    const current = token.current;
    if (!current) return;
    setState({ status: 'verifying' });
    try {
      const account = await authorized(accountApi.me);
      if (token.current === current) setState({ status: 'signedIn', account });
    } catch (error) {
      if (token.current === current) setState({ status: 'unavailable', message: errorMessage(error) });
    }
  }, [authorized]);

  useEffect(() => { void verify(); }, [verify]);

  async function login(input: LoginInput) {
    const result = await accountApi.login(input);
    sessionStorage.setItem(STORAGE_KEY, result.token);
    token.current = result.token;
    setState({ status: 'signedIn', account: result.account });
  }

  async function logout() {
    const current = token.current;
    try {
      await authorized(accountApi.logout);
      if (token.current === current) clearSession();
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
    }
  }

  const loadProfile = useCallback(async () => {
    const account = await authorized(accountApi.profile);
    setState({ status: 'signedIn', account });
    return account;
  }, [authorized]);

  async function updateProfile(profile: Partial<ProfileDetails>) {
    const account = await authorized((value) => accountApi.updateProfile(value, profile));
    setState({ status: 'signedIn', account });
    return account;
  }

  async function updateAvailability(available: boolean) {
    const account = await authorized((value) => accountApi.updateAvailability(value, available));
    setState({ status: 'signedIn', account });
    return account;
  }

  async function confirmProfile(proposalId: string) {
    const account = await authorized((value) => onboardingApi.confirm(value, proposalId));
    setState({ status: 'signedIn', account });
    return account;
  }

  return (
    <AuthContext.Provider value={{ authorized, state, login, logout, switchAccount: () => clearSession(), verify,
      loadProfile, updateProfile, updateAvailability,
      analyzeProfile: (description) => authorized((value) => onboardingApi.analyze(value, description)),
      proposeManualProfile: (assessment) => authorized((value) => onboardingApi.manual(value, assessment)),
      confirmProfile,
      discardProfile: (proposalId) => authorized((value) => onboardingApi.discard(value, proposalId)) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider is required');
  return auth;
}
