import {Fragment} from 'react';
import evidence from '../timeline/evidence.json';
import {tokens, type EvidenceId} from './Code';
import {useReducedMotion} from './Motion';

export type CodeRevealStep = {
  at: number;
  lines: number[];
  typing?: {text: string; duration: number};
};

export function ProgressiveCodeReveal({id, steps, time, keep = steps.length}: {
  id: EvidenceId;
  steps: CodeRevealStep[];
  time: number;
  keep?: number;
}) {
  const reduced = useReducedMotion();
  const excerpt = evidence[id];
  const active = steps.findLastIndex(({at}) => at <= time);
  if (active < 0) return null;

  const margin = Math.min(...excerpt.lines.map(({source}) => source.search(/\S/)).filter((size) => size >= 0));
  const rows = steps.slice(Math.max(0, active - keep + 1), active + 1).flatMap((step) => {
    const current = step === steps[active];
    const progress = !reduced && current && step.typing ? (time - step.at) / step.typing.duration : 1;
    return step.lines.slice(0, progress < 1 ? 1 : undefined).map((number) => {
      const source = excerpt.lines.find((line) => line.number === number);
      if (!source) throw new Error(`Missing line ${number} in ${excerpt.path}`);
      const line = source.source.slice(margin);
      const expression = step.typing?.text;
      const offset = expression ? line.indexOf(expression) : -1;
      if (number === step.lines[0] && expression && offset < 0) {
        throw new Error(`Missing expression ${expression} on line ${number} in ${excerpt.path}`);
      }
      const typing = progress < 1 && offset >= 0;
      const count = typing ? offset + Math.floor(progress * expression!.length) : line.length;
      return {number, line, current, typing, count};
    });
  });

  return <article className="progressive-code">
    <header className="progressive-code-header">
      <strong>{excerpt.path.split('/').at(-1)}</strong><span>Source excerpt</span>
    </header>
    <div className="progressive-code-body">
      {rows.map(({number, line, current, typing, count}, index) => <Fragment key={number}>
        {index > 0 && number > rows[index - 1].number + 1 &&
          <div className="progressive-code-gap" aria-label="Source lines omitted">⋯</div>}
        <div className={`progressive-code-line${current ? ' is-current' : ''}`}>
          <span className="progressive-code-number">{number}</span>
          <code>{tokens(line, count)}{typing && <span className="progressive-code-cursor" aria-hidden />}</code>
        </div>
      </Fragment>)}
    </div>
  </article>;
}
