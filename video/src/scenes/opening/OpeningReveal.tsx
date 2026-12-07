import type {CSSProperties} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';
import './opening.css';

// Coordinates follow the 1440 px desktop Home capture. The hero grows in place.
const hero = {left: 160, top: 82, width: 752, height: 501};
const centerY = hero.top + hero.height / 2;
const categories = ['Tech', 'Academic', 'Career', 'Team'];
const requests = [
  ['Library route', 'Campus Companion · Ride Sharing · Resolved'],
  ['UM Hackathon team', 'Campus Companion · Hackathon Team · Resolved'],
  ['Debug a Java CSV report crash', 'Technical · Resolved'],
];

function HeroSurface({frame, reduced}: {frame: number; reduced: boolean}) {
  const appearance = ramp(frame, 5, 17);
  const travel = ramp(frame, 17, 56, easeMove);
  const spread = ramp(frame, 45, 91, easeMove);
  const size = 25 + appearance * 3;
  const height = size + 14 * travel + (hero.height - 42) * spread;
  const width = size + (hero.width - size) * travel;
  const pathOpacity = (1 - ramp(frame, 18, 56) * 0.42) * (1 - ramp(frame, 50, 90));
  const path = {
    x: hero.left,
    y: centerY - height / 2,
    width,
    height,
    rx: Math.min(28, height / 2),
  };

  return <svg className="opening-shape" viewBox="0 0 1440 864" aria-hidden="true">
    {reduced ? <>
      <circle cx={hero.left + 14} cy={centerY} r="14" fill="var(--brand)" opacity={appearance * (1 - spread)} />
      <rect x={hero.left} y={hero.top} width={hero.width} height={hero.height} rx="28" fill="var(--brand-soft)" opacity={spread} />
    </> : <g opacity={appearance}>
      <rect {...path} fill="var(--brand-soft)" />
      <rect {...path} fill="var(--brand)" opacity={pathOpacity} />
      <circle cx={hero.left + width - size / 2} cy={centerY} r={size / 2} fill="var(--brand)"
        opacity={ramp(frame, 17, 30) * (1 - ramp(frame, 47, 71))} />
    </g>}
  </svg>;
}

export function OpeningReveal() {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const lift = (start: number, end: number, distance: number): CSSProperties => {
    const progress = ramp(frame, start, end);
    return {opacity: progress, transform: reduced ? undefined : `translateY(${distance * (1 - progress)}px)`};
  };
  const composer = ramp(frame, 94, 126);
  const mascot = ramp(frame, 116, 139);
  const aside = ramp(frame, 130, 153);

  return <AbsoluteFill className="opening-reveal">
    <div className="opening-page">
      <HeroSurface frame={frame} reduced={reduced} />
      <header className="opening-nav" style={lift(142, 161, -10)}>
        <div className="opening-nav-start">
          <span className="opening-logo">UMate</span>
          <nav aria-label="UMate">
            <span className="opening-active">Home</span><span>For you</span><span>Me</span>
          </nav>
        </div>
        <div className="opening-nav-end"><span>Switch account in this tab</span><b>DR</b></div>
      </header>
      <main className="opening-home" style={{top: hero.top, left: hero.left, gridTemplateColumns: `${hero.width}px 340px`}}>
        <section className="opening-hero" aria-label="Request composer" style={{height: hero.height}}>
          <div style={lift(82, 105, 12)}>
            <p className="opening-greeting">Hi Demo</p>
            <h1>Find someone who's been there.</h1>
          </div>
          <div className="opening-composer" style={{
            opacity: composer,
            clipPath: reduced ? undefined : `inset(0 0 ${(1 - composer) * 100}% 0 round 16px)`,
          }}>
            <div className="opening-categories">{categories.map((category) => <span key={category}>{category}</span>)}</div>
            <p className="opening-question">Ask anything. We find the right students.</p>
            <p className="opening-privacy"><span aria-hidden="true">✓</span> Ask anonymously</p>
            <div className="opening-submit">Find people</div>
            <div className="opening-fallback">
              <span>AI interprets your text. Leave out private details.</span><span>Enter manually</span>
            </div>
          </div>
          <Img className="opening-mascot" src={staticFile('assets/mascot.jpg')} alt="UMate mascot" style={{
            opacity: mascot,
            transform: reduced ? undefined : `scale(${0.9 + mascot * 0.1})`,
          }} />
        </section>
        <aside className="opening-help" style={{
          opacity: aside,
          transform: reduced ? undefined : `translateX(${18 * (1 - aside)}px) scale(${0.97 + aside * 0.03})`,
        }}>
          <div><strong>Can you help?</strong><p>0 unread invitations</p></div>
          <span aria-hidden="true">›</span>
        </aside>
        <section className="opening-requests" aria-labelledby="opening-request-label">
          <div className="opening-list-title" style={lift(151, 167, 8)}>
            <h2 id="opening-request-label">Your requests</h2><span>{requests.length}</span>
          </div>
          {requests.map(([title, meta], index) => <div className="opening-request-row" key={title}
            style={lift(154 + index * 4, 168 + index * 4, 10)}>
            <span className="opening-request-dot" />
            <div><strong>{title}</strong><p>{meta}</p></div>
            <span aria-hidden="true">›</span>
          </div>)}
        </section>
      </main>
    </div>
  </AbsoluteFill>;
}
