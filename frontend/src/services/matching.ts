import { request } from './api';
import type { RequestStatus } from './lifecycle';

export type RequestCategory = 'TECHNICAL' | 'ACADEMIC' | 'COMPANION';
export type CompanionType = '' | 'HACKATHON_TEAM' | 'RIDE_SHARING';
export type Mode = '' | 'ANY' | 'IN_PERSON' | 'REMOTE';

export interface RequestDetails {
  category: RequestCategory;
  title: string;
  description: string;
  essentialSkills: string;
  preferredSkills: string;
  summary: string;
  academicTopic: string;
  computingRelated: boolean;
  companionType: CompanionType;
  eventName: string;
  role: string;
  mode: Mode;
  date: string;
  startTime: string;
  endTime: string;
  pickup: string;
  destination: string;
}

export interface MatchResult {
  id: string;
  matchedAt: string;
  policyVersion: string;
  eligibleCount: number;
  consideredCount: number;
  selectedCount: number;
  outcome: 'FULL' | 'PARTIAL' | 'NO_MATCH';
  fallbackUsed: boolean;
  tiers: ('PRIMARY' | 'FALLBACK')[];
  explanation: string;
}

export interface RequestBrief {
  id: string;
  title: string;
  category: RequestCategory;
  companionType: CompanionType;
  source: 'AI_ASSISTED' | 'MANUAL';
  status: RequestStatus;
  createdAt: string;
  match: MatchResult;
}

export interface SavedRequest extends RequestBrief {
  details: RequestDetails;
}

export interface RideDetails {
  date: string;
  startTime: string;
  endTime: string;
  pickup: string;
  destination: string;
}

export interface Collaboration {
  hackathon: { date: string; role: string; mode: Mode } | null;
  ride: RideDetails | null;
}

export type MeetingArea = { id: string; label: string };

export const categoryLabels: Record<RequestCategory, string> = {
  TECHNICAL: 'Technical',
  ACADEMIC: 'Academic',
  COMPANION: 'Campus Companion',
};

export const emptyRide: RideDetails = { date: '', startTime: '', endTime: '', pickup: '', destination: '' };

export const defaultRequest: RequestDetails = {
  category: 'TECHNICAL', title: '', description: '', essentialSkills: '', preferredSkills: '', summary: '',
  academicTopic: '', computingRelated: false, companionType: '', eventName: '', role: '', mode: 'ANY', ...emptyRide,
};

export const matchingApi = {
  options: () => request<{ meetingAreas: MeetingArea[]; maxDescription: number }>('requests/options'),
  classify: (token: string, description: string) =>
    request<{ draftId: string; expiresAt: string; details: RequestDetails }>('requests/classify', {
      method: 'POST', token, body: { description }, signal: AbortSignal.timeout(25000),
    }),
  submit: (token: string, submissionId: string, draftId: string, details: RequestDetails) =>
    request<SavedRequest>('requests', { method: 'POST', token, body: { submissionId, draftId, details } }),
  list: (token: string) => request<RequestBrief[]>('requests', { token }),
  detail: (token: string, id: string) => request<SavedRequest>(`requests/${encodeURIComponent(id)}`, { token }),
  collaboration: (token: string) => request<Collaboration>('profile/collaboration', { token }),
  saveCollaboration: (token: string, body: Collaboration) =>
    request<Collaboration>('profile/collaboration', { method: 'PATCH', token, body }),
};
