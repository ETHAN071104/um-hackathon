import { request } from './api';

export type RequestStatus = 'OPEN' | 'MATCHED' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED' | 'EXPIRED';
export const requestStatusLabels: Record<RequestStatus, string> = {
  OPEN: 'Open', MATCHED: 'Matched', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved',
  CANCELLED: 'Closed without resolution', EXPIRED: 'Expired',
};
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'RESPONDED' | 'EXPIRED'
  | 'CANCELLED' | 'WITHDRAWN' | 'CONNECTED';
export type InvitationAction = 'read' | 'accept' | 'decline' | 'withdraw';

export interface StudentResponse {
  id: string;
  content: string;
  createdAt: string;
}
export interface Invitation {
  id: string;
  requestId: string;
  title: string;
  category: 'TECHNICAL' | 'ACADEMIC' | 'COMPANION';
  companionType: '' | 'HACKATHON_TEAM' | 'RIDE_SHARING';
  description: string;
  requirements: {
    essentialSkills: string; preferredSkills: string; academicTopic: string; eventName: string;
    role: string; mode: string; date: string; pickup: string; destination: string; startTime: string; endTime: string;
  };
  createdAt: string;
  expiresAt: string;
  status: InvitationStatus;
  requestStatus: RequestStatus;
  readAt: string | null;
  response: StudentResponse | null;
}

export interface Inbox {
  unreadCount: number;
  invitations: Invitation[];
}

export interface RequestSummary {
  id: string;
  generatedAt: string;
  source: 'AI';
  sourceResponseCount: number;
  sourceResponseIds: string[];
  outdated: boolean;
  content: {
    title: string;
    overview: string;
    keyPoints: string[];
    actionSteps: string[];
    differences: string[];
    limitations: string[];
  };
}

export interface RequestLifecycle {
  status: RequestStatus;
  activated: boolean;
  invitationCount: number;
  acceptedCount: number;
  pendingCount: number;
  declinedCount: number;
  expiredCount: number;
  inactiveCount: number;
  responseCount: number;
  connectionCount: number;
  replacementSlots: number;
  interests: { invitationId: string; label: string }[];
  responses: (StudentResponse & { reference: string })[];
  summary: RequestSummary | null;
}

export interface Connection {
  id: string;
  requestId: string;
  title: string;
  peerName: string;
  companionType: 'HACKATHON_TEAM' | 'RIDE_SHARING';
  status: 'CONFIRMED';
  date: string;
  createdAt: string;
  eventName: string;
  role: string;
  sharedSkills: string[];
  pickup: string;
  destination: string;
  startTime: string;
  endTime: string;
}

export const closed = (status: RequestStatus) => status === 'RESOLVED' || status === 'CANCELLED' || status === 'EXPIRED';
const invitePath = (id: string, action: string) => `invitations/${encodeURIComponent(id)}/${action}`;
const lifecyclePath = (id: string, action: string) => `requests/${encodeURIComponent(id)}/${action}`;

export const lifecycleApi = {
  inbox: (token: string) => request<Inbox>('invitations', { token }),
  unread: (token: string) => request<{ unreadCount: number }>('invitations/unread-count', { token }),
  contributions: (token: string) => request<Inbox>('contributions', { token }),
  invitationAction: (token: string, id: string, action: InvitationAction) =>
    request<Invitation>(invitePath(id, action), { token, method: 'POST' }),
  respond: (token: string, id: string, content: string) =>
    request<StudentResponse>(invitePath(id, 'response'), { token, method: 'POST', body: { content } }),
  owner: (token: string, id: string) => request<RequestLifecycle>(lifecyclePath(id, 'lifecycle'), { token }),
  matchMore: (token: string, id: string, action: 'invite' | 'rematch') =>
    request<{ added: number }>(lifecyclePath(id, action), { token, method: 'POST' }),
  summarize: (token: string, id: string) =>
    request<RequestSummary>(lifecyclePath(id, 'summary'), { token, method: 'POST', signal: AbortSignal.timeout(25000) }),
  close: (token: string, id: string, action: 'resolve' | 'cancel') =>
    request<RequestLifecycle>(lifecyclePath(id, action), { token, method: 'POST' }),
  connect: (token: string, id: string, invitationId: string) =>
    request<Connection>(lifecyclePath(id, 'connections'), { token, method: 'POST', body: { invitationId } }),
  connections: (token: string) => request<Connection[]>('connections', { token }),
};
