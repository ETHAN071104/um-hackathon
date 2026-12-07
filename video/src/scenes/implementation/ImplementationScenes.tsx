import {ArrayCells, Browser, Diagram, Flow, Node, SwapArray, Terminal} from '../../components/Diagrams';
import {Reveal} from '../../components/Motion';
import type {SceneContent, SceneMoment} from '../code/CodeScenes';

const exampleCandidates = [
  {id: 'A', facts: 'Requester', outcome: 'Self-match', step: 0},
  {id: 'B', facts: 'Unavailable', outcome: 'Unavailable', step: 0},
  {id: 'C', facts: 'Profile unconfirmed', outcome: 'Unconfirmed', step: 0},
  {id: 'D', facts: 'Account has no credential', outcome: 'No credential', step: 0},
  {id: 'E', facts: 'Technical 84 · Academic 45 · No Java', outcome: 'Missing Java', step: 1},
  {id: 'F', facts: 'Technical 77 · Academic 45 · Java', outcome: 'Fallback', step: 1, selected: true},
  {id: 'G', facts: 'Technical 88 · Academic 45 · Java', outcome: 'Primary', step: 1, selected: true},
];

function matchingRules({beat, since}: SceneMoment): SceneContent {
  const categoryDetails = [
    {title: 'Technical', detail: 'Primary 80 / fallback 70. Academic score ≥ 40 and relevant skills.'},
    {title: 'Academic', detail: 'Primary 80 / fallback 70. Relevant skills and technical ≥ 40 for computing.'},
    {title: 'Hackathon team', detail: 'Companion ≥ 60, matching date, compatible mode and role, plus relevant evidence.'},
    {title: 'Ride sharing', detail: 'Same date and route, overlapping times. Companion has no fallback.'},
  ];
  const companion = since >= 2.7;
  return {
    code: ([
      [{id: 'dispatch', lines: [70, 71, 72], focus: true}],
      [{id: 'policy', lines: [8, 9, 10, 11, 12, 13], compact: true}, {id: 'relevantSkills', lines: [94, 95, 97], compact: true}],
      [{id: companion ? 'companion' : 'technical', lines: companion ? [29, 31, 33, 34, 35] : [18, 19, 20], focus: true}],
    ] satisfies SceneContent['code'][])[beat],
    layout: 'wide-diagram',
    diagram: <Diagram title={beat < 2 ? 'Filter the candidate array' : 'Apply the category policy'} kind={beat < 2 ? 'Illustrative roster' : 'Source-based rules'} result={[
      'Workload is checked upstream. The eligibility gates still apply.',
      'Two candidates pass. One is primary and one is fallback.',
      'A ride uses compatibility checks without a score threshold.',
    ][beat]}>
      {beat < 2 ? <>
        <p className="mini"><strong>Technical request</strong> · Essential skill: Java</p>
        <div className="candidates">{exampleCandidates.map(({id, facts, outcome, step, selected}, index) => {
          const decided = step < beat || step === beat && since >= (step === 0 ? 0.5 + index * 0.47 : 0.55 + (index - 4) * 0.72);
          return <div key={id} className={`candidate ${decided ? selected ? 'in' : 'out' : ''}`}>
            <b>{id}</b><span>{facts}</span><span>{decided ? outcome : '—'}</span>
          </div>;
        })}</div>
      </> : <div className="stack">{categoryDetails.map((item, index) => <Node key={item.title} {...item} tone={(index >= 2) === companion ? 'primary' : 'neutral'} />)}</div>}
    </Diagram>,
  };
}

function shuffle({beat, since}: SceneMoment): SceneContent {
  return {
    code: ([
      [{id: 'tiers', lines: [53, 55, 62, 63, 64], focus: true}],
      [{id: 'ties', lines: [80, 88, 93, 95], compact: true}],
      [{id: 'shuffle', lines: [126, 127, 128, 129, 130], focus: true}],
      [{id: 'pick', lines: [95, 96, 97, 98], focus: true}],
    ] satisfies SceneContent['code'][])[beat],
    layout: 'wide-diagram',
    diagram: <Diagram title={['Tier comes first', 'Group candidates by recent count', 'Swap inside the tied group', 'Pick up to three'][beat]} kind="Illustrative candidates" result={[
      'Every primary group is considered before fallback.',
      'Among primary candidates, the zero-count group comes first.',
      'Each swap fixes the candidate at index i for this pass.',
      'Fisher–Yates is O(k) for a group of k. History scans are separate.',
    ][beat]}>
      {beat < 2 && <>
        <Node title="Primary" detail={beat === 0 ? 'Candidates A, B, C, D' : 'Recent selections in the seven-day window'} tone="primary" />
        <div className="split">
          <Node title="A · B · C" detail="0 recent selections" tone={beat === 1 ? 'good' : 'neutral'} />
          <Node title="D" detail="2 recent selections" />
        </div>
        <Node title="Fallback" detail="Candidate E · 0 recent selections" />
      </>}
      {beat === 2 && <>
        <span className="label">Zero-count primary group · Fixed example draws</span>
        <SwapArray time={since} />
        <p className="mini">Walk backwards. Draw j with random.nextInt(i + 1).</p>
      </>}
      {beat === 3 && <>
        <span className="label">Selected IDs · Primary tier</span>
        <ArrayCells values={['B', 'C', 'A'].map((value, index) => since >= 0.18 + index * 0.52 ? value : null)} />
        <Node title="Remaining candidates" detail="D and E stay unselected because all three slots are filled." />
      </>}
    </Diagram>,
  };
}

