import type {EvidenceId} from '../../components/Code';

type Case = {
  name: string;
  trigger: string;
  result: string;
  source: EvidenceId;
  caught: EvidenceId;
  clip?: string;
};
export const cases: Case[] = [
  {name: 'InvalidInputException', trigger: 'Submit mismatched passwords', result: 'HTTP 400 · Passwords must match.', source: 'tailInvalid', caught: 'tailCatchInvalid', clip: 'invalid'},
  {name: 'AuthenticationException', trigger: 'Enter a wrong password', result: 'HTTP 401 · Invalid matric number or password.', source: 'tailAuth', caught: 'tailCatchAuth', clip: 'login-error'},
  {name: 'DuplicateRecordException', trigger: 'Register with an existing matric number', result: 'HTTP 409 · Existing registration preserved.', source: 'tailDuplicate', caught: 'tailCatchDuplicate', clip: 'duplicate'},
  {name: 'RecordNotFoundException', trigger: 'Open another student’s request', result: 'HTTP 404 · Request not found.', source: 'tailMissing', caught: 'tailCatchMissing', clip: 'missing'},
  {name: 'RepositoryFullException', trigger: 'Register beyond test capacity', result: 'HTTP 503 · The repository rejects the insert.', source: 'tailFull', caught: 'tailCatchFull'},
  {name: 'DataPersistenceException', trigger: 'Save to a blocked snapshot path', result: 'HTTP 500 · Prior account state preserved.', source: 'tailDisk', caught: 'tailCatchDisk'},
  {name: 'LifecycleException', trigger: 'Accept an expired invitation', result: 'HTTP 410 · The invitation stays expired.', source: 'tailExpired', caught: 'tailCatchExpired'},
  {name: 'ProfileProposalException', trigger: 'Confirm another student’s proposal', result: 'HTTP 404 · The proposal stays private.', source: 'tailProposal', caught: 'tailCatchProposal'},
  {name: 'AiException', trigger: 'Read malformed provider output', result: 'HTTP 502 · The confirmed profile stays saved.', source: 'tailAi', caught: 'tailCatchAi'},
  {name: 'RequestBodyException', trigger: 'Submit a body beyond the size limit', result: 'HTTP 413 · Java rejects the body.', source: 'tailBody', caught: 'tailCatchBody'},
  {name: 'ResponseTooLargeException', trigger: 'Fixture returns 65,537 bytes', result: 'Provider maps the async cause to INVALID_RESPONSE.', source: 'tailLarge', caught: 'tailConvert'},
];

export const exceptionGroups = [
  {label: 'User validation and authentication', caseIndexes: [0, 1, 2]},
  {label: 'Access control', caseIndexes: [3, 7]},
  {label: 'Application reliability and lifecycle', caseIndexes: [4, 5, 6]},
  {label: 'AI and API protection', caseIndexes: [8, 9, 10]},
];

export const storyCases = exceptionGroups.flatMap(({label, caseIndexes}) => caseIndexes.map((index) => ({
  ...cases[index],
  group: label,
  ...(index === 8 ? {source: 'storyAiInvalid' as const} : {}),
  owner: index === 9 ? 'AccountController' : index === 10 ? 'OpenAiProvider' : undefined,
})));
