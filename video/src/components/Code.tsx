import {Fragment} from 'react';
import evidence from '../timeline/evidence.json';
import {ramp, useReducedMotion} from './Motion';

export type EvidenceId = keyof typeof evidence;
export type Excerpt = {id: EvidenceId; lines?: number[]; compact?: boolean; focus?: boolean};
const tokenizer = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`|\/\/.*|\b\d+\b|\b[A-Za-z_$][\w$]*\b|@[A-Za-z]+)/g;
const keywords = new Set('abstract async await boolean break byte case catch char class const default do else export extends final for if import instanceof int let long new null package private protected public record return short static super switch synchronized this throw throws try void while yield true false undefined'.split(' '));

export function tokens(source: string, visibleCharacters = source.length) {
  let left = visibleCharacters;
  return source.split(tokenizer).map((token, index) => {
    const visible = token.slice(0, left);
    left -= visible.length;
    if (!visible) return null;
    const kind = token.startsWith('//') ? 'note'
      : keywords.has(token) || token.startsWith('@') ? 'key'
      : /^["'`0-9]/.test(token) ? 'literal'
      : /^[A-Z][\w$]*$/.test(token) ? 'type'
      : undefined;
    return kind ? <span className={`token-${kind}`} key={index}>{visible}</span> : visible;
  });
}

export function Code({excerpt, elapsed}: {excerpt: Excerpt; elapsed: number}) {
  const source = evidence[excerpt.id];
  const reduced = useReducedMotion();
  const margin = Math.min(...source.lines.filter(({source: line}) => line.trim()).map(({source: line}) => line.match(/^\s*/)?.[0].length ?? 0));
  const fade = ramp(elapsed, 0, 0.48);
  const scale = excerpt.focus && !reduced ? 1 + 0.012 * ramp(elapsed, 0.08, 0.85) : 1;
  return (
    <article className={`code-window ${excerpt.compact ? 'compact' : ''}`} style={{transform: `scale(${scale})`, transformOrigin: 'top left'}}>
      <header className="code-head">
        <span className="code-name">{source.path.split('/').at(-1)}</span>
        <span className="code-range">{source.ranges.map(([start, end]) => `${start}–${end}`).join(' · ')}</span>
      </header>
      <div className="code-body">
        {source.lines.map(({number, source: line}, index) => {
          const highlight = excerpt.lines?.includes(number);
          const omitted = index > 0 && number !== source.lines[index - 1].number + 1;
          return <Fragment key={number}>
            {omitted ? <div className="code-omitted" aria-label="Source lines omitted">⋯</div> : null}
            <div className="code-line" style={highlight ? {background: `rgb(251 227 214 / ${0.38 + fade * 0.54})`, borderLeftColor: 'var(--brand)'} : undefined}>
              <span className="code-number">{number}</span>
              <code className="code-text">{tokens(line.slice(margin)) || '\u00a0'}</code>
            </div>
          </Fragment>;
        })}
      </div>
    </article>
  );
}
