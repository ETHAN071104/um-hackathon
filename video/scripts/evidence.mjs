import {readFileSync, writeFileSync, copyFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = new URL('../../', import.meta.url);
const video = new URL('../', import.meta.url);
const sources = {
  wiring: ['backend/src/controller/ApiController.java', [45, 50]],
  matchCommit: ['backend/src/service/RequestService.java', [67, 73]],
  commit: ['backend/src/service/RequestService.java', [73, 79]],
  studentState: ['backend/src/model/Student.java', [6, 13]],
  studentValidate: ['backend/src/model/Student.java', [38, 46]],
  studentAccess: ['backend/src/model/Student.java', [54, 60], [65, 69]],
  parent: ['backend/src/model/HelpRequest.java', [9, 17], [20, 25]],
  factory: ['backend/src/model/HelpRequest.java', [34, 38]],
  technicalCtor: ['backend/src/model/TechnicalRequest.java', [6, 10]],
  overrides: ['backend/src/model/TechnicalRequest.java', [12, 16]],
  abstractContract: ['backend/src/model/HelpRequest.java', [90, 91]],
  abstractMethods: ['backend/src/model/HelpRequest.java', [86, 91]],
  dispatch: ['backend/src/service/MatchingEngine.java', [68, 73]],
  technical: ['backend/src/model/TechnicalRequest.java', [15, 21]],
  academic: ['backend/src/model/AcademicRequest.java', [15, 22]],
  companion: ['backend/src/model/CompanionRequest.java', [27, 36]],
  studentArray: ['backend/src/repository/StudentRepository.java', [12, 20]],
  studentInsert: ['backend/src/repository/StudentRepository.java', [30, 35], [53, 55]],
  studentIterate: ['backend/src/repository/StudentRepository.java', [81, 86]],
  requestArray: ['backend/src/repository/RequestRepository.java', [18, 25], [65, 69]],
  sessionArray: ['backend/src/repository/SessionRepository.java', [14, 15], [71, 75]],
  throwInput: ['backend/src/model/Student.java', [39, 41]],
  catchInput: ['backend/src/controller/ApiController.java', [59, 69]],
  snapshot: ['backend/src/repository/SnapshotFile.java', [24, 26], [48, 57]],
  load: ['backend/src/Main.java', [45, 56]],
  policy: ['backend/src/model/MatchingPolicy.java', [7, 13]],
  relevantSkills: ['backend/src/model/HelpRequest.java', [93, 97]],
  tiers: ['backend/src/service/MatchingEngine.java', [53, 57], [60, 65]],
  ties: ['backend/src/service/MatchingEngine.java', [78, 81], [85, 98]],
  shuffle: ['backend/src/service/MatchingEngine.java', [125, 132]],
  pick: ['backend/src/service/MatchingEngine.java', [95, 99]],
  provider: ['backend/src/service/ai/OpenAiProvider.java', [58, 59], [61, 68], [87, 89]],
  prompts: ['backend/src/service/ai/OpenAiProvider.java', [43, 56]],
  aiValidate: ['backend/src/service/OnboardingService.java', [70, 76]],
  frontend: ['frontend/src/services/api.ts', [84, 96], [98, 101]],
  endpoint: ['backend/src/controller/RequestController.java', [65, 66], [71, 76]],
  guiUpdate: ['frontend/src/pages/FindHelpPage.tsx', [73, 83]],
  featureClient: ['frontend/src/services/matching.ts', [90, 91]],
  featureStudent: ['backend/src/model/Student.java', [9, 13], [39, 41], [65, 69]],
  featureProfile: ['backend/src/model/CapabilityProfile.java', [45, 50], [94, 98]],
  featureStudentArray: ['backend/src/repository/StudentRepository.java', [12, 13]],
  featureRequestArray: ['backend/src/repository/RequestRepository.java', [18, 20]],
  featureApi: ['backend/src/controller/RequestController.java', [72, 76]],
  featureCategoryDispatch: ['backend/src/service/MatchingEngine.java', [72, 73]],
  featureAcademicRule: ['backend/src/model/AcademicRequest.java', [18, 21]],
  featureCommit: ['backend/src/service/RequestService.java', [74, 77]],
  featureSnapshot: ['backend/src/repository/SnapshotFile.java', [25, 25], [53, 54], [56, 56]],
  featureRequestValidation: ['backend/src/model/RequestForm.java', [12, 16]],
  proofRequestService: ['backend/src/service/RequestService.java', [55, 55], [67, 67], [69, 69], [71, 73], [76, 77]],
  naturalSummaryValidation: ['backend/src/service/RequestSummaryService.java', [104, 104], [109, 109]],
  naturalRestart: ['backend/src/service/RequestService.java', [47, 47]],
  tailInvalid: ['backend/src/service/AccountService.java', [39, 39]],
  tailAuth: ['backend/src/service/AccountService.java', [99, 99]],
  tailDuplicate: ['backend/src/service/AccountService.java', [79, 79]],
  tailMissing: ['backend/src/repository/RequestRepository.java', [124, 124]],
  tailFull: ['backend/src/repository/StudentRepository.java', [31, 31]],
  tailDisk: ['backend/src/repository/SnapshotFile.java', [65, 65]],
  tailExpired: ['backend/src/model/Invitation.java', [30, 30]],
  tailProposal: ['backend/src/service/OnboardingService.java', [118, 119]],
  tailAi: ['backend/src/service/ai/OpenAiProvider.java', [102, 102]],
  storyAiInvalid: ['backend/src/service/ai/AiProfileOutput.java', [35, 36], [40, 41]],
  tailBody: ['backend/src/controller/AccountController.java', [110, 110]],
  tailLarge: ['backend/src/service/ai/OpenAiProvider.java', [132, 132]],
  tailConvert: ['backend/src/service/ai/OpenAiProvider.java', [76, 79]],
  tailCatchInvalid: ['backend/src/controller/ApiController.java', [62, 63]],
  tailCatchAuth: ['backend/src/controller/ApiController.java', [59, 61]],
  tailCatchDuplicate: ['backend/src/controller/ApiController.java', [64, 65]],
  tailCatchMissing: ['backend/src/controller/ApiController.java', [68, 69]],
  tailCatchFull: ['backend/src/controller/ApiController.java', [70, 71]],
  tailCatchDisk: ['backend/src/controller/ApiController.java', [89, 91]],
  tailCatchExpired: ['backend/src/controller/ApiController.java', [66, 67]],
  tailCatchProposal: ['backend/src/controller/ApiController.java', [80, 84]],
  tailCatchAi: ['backend/src/controller/ApiController.java', [72, 76]],
  tailCatchBody: ['backend/src/controller/ApiController.java', [87, 88]],
};
const evidence = Object.fromEntries(Object.entries(sources).map(([id, [path, ...ranges]]) => {
  const lines = readFileSync(new URL(path, root), 'utf8').split(/\r?\n/);
  const selected = ranges.flatMap(([start, end]) => {
    if (end > lines.length) throw new Error(`Stale source range for ${id}`);
    return lines.slice(start - 1, end).map((source, index) => ({number: start + index, source}));
  });
  return [id, {path, ranges, lines: selected}];
}));
writeFileSync(new URL('src/timeline/evidence.json', video), JSON.stringify(evidence, null, 2) + '\n');
const assets = {
  'mascot.jpg': 'frontend/src/umate/mascot.jpg',
  'archived-match.png': 'docs/phase-7-evidence/08-matching-result.png',
  'feature-home.png': 'docs/phase-7-evidence/01-home.png',
  'feature-home-mobile.png': 'docs/phase-7-evidence/mobile-home.png',
  'feature-profile.png': 'docs/phase-6-visual-after/umate-me-after-desktop.png',
  'feature-composer.png': 'docs/phase-7-evidence/06-request-composer.png',
  'feature-wisdom.png': 'docs/phase-7-evidence/11-live-collective-wisdom.png',
  'feature-review.png': 'docs/phase-7-evidence/07-request-review.png',
};
mkdirSync(new URL('public/assets/', video), {recursive: true});
for (const [target, path] of Object.entries(assets)) {
  copyFileSync(new URL(path, root), new URL(`public/assets/${target}`, video));
}
const css = readFileSync(new URL('frontend/src/umate/umate.css', root), 'utf8');
const tokens = css.match(/:root\s*\{[^}]+\}/)?.[0];
if (!tokens) throw new Error('Missing UMate :root design tokens');
writeFileSync(new URL('src/theme/website-tokens.css', video), tokens + '\n');
console.log(`Extracted ${Object.keys(evidence).length} excerpts and original assets into ${fileURLToPath(video)}`);
