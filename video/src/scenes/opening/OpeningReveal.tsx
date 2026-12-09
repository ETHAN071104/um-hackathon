import type {CSSProperties} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FrameUmi} from '../../components/FrameMascot';
import {easeMove, ramp, useReducedMotion} from '../../components/Motion';
import {MascotIntro, MASCOT_INTRO_FRAMES} from './MascotIntro';
import {NETWORK_FRAMES, NetworkHop, ZOOM_END, ZOOM_WIDTH} from './NetworkHop';
import './opening.css';

// Coordinates follow the 1440 px desktop Home capture. The hero grows in place.
const hero = {left: 160, top: 82, width: 752, height: 501};
const centerY = hero.top + hero.height / 2;
const categories = ['Tech', 'Academic', 'Career', 'Team'];
const requests = [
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

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
// A pretend cursor, in page coordinates, that Umi's eyes follow. It is drawn for the film and is not user input.
const cursorPath: [number, number, number][] = [[36, 640, 320], [44, 340, 372], [53, 520, 480], [60, 700, 430]];
function cursorAt(local: number): [number, number] {
  for (let i = 1; i < cursorPath.length; i++) {
    const [t0, x0, y0] = cursorPath[i - 1], [t1, x1, y1] = cursorPath[i];
    if (local <= t1) {
      const k = ramp(local, t0, t1, easeMove);
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    }
  }
  const last = cursorPath[cursorPath.length - 1];
  return [last[1], last[2]];
}

/* The push-in on Umi's face (NetworkHop) dissolves into this Home screen at the same zoom, then the camera pulls back.
 * Umi's face sits at screen (986, 304): page (741, 243) x 1.25 + the page's 60 px left offset. */
const HOME_FACE = {x: 986, y: 304};
const HOME_ZOOM = ZOOM_WIDTH / (190 * 1.25);
/** "UMate" slams in on the high-five (frame 113, the contact in MascotIntro) and leaves as the hopping starts. */
function Stamp({frame}: {frame: number}) {
  const t = frame - 113;
  if (t < 0 || frame > 152) return null;
  const slam = ramp(t, 0, 5);
  const out = ramp(frame, 141, 152);
  return <div aria-hidden="true" style={{position: 'absolute', left: 0, right: 0, top: 60 - 90 * out, textAlign: 'center',
    font: '820 250px/1 var(--display)', letterSpacing: '-0.055em', color: 'var(--brand-dark)', textShadow: '8px 8px 0 #26201C',
    opacity: slam * (1 - out), transform: `scale(${2.3 - 1.3 * slam}) rotate(${-2 - 4 * (1 - slam)}deg)`}}>UMate</div>;
}

const HANDOFF = MASCOT_INTRO_FRAMES + NETWORK_FRAMES;     // frame where the pull-back begins
const PULL_FRAMES = 32;

export function OpeningReveal() {
  const absolute = useCurrentFrame();
  const reduced = useReducedMotion();
  if (absolute < MASCOT_INTRO_FRAMES) return <><MascotIntro frame={absolute} /><Stamp frame={absolute} /></>;
  const network = absolute - MASCOT_INTRO_FRAMES;
  const local = absolute - HANDOFF;
  const homeIn = ramp(network, ZOOM_END - 3, NETWORK_FRAMES - 3);
  const pull = ramp(local, 0, PULL_FRAMES, easeMove);
  const zoom = Math.exp(Math.log(HOME_ZOOM) * (1 - pull));
  const frame = 400;                       // Home is shown fully built; the reveal is the camera pull-back
  const lift = (start: number, end: number, distance: number): CSSProperties => {
    const progress = ramp(frame, start, end);
    return {opacity: progress, transform: reduced ? undefined : `translateY(${distance * (1 - progress)}px)`};
  };
  const composer = ramp(frame, 94, 126);
  const mascot = 1;
  const aside = ramp(frame, 130, 153);
  const [cursorX, cursorY] = cursorAt(local);
  // Umi's eyes sit near page (741, 243) while it peeks over the composer.
  const gazeX = clamp((cursorX - 741) / 260, -1, 1) * ramp(local, 30, 36);
  const gazeY = clamp((cursorY - 243) / 260, -1, 1) * ramp(local, 30, 36);
  const blinkNow = local > 0 && local % 40 > 37;
  const cursorShown = ramp(local, 32, 38);

  return <AbsoluteFill className="opening-reveal">
    {network < ZOOM_END + 12 && <NetworkHop frame={network} />}
    <Stamp frame={absolute} />
    {network >= ZOOM_END - 3 && <div style={{position: 'absolute', inset: 0, opacity: homeIn, transformOrigin: `${HOME_FACE.x}px ${HOME_FACE.y}px`,
      transform: `translate(${960 - HOME_FACE.x}px, ${540 - HOME_FACE.y}px) scale(${zoom})`}}>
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
          <div className="opening-umi" style={{opacity: mascot, transform: reduced ? undefined : `translateY(${70 * (1 - mascot)}px)`}}>
            <FrameUmi width={190} pose={{lookX: gazeX, lookY: gazeY, blink: blinkNow ? 1 : 0, sprout: reduced ? 0 : Math.sin(absolute * 0.28) * 4}} />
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
      <svg className="opening-cursor" width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"
        style={{left: cursorX, top: cursorY, opacity: cursorShown}}>
        <path d="M2 2 L2 24 L8 18.5 L12.5 28 L17 26 L12.6 16.8 L21 16.5 Z" fill="#fff" stroke="#26201C" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
    </div>}
  </AbsoluteFill>;
}
