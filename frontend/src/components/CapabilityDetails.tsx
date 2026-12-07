import type { CapabilityProfile } from '../services/api';

const sourceLabels: Record<CapabilityProfile['source'], string> = {
  PENDING: 'Onboarding pending',
  AI_ESTIMATED: 'AI-estimated profile',
  MANUAL: 'Manual self-assessment',
  DEMO: 'Demonstration profile',
  LEGACY: 'Previously confirmed profile',
};

const dimensions = [
  { key: 'technical', label: 'Technical', axis: [0, -69] },
  { key: 'academic', label: 'Academic', axis: [60, 35] },
  { key: 'companion', label: 'Campus Companion', axis: [-60, 35] },
] as const;

export function profileSourceLabel(source: CapabilityProfile['source']) { return sourceLabels[source]; }

function RadarChart({ scores }: { scores: NonNullable<CapabilityProfile['scores']> }) {
  function points(values: number[]) {
    return dimensions.map(({ axis }, index) =>
      `${100 + axis[0] * values[index] / 100},${88 + axis[1] * values[index] / 100}`).join(' ');
  }

  return (
    <svg className="capability-radar" viewBox="0 0 200 145" aria-hidden="true" focusable="false">
      {[25, 50, 75, 100].map((level) => (
        <polygon key={level} points={points([level, level, level])} className="radar-grid" />
      ))}
      {dimensions.map(({ key, axis }) => (
        <line key={key} x1="100" y1="88" x2={100 + axis[0]} y2={88 + axis[1]} className="radar-grid" />
      ))}
      <polygon points={points(dimensions.map(({ key }) => scores[key]))} className="radar-profile" />
      <text x="100" y="13" textAnchor="middle">Technical</text>
      <text x="170" y="140" textAnchor="middle">Academic</text>
      <text x="35" y="140" textAnchor="middle">Companion</text>
    </svg>
  );
}

export function CapabilityDetails({ profile, chart = false }: { profile: CapabilityProfile; chart?: boolean }) {
  const { scores, source, reasons, summary, skillTags, lastUpdated } = profile;
  return (
    <>
      <p className="profile-source">{profileSourceLabel(source)}</p>
      {source === 'DEMO' && <p>These scores and skill tags are synthetic demonstration data.</p>}
      {profile.confirmed && source !== 'DEMO' && <p className="field-note">These are unverified matching signals. Campus Companion reflects evidence about collaboration and campus interests.</p>}
      {summary && <p className="profile-summary">{summary}</p>}
      {scores && <div className={chart ? 'capability-layout' : undefined}>
        {chart && <RadarChart scores={scores} />}
        <dl className="capability-scores">
          {dimensions.map(({ key, label }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd><strong>{scores[key]}</strong><span className="score-scale"> / 100</span>
                {reasons[key] && <p>{reasons[key]}</p>}
              </dd>
            </div>
          ))}
        </dl>
      </div>}
      {scores && <div className="profile-skills">
        <h3>Skill tags</h3>
        {skillTags.length > 0 ? <ul aria-label="Skill tags" className="skill-tags">{skillTags.map((tag, index) => (
          <li key={`${tag}-${index}`}>{tag}</li>
        ))}</ul> : <p>No skills were provided.</p>}
      </div>}
      {lastUpdated && <p className="field-note">Updated <time dateTime={lastUpdated}>
        {new Date(lastUpdated).toLocaleDateString('en')}
      </time></p>}
    </>
  );
}
