import type {ReactNode} from 'react';
import {Img, staticFile} from 'remotion';
import {easeMove, ramp, useReducedMotion} from './Motion';

type Tone = 'neutral' | 'primary' | 'good' | 'warn';
export type NodeData = {title: string; detail?: string; tone?: Tone};

export function Node({title, detail, tone = 'neutral'}: NodeData) {
  return <div className={`node tone-${tone}`}><strong>{title}</strong>{detail && <small>{detail}</small>}</div>;
}

export function Flow({steps, active, vertical = false}: {steps: NodeData[]; active?: number; vertical?: boolean}) {
  return <div className={vertical ? 'flow-vertical' : 'flow-horizontal'}>
    {steps.map((node, index) => <div key={node.title} style={{display: 'contents'}}>
      {index > 0 && <span className="arrow" style={{opacity: active === undefined || index <= active ? 1 : 0.35}}>{vertical ? '↓' : '→'}</span>}
      <Node {...node} tone={index === active ? 'primary' : node.tone} />
    </div>)}
  </div>;
}

export function Diagram({title, kind = 'Conceptual diagram', result, children}: {title: string; kind?: string; result: string; children: ReactNode}) {
  return <section className="diagram">
    <header className="diagram-head"><h2>{title}</h2><span className="kind">{kind}</span></header>
    <div className="diagram-content">{children}</div>
    <div className="result">{result}</div>
  </section>;
}

export function Hierarchy({children, active, parent = 'HelpRequest'}: {children: NodeData[]; active?: number; parent?: string}) {
  return <div>
    <div style={{width: '55%', marginInline: 'auto'}}><Node title={parent} detail="abstract parent" tone="primary" /></div>
    <svg className="uml-arm" viewBox="0 0 600 52" preserveAspectRatio="none" aria-label="Subclasses extend their parent">
      <path d="M300 16 V30 M100 52 V30 H500 V52 M300 30 V52" fill="none" stroke="var(--brand-dark)" strokeWidth="2.4" />
      <path d="M300 3 L291 16 L309 16 Z" fill="var(--bg)" stroke="var(--brand-dark)" strokeWidth="2.4" />
    </svg>
    <div className="split uml-leaves">{children.map((child, index) => <Node key={child.title} {...child} tone={active === index ? 'good' : child.tone} />)}</div>
  </div>;
}

export function ArrayCells({values, focus = [], moving = {}}: {values: (string | null)[]; focus?: number[]; moving?: Record<string, {x: number; y: number}>}) {
  return <div className="array">{values.map((value, index) => <div className="array-slot" key={index}>
    <span className="array-index">[{index}]</span>
    <div className={`array-cell ${value ? 'active' : ''} ${focus.includes(index) ? 'focus' : ''}`} style={{overflow: 'visible'}}>
      <span style={{position: 'relative', zIndex: value && moving[value] ? 1 : undefined, transform: value && moving[value] ? `translate(${moving[value].x}px, ${moving[value].y}px)` : undefined}}>{value ?? 'null'}</span>
    </div>
  </div>)}</div>;
}

export function Counter({name, value, time, bumpAt}: {name: string; value: number; time: number; bumpAt: number}) {
  const reduced = useReducedMotion();
  const hit = ramp(time, bumpAt, bumpAt + 0.12) - ramp(time, bumpAt + 0.12, bumpAt + 0.4);
  return <div className="counter" style={{transform: reduced ? undefined : `scale(${1 + hit * 0.07})`}}>{name} = {value}</div>;
}

export function SwapArray({time}: {time: number}) {
  const reduced = useReducedMotion();
  const first = time < 2.8;
  const [i, j] = first ? [2, 0] : [1, 0];
  const before = first ? ['A', 'B', 'C'] : ['C', 'B', 'A'];
  const after = [...before];
  [after[i], after[j]] = [after[j], after[i]];
  const start = first ? 0.85 : 2.85;
  const flight = ramp(time, start, start + 0.7, easeMove);
  const arc = Math.sin(flight * Math.PI) * 32;
  const step = 100 / 3;
  const moving = flight > 0 && flight < 1 && !reduced ? [
    {id: before[i], from: i, to: j, y: -arc},
    {id: before[j], from: j, to: i, y: arc},
  ] : [];
  const values = flight >= 1 ? after : before;
  return <>
    <div className="flow-horizontal" style={{justifyContent: 'center'}}>
      <span className="chip mono">i = {i}</span>
      <span className="chip mono">draw j = {j}</span>
      <span className="chip mono">0 ≤ j ≤ {i}</span>
    </div>
    <div style={{position: 'relative'}}>
      <div className="array">{values.map((value, index) => <div className="array-slot" key={index}>
        <span className="array-index">[{index}]</span>
        <div className={`array-cell active ${index === i || index === j ? 'focus' : ''}`}>{moving.some(({id}) => id === value) ? '' : value}</div>
      </div>)}</div>
      {moving.map(({id, from, to, y}) => <span key={id} style={{
        position: 'absolute', top: 48, left: `${step * (from + 0.5 + (to - from) * flight)}%`,
        transform: `translate(-50%, ${y}px)`, font: '700 21px var(--mono)', color: 'var(--mint-deep)',
        background: 'var(--mint)', borderRadius: 8, paddingInline: 6,
      }}>{id}</span>)}
    </div>
  </>;
}

export const TxtFiles = () => <div className="file-list">
  <div className="file"><strong>students.txt</strong><small>Profiles and account state</small></div>
  <div className="file"><strong>requests.txt</strong><small>Requests, matches, and activity</small></div>
</div>;

export function Terminal({label, children}: {label: string; children: string}) {
  return <div className="terminal"><header>{label}</header><pre>{children}</pre></div>;
}

export function Browser({label, asset}: {label: string; asset: string}) {
  return <div className="browser"><header>{label}</header><Img src={staticFile(asset)} /></div>;
}