function aiIntegration({beat, since}: SceneMoment): SceneContent {
  return {
    code: ([
      [{id: 'provider', lines: [59, 61, 63, 65, 68, 89], compact: true}],
      [{id: 'prompts', lines: [45, 50, 55], compact: true}],
      [{id: 'aiValidate', lines: [73, 75, 76], focus: true}],
    ] satisfies SceneContent['code'][])[beat],
    diagram: <Diagram title={['Java ↔ OpenRouter', 'Three AI operations', 'Java owns the decisions'][beat]} result={[
      'The provider returns generated content to backend services.',
      'Profiles and request interpretations are reviewable suggestions.',
      'Java enforces authorization, matching, and persistence.',
    ][beat]}>
      {beat === 0 && <>
        <Flow steps={[
          {title: 'Java HttpClient', detail: 'HTTPS · JSON POST'},
          {title: 'OpenRouter', detail: 'Chat completions'},
        ]} active={since >= 1.7 ? 1 : 0} />
        <div className="arrow">↓</div>
        <Node title="Structured response" detail="Bounded read with a timeout" tone="good" />
      </>}
      {beat === 1 && <div className="stack">
        <Node title="Capability profile" detail="Suggest scores, reasons, and skill tags." tone={since < 1.6 ? 'primary' : 'neutral'} />
        <Node title="Request classification" detail="Interpret natural-language requests as editable fields." tone={since >= 1.6 && since < 3.3 ? 'primary' : 'neutral'} />
        <Node title="Collective Wisdom" detail="Summarize original helper replies with anonymous references." tone={since >= 3.3 ? 'primary' : 'neutral'} />
      </div>}
      {beat === 2 && <>
        <Flow vertical active={Math.min(2, Math.floor(since / 1.2))} steps={[
          {title: 'AI output', detail: 'Structured text'},
          {title: 'Java validation boundary', detail: 'Check types, ranges, fields, and summary references'},
          {title: 'Use the validated content', detail: 'Review proposals and request drafts', tone: 'good'},
        ]} />
        <p className="mini">Provider errors leave manual onboarding and request entry available.</p>
      </>}
    </Diagram>,
  };
}

function frontend({beat, since}: SceneMoment): SceneContent {
  return {
    code: ([
      [{id: 'frontend', lines: [90, 93, 98], compact: true}],
      [{id: 'endpoint', lines: [65, 72, 73, 75], focus: true}],
      [{id: 'guiUpdate', lines: [79, 80], focus: true}],
    ] satisfies SceneContent['code'][])[beat],
    layout: 'wide-diagram',
    diagram: <Diagram title={['Send the request', 'Route, match, and save', 'Open the saved request'][beat]} kind={beat === 2 ? 'Archived GUI evidence' : 'HTTP contract'} result={[
      'Vite proxies the same-origin /api route to the Java server.',
      'A new submission returns HTTP 201. A valid identical retry returns 200.',
      'React navigates using the returned request ID.',
    ][beat]}>
      {beat === 0 && <>
        <Flow steps={[{title: 'UMate React GUI'}, {title: 'HTTP + JSON'}, {title: 'Java controller'}]} active={Math.min(2, Math.floor(since / 0.7))} />
        <Terminal label="POST /api/requests · body fields">{'{ submissionId, draftId, details }'}</Terminal>
      </>}
      {beat === 1 && <>
        <Flow steps={[{title: 'RequestController'}, {title: 'RequestService'}, {title: 'RequestRepository'}]} active={Math.min(2, Math.floor(since / 0.7))} />
        <Terminal label="201 Created · JSON response fields">{'{ id, status, match, details, … }'}</Terminal>
      </>}
      {beat === 2 && <Reveal time={since}>
        <Flow steps={[{title: 'JSON response'}, {title: 'Saved request GUI', tone: 'good'}]} active={1} />
        <div style={{marginTop: 10}}><Browser label="UMate · Phase 7 screenshot" asset="assets/archived-match.png" /></div>
      </Reveal>}
    </Diagram>,
  };
}

export const implementationScenes = {C07: matchingRules, C08: shuffle, C09: aiIntegration, C10: frontend};
