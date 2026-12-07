# Feature-driven English narration

Cue times are relative to the 2:25 technical cut. Add 0:30 to locate a cue in the master storyboard. Speaker labels are production slots for the team.

## T01 · How UMate works

0:00.00–0:15.00 · [System overview]

- 0:00.25 · We built UMate to help students find classmates with relevant experience.
- 0:04.75 · React handles the screens. Our Java backend validates requests and manages student records.
- 0:09.45 · RequestService coordinates the submission. MatchingEngine chooses helpers, and Java saves the result.

## T02 · Managing student information

0:15.00–0:40.00 · [Student profile presenter]

- 0:15.25 · When students edit their profiles, the matching system needs consistent information.
- 0:19.48 · We encapsulated student details in private fields. An edit creates a new, validated Student.
- 0:24.48 · CapabilityProfile checks scores and skills so matching can use a consistent record.
- 0:29.42 · We use plain arrays instead of ArrayList. Each insert advances the active record count.
- 0:35.10 · Lookups scan occupied slots. Capacity checks reject excess records before a write.

## T03 · Supporting different student needs

0:40.00–1:10.00 · [Request design presenter]

- 0:40.25 · Students can ask for Technical, Academic, or Campus Companion help. Each needs different matching rules.
- 0:45.43 · We put shared details, like the requester and required skills, in the abstract HelpRequest class.
- 0:51.56 · The category chooses a subclass. It inherits the shared structure and implements its own eligibility method.
- 0:58.27 · MatchingEngine makes the same call through HelpRequest. Java dispatches it to the actual subclass at runtime.
- 1:04.30 · That lets us use one matching engine for skill-based help, hackathon teams, and ride requests.

## T04 · Finding the right people

1:10.00–1:40.00 · [Matching presenter]

- 1:10.25 · This CSV debugging request makes Java an essential skill.
- 1:14.56 · We exclude the requester and require availability, account credentials, and a confirmed profile.
- 1:19.38 · The Technical policy checks scores and skills. Primary starts at eighty, fallback at seventy.
- 1:24.82 · Within each tier, students with fewer selections over seven days get priority.
- 1:30.38 · We use Fisher–Yates to shuffle only ties, swapping within the eligible group.
- 1:35.64 · We fill up to three distinct slots, using primary candidates before fallback.

## T05 · Making UMate intelligent

1:40.00–2:00.00 · [AI integration presenter]

- 1:40.25 · We use AI to interpret student experience and requests, and synthesize helper replies into Collective Wisdom.
- 1:45.65 · Java sends the relevant information to OpenRouter over HTTPS and reads the structured response.
- 1:50.48 · Students review profiles and drafts. Java checks fields and summary references.
- 1:55.22 · Our Java backend still decides who qualifies, who has access, and what gets saved.

## T06 · Keeping UMate connected and reliable

2:00.00–2:25.00 · [API and persistence presenter]

- 2:00.25 · When a student confirms their request, React sends the reviewed details to Java.
- 2:04.52 · RequestController reads the input. RequestService matches helpers and stages the request in the repository.
- 2:09.32 · The controller returns the saved request ID, which React uses to open the result.
- 2:14.40 · We catch custom exceptions and return specific responses when input or operations are invalid.
- 2:19.62 · Java atomically replaces TXT snapshots and reloads committed records on startup. We show this later.
