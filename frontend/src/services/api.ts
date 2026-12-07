export interface Category {
  id: string;
  name: string;
  description: string;
}

interface Health {
  status: string;
  service: string;
}

export interface Account {
  studentId: string;
  matricNumber: string;
  fullName: string;
  programme: string;
  yearOfStudy: number;
  available: boolean;
  demo: boolean;
  capabilityProfile: CapabilityProfile;
}

export interface CapabilityProfile {
  confirmed: boolean;
  source: 'PENDING' | 'AI_ESTIMATED' | 'MANUAL' | 'DEMO' | 'LEGACY';
  skillTags: string[];
  scores: { technical: number; academic: number; companion: number } | null;
  reasons: { technical: string; academic: string; companion: string };
  summary: string;
  lastUpdated: string | null;
}

export interface ProfileProposal {
  proposalId: string;
  createdAt: string;
  expiresAt: string;
  profile: CapabilityProfile;
}

export interface AiStatus {
  configured: boolean;
  minMeaningfulCharacters: number;
  maxCharacters: number;
}

export interface ManualAssessment {
  technicalLevel: number;
  academicLevel: number;
  companionLevel: number;
  skills: string;
}

export type ProfileDetails = Pick<Account, 'fullName' | 'programme' | 'yearOfStudy'>;
export type LoginInput = { matricNumber: string; password: string };
export type RegistrationInput = ProfileDetails & LoginInput & { passwordConfirmation: string };

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function isCategory(value: unknown): value is Category {
  return typeof value === 'object' && value !== null
    && 'id' in value && typeof value.id === 'string'
    && 'name' in value && typeof value.name === 'string'
    && 'description' in value && typeof value.description === 'string';
}

function isHealthy(value: unknown): value is Health {
  return typeof value === 'object' && value !== null
    && 'status' in value && value.status === 'ok'
    && 'service' in value && typeof value.service === 'string';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: object;
  token?: string;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  if (options.body) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: options.method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal ?? AbortSignal.timeout(10000),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the Java backend. Check that it is running and try again.');
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(response.status, 'Could not reach the Java backend. Check that it is running and try again.');
  }
  if (!response.ok) {
    const message = typeof data === 'object' && data !== null && 'error' in data && typeof data.error === 'string'
      ? data.error : 'The request could not be completed.';
    throw new ApiError(response.status, message);
  }
  return data as T;
}

export async function getBackendOverview(signal: AbortSignal) {
  const [health, categories] = await Promise.all([
    request<unknown>('health', { signal }),
    request<unknown>('categories', { signal }),
  ]);
  if (!isHealthy(health) || !Array.isArray(categories) || !categories.every(isCategory)) {
    throw new Error('Unexpected API response');
  }

  return { service: health.service, categories };
}

export const accountApi = {
  register: (body: RegistrationInput) => request<Account>('auth/register', { method: 'POST', body }),
  login: (body: LoginInput) => request<{ token: string; account: Account }>('auth/login', { method: 'POST', body }),
  logout: (token: string) => request<{ status: string }>('auth/logout', { method: 'POST', token }),
  me: (token: string) => request<Account>('auth/me', { token }),
  profile: (token: string) => request<Account>('profile', { token }),
  updateProfile: (token: string, body: Partial<ProfileDetails>) =>
    request<Account>('profile', { method: 'PATCH', token, body }),
  updateAvailability: (token: string, available: boolean) =>
    request<Account>('profile/availability', { method: 'PATCH', token, body: { available } }),
};

export const onboardingApi = {
  status: () => request<AiStatus>('ai/status'),
  analyze: (token: string, description: string) => request<ProfileProposal>('profile/analyze', {
    method: 'POST', token, body: { description }, signal: AbortSignal.timeout(25000),
  }),
  manual: (token: string, body: ManualAssessment) =>
    request<ProfileProposal>('profile/manual', { method: 'POST', token, body }),
  confirm: (token: string, proposalId: string) =>
    request<Account>('profile/confirm', { method: 'POST', token, body: { proposalId } }),
  discard: (token: string, proposalId: string) =>
    request<{ status: string }>('profile/discard', { method: 'POST', token, body: { proposalId } }),
};

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'The request could not be completed. Try again.';
}
