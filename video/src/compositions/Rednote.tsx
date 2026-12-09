import type {CSSProperties, ReactNode} from 'react';
import {AbsoluteFill, Html5Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame} from 'remotion';
import {FrameMati, FrameUmi} from '../components/FrameMascot';
import {ramp} from '../components/Motion';

/* UMate 41-second vertical cut for REDnote (1080x1920). Built natively for a phone: full-bleed colour, giant type, one idea per beat.
 * Hashtags go in the post caption, not the video. Sound effects and the beat are synthesised by scripts/rednote_audio.py. */
export const REDNOTE_W = 1080;
export const REDNOTE_H = 1920;
export const REDNOTE_FPS = 30;
const f = (seconds: number) => Math.round(seconds * REDNOTE_FPS);

const L = {hook: 90, contrast: 150, reveal: 150, ask: 120, answers: 135, reply: 150, summary: 105, types: 120, end: 180};
export const rednoteCuts = (() => {
  let at = 0; const cut = (len: number) => { const c = {from: at, len}; at += len; return c; };
  return {hook: cut(L.hook), contrast: cut(L.contrast), reveal: cut(L.reveal), ask: cut(L.ask), answers: cut(L.answers), reply: cut(L.reply),
    summary: cut(L.summary), types: cut(L.types), end: cut(L.end)};
})();
export const REDNOTE_FRAMES = rednoteCuts.end.from + rednoteCuts.end.len;

const C = {cream: '#FEFDF9', ink: '#26201C', brand: '#D9532B', deep: '#B5441F', yellow: '#FFD25A', green: '#1F5C47', mint: '#BFE8D3',
  peach: '#FFC9A8', navy: '#1c2230', dark: '#120e0c', white: '#ffffff'};
const ZH = "'PingFang SC', 'Noto Sans SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
const zh = (size: number, color = C.ink): CSSProperties => ({font: `900 ${size}px/1.08 ${ZH}`, letterSpacing: '-0.02em', color});
const en = (size: number, color = C.ink): CSSProperties => ({font: `700 ${size}px/1.2 var(--font)`, color});
const num = (size: number, color = C.ink): CSSProperties => ({font: `900 ${size}px/1 var(--display)`, letterSpacing: '-0.05em', color});
const center: CSSProperties = {position: 'absolute', left: 0, right: 0, textAlign: 'center'};

/* overshooting pop (0 -> ~1.1 -> 1) and a short camera shake */
const bounce = (frame: number, start: number, damping = 9) => spring({frame: frame - start, fps: REDNOTE_FPS, config: {damping, stiffness: 170, mass: 0.6}});
const shake = (frame: number, hits: number[], amp = 18, len = 12) => {
  let x = 0, y = 0;
  for (const at of hits) { const t = frame - at; if (t >= 0 && t < len) { const k = 1 - t / len; x += Math.sin(t * 5.3) * amp * k; y += Math.cos(t * 6.7) * amp * k; } }
  return {x, y};
};
function Stage({bg, hits = [], children}: {bg: string; hits?: number[]; children: ReactNode}) {
  const frame = useCurrentFrame();
  const s = shake(frame, hits);
  return <AbsoluteFill style={{background: bg, overflow: 'hidden'}}>
    <AbsoluteFill style={{transform: `translate(${s.x}px, ${s.y}px)`}}>{children}</AbsoluteFill>
  </AbsoluteFill>;
}

const sfx = (name: string, at: number, volume = 0.9) => <Sequence from={at} durationInFrames={110} name={`SFX ${name}`}>
  <Html5Audio src={staticFile(`audio/rednote/${name}.wav`)} volume={volume} />
</Sequence>;

const Pill = ({children, bg, color, size = 64, rotate = 0, style}: {children: ReactNode; bg: string; color: string; size?: number; rotate?: number; style?: CSSProperties}) =>
  <div style={{display: 'inline-block', padding: `${size * 0.18}px ${size * 0.55}px ${size * 0.26}px`, borderRadius: 999, background: bg, ...zh(size, color), transform: `rotate(${rotate}deg)`, ...style}}>{children}</div>;

function Person({size, color, bg}: {size: number; color: string; bg: string}) {
  return <div style={{position: 'relative', width: size, height: size, borderRadius: '50%', background: bg, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: size * 0.33, top: size * 0.2, width: size * 0.34, height: size * 0.34, borderRadius: '50%', background: color}} />
    <div style={{position: 'absolute', left: size * 0.17, top: size * 0.6, width: size * 0.66, height: size * 0.5, borderRadius: '50% 50% 0 0', background: color}} />
  </div>;
}

/* ---------- 0-3 s: hook, a question only a person can answer ---------- */
function Hook() {
  const frame = useCurrentFrame();
  const stickers: [string, string, string, number, number, number, number][] = [
    ['Google', C.white, C.ink, 40, -6, 50, 1130],
    ['普通 AI', C.mint, C.green, 54, 4, 420, 1290],
  ];
  const blur = 10 + 6 * Math.sin(frame / 2.6);
  const line = (text: ReactNode, at: number, top: number, size: number, color = C.ink) => <div style={{...center, top, ...zh(size, color),
    transform: `scale(${1 + 0.6 * (1 - Math.min(1, bounce(frame, at)))})`, opacity: Math.min(1, bounce(frame, at))}}>{text}</div>;
  return <Stage bg={C.yellow} hits={[4, 16, 28, 40, 54]}>
    <div style={{...center, top: 140, transform: `scale(${bounce(frame, 0)})`}}><Pill bg={C.ink} color={C.yellow} size={58}>FCSIT 新生</Pill></div>
    {line('下周 Intel', 3, 270, 176)}
    {line('实习面试，', 15, 470, 176)}
    {line(<span style={{display: 'inline-block', filter: `blur(${Math.max(0, blur - ramp(frame, 40, 60) * 16)}px)`, color: C.deep}}>谁面过？</span>, 27, 690, 236)}
    {stickers.map(([label, bg, color, at, tilt, left, top]) => <div key={label} style={{position: 'absolute', left, top,
      transform: `scale(${bounce(frame, at)}) rotate(${tilt}deg)`, boxShadow: '0 24px 50px rgba(38,32,28,.22)', borderRadius: 999}}>
      <Pill bg={bg} color={color} size={96}>{label} <span style={{color: C.deep}}>✗</span></Pill></div>)}
    <div style={{position: 'absolute', right: 10, top: 1400, transform: `scale(${bounce(frame, 30)})`}}>
      <FrameUmi width={330} pose={{lookX: Math.sin(frame / 6) * 0.9, lookY: -0.3, mouthO: 1, sprout: Math.sin(frame * 0.4) * 6}} />
    </div>
    {sfx('boom', 3, 0.8)}{sfx('slam', 15, 0.8)}{sfx('boom', 27, 0.9)}{sfx('pop', 40)}{sfx('pop', 54)}{sfx('womp', 62, 0.7)}
  </Stage>;
}

const Example = ({frame, at = 0}: {frame: number; at?: number}) => <div style={{position: 'absolute', right: 44, top: 64, opacity: ramp(frame, at, at + 8)}}>
  <Pill bg="rgba(255,255,255,.85)" color="#6b7280" size={36}>Example 示例</Pill></div>;

/* ---------- 3-8 s: what an ordinary AI answers vs what you actually want ---------- */
function Contrast() {
  const frame = useCurrentFrame();
  const lines = ['1. Tell me about yourself', '2. Describe your projects', '3. Why do you want to join?'];
  const stamp = bounce(frame, 64, 7);
  return <Stage bg="#E4E7EC" hits={[64, 92]}>
    <div style={{...center, top: 150, transform: `scale(${bounce(frame, 0)})`}}><Pill bg="#9aa0ab" color={C.white} size={58}>普通 AI 的回答</Pill></div>
    <div style={{position: 'absolute', left: 70, right: 70, top: 280, height: 540, borderRadius: 52, background: C.white, boxShadow: '0 30px 70px rgba(38,32,28,.14)', padding: '52px 56px',
      boxSizing: 'border-box', opacity: 1 - 0.45 * ramp(frame, 66, 74), transform: `translateY(${(1 - Math.min(1, bounce(frame, 4, 12))) * 80}px)`}}>
      {lines.map((text, i) => <div key={text} style={{...en(60, '#5d636f'), marginTop: i ? 38 : 0, opacity: ramp(frame, 14 + i * 14, 20 + i * 14)}}>{text}</div>)}
      <div style={{...en(40, '#9aa0ab'), marginTop: 46, opacity: ramp(frame, 56, 62)}}>每个人问，都是同一份答案</div>
    </div>
    <div style={{position: 'absolute', left: 140, top: 520, transform: `scale(${Math.max(0.01, stamp)}) rotate(-9deg)`, border: `12px solid ${C.deep}`, borderRadius: 28, padding: '0 36px 10px',
      ...zh(150, C.deep), background: 'rgba(228,231,236,.9)'}}>千篇一律</div>
    <div style={{...center, top: 930, ...zh(88), opacity: ramp(frame, 84, 92)}}>你真正想知道的是</div>
    <div style={{...center, top: 1060, ...zh(122, C.deep), opacity: Math.min(1, bounce(frame, 92, 8)), transform: `scale(${1 + 0.5 * (1 - Math.min(1, bounce(frame, 92, 8)))})`}}>他们真正问了什么？</div>
    <div style={{...center, top: 1360, ...en(52, '#5d636f'), opacity: ramp(frame, 108, 116)}}>Average answers aren't enough.</div>
    {sfx('whoosh', 2, 0.6)}{sfx('tick', 14)}{sfx('tick', 28)}{sfx('tick', 42)}{sfx('stamp', 64, 1)}{sfx('womp', 68, 0.8)}{sfx('boom', 92, 0.9)}
  </Stage>;
}

/* ---------- 7.5-12.5 s: eyes in the dark, lights on, UMate ---------- */
const FLASH = 81;
function Reveal() {
  const frame = useCurrentFrame();
  const lit = frame >= FLASH;
  const eyes = ramp(frame, 10, 22);
  const blink = frame >= 44 && frame <= 49 ? 1 - Math.abs(frame - 46.5) / 2.5 : 0;
  const popUp = lit ? bounce(frame, FLASH, 8) : 1;
  const away = ramp(frame, 28, 40) * (1 - ramp(frame, 48, 56)); const toward = ramp(frame, 56, 78);
  const hop = lit ? -Math.abs(Math.sin((frame - FLASH) / 5)) * 26 * (1 - ramp(frame, FLASH + 30, FLASH + 48)) : 0;
  const flash = lit ? 1 - ramp(frame, FLASH, FLASH + 12) : 0;
  const dark = lit ? undefined : 104;
  const common = {darkRadius: dark, darkOpacity: lit ? 1 : eyes, glow: lit ? 0 : 1, glint: 1};
  return <Stage bg={lit ? C.brand : C.dark} hits={[FLASH, FLASH + 10]}>
    {!lit && <div style={{...center, top: 230, opacity: ramp(frame, 12, 24) * (1 - ramp(frame, 70, 78))}}>
      <div style={zh(112, '#f7efe8')}>如果面过的人，</div>
      <div style={zh(112, '#f7efe8')}>就在校园里？</div>
      <div style={{...en(46, 'rgba(247,239,232,.72)'), marginTop: 24}}>What if someone who's done it is already on campus?</div>
    </div>}
    <div style={{position: 'absolute', left: 20, top: 900 + hop, transform: `scale(${popUp})`, transformOrigin: '50% 100%'}}>
      <FrameUmi width={500} pose={{...common, lookX: -0.85 * away + 0.9 * toward, lookY: -0.3 * away, blink, joy: lit ? 1 : 0, sprout: lit ? Math.sin(frame * 0.5) * 6 : 0}} />
    </div>
    <div style={{position: 'absolute', left: 520, top: 925 + hop, transform: `scale(${popUp})`, transformOrigin: '50% 100%'}}>
      <FrameMati width={545} pose={{...common, blink}} />
    </div>
    {lit && <>
      <div style={{...center, top: 190, ...num(310, C.white), transform: `scale(${1 + 0.8 * (1 - Math.min(1, bounce(frame, FLASH + 8, 12)))})`,
        opacity: Math.min(1, bounce(frame, FLASH + 8, 12)), textShadow: '10px 10px 0 rgba(0,0,0,.25)'}}>UMate</div>
      <div style={{...center, top: 560, transform: `scale(${bounce(frame, FLASH + 22)})`}}><Pill bg={C.ink} color={C.yellow} size={92}>专为 FCSIT 同学</Pill></div>
      <div style={{...center, top: 740, ...en(54, C.white), opacity: ramp(frame, FLASH + 30, FLASH + 38)}}>For FCSIT students</div>
      {Array.from({length: 28}, (_, i) => {
        const n = (k: number) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
        const t = frame - FLASH - n(i) * 6;
        return t > 0 ? <div key={i} style={{position: 'absolute', left: n(i + 3) * 1080, top: -40 + t * (14 + n(i + 9) * 16), width: 22 + n(i + 5) * 18, height: 22 + n(i + 7) * 18,
          background: [C.yellow, C.peach, C.mint, C.white][i % 4], borderRadius: 4, transform: `rotate(${t * (6 + n(i) * 10)}deg)`}} /> : null;
      })}
    </>}
    <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} />
    {sfx('riser', 0, 0.8)}{sfx('boom', FLASH, 1)}{sfx('stab', FLASH, 0.8)}{sfx('sparkle', FLASH + 6, 0.9)}{sfx('slam', FLASH + 9, 0.9)}{sfx('pop', FLASH + 22)}
  </Stage>;
}

/* ---------- strengths ---------- */
function Head({lines, color, accent, frame, at = 0}: {lines: string[]; color: string; accent?: string; frame: number; at?: number}) {
  return <div style={{...center, top: 150}}>
    {lines.map((line, i) => {
      const p = Math.min(1, bounce(frame, at + i * 4, 11));
      return <div key={i} style={{...zh(i === 1 ? 134 : 126, i === 1 && accent ? accent : color), opacity: p, transform: `translateY(${(1 - p) * 70}px) scale(${0.9 + 0.1 * p})`}}>{line}</div>;
    })}
  </div>;
}
const Sub = ({children, color, frame, at = 14}: {children: ReactNode; color: string; frame: number; at?: number}) =>
  <div style={{...center, top: 1560, ...en(56, color), opacity: ramp(frame, at, at + 8)}}>{children}</div>;

/* ---------- 13-17 s: you ask the question, 13 students are considered, 3 are chosen ---------- */
function Ask() {
  const frame = useCurrentFrame();
  const text = '下周 Intel 实习面试，我想听听面过的人怎么说。';
  const typed = Math.min(text.length, Math.floor(Math.max(0, frame - 8) * 1.1));
  const rows = [5, 4, 4]; const chosen = new Set([1, 7, 11]); let k = -1;
  const phase = ramp(frame, 78, 86);
  return <Stage bg={C.brand} hits={[80]}>
    <Head lines={['先问一个问题，', '再挑对的人']} color={C.white} accent={C.yellow} frame={frame} />
    <div style={{position: 'absolute', left: 80, right: 80, top: 450, borderRadius: 48, background: C.white, boxShadow: '0 30px 70px rgba(0,0,0,.25)', padding: '34px 44px 40px',
      transform: `scale(${Math.min(1.04, bounce(frame, 2, 11))}) rotate(-1.5deg)`}}>
      <Pill bg={C.mint} color={C.green} size={40}>Career 职业</Pill>
      <div style={{...zh(62), marginTop: 20, minHeight: 190}}>{text.slice(0, typed)}<span style={{opacity: Math.floor(frame / 6) % 2 ? 0 : 1, color: C.brand}}>|</span></div>
    </div>
    {rows.map((count, r) => <div key={r} style={{position: 'absolute', left: 0, right: 0, top: 880 + r * 170, display: 'flex', justifyContent: 'center', gap: 30}}>
      {Array.from({length: count}, (_, c) => {
        k += 1; const idx = k; const pick = chosen.has(idx); const p = Math.min(1.05, bounce(frame, 44 + idx * 2, 12));
        const boost = pick ? 1 + 0.3 * phase : 1 - 0.1 * phase;
        return <div key={c} style={{transform: `scale(${Math.max(0.01, p) * boost})`, opacity: pick ? 1 : 1 - 0.7 * phase, position: 'relative'}}>
          <Person size={126} color={pick && phase > 0.5 ? C.brand : '#f6c9b8'} bg={pick && phase > 0.5 ? C.yellow : 'rgba(255,255,255,.9)'} />
          {pick && phase > 0.5 && <div style={{position: 'absolute', right: -6, bottom: -6, width: 50, height: 50, borderRadius: '50%', background: C.green, ...num(34, C.white),
            display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${bounce(frame, 82, 8)})`}}>✓</div>}
        </div>;
      })}
    </div>)}
    <div style={{...center, top: 1410}}>
      {phase < 0.5 ? <Pill bg="rgba(255,255,255,.22)" color={C.white} size={66}>13 considered</Pill>
        : <div style={{display: 'inline-block', transform: `scale(${bounce(frame, 80, 8)})`}}><Pill bg={C.yellow} color={C.ink} size={80}>3 eligible</Pill></div>}
    </div>
    <Sub color={C.white} frame={frame}>Not a group chat. A match.</Sub>
    <Example frame={frame} />
    {sfx('whoosh', 0, 0.6)}{Array.from({length: 8}, (_, i) => <span key={i}>{sfx('tick', 10 + i * 4, 0.5)}</span>)}{sfx('whoosh', 42, 0.6)}
    {Array.from({length: 5}, (_, i) => <span key={i}>{sfx('pop', 46 + i * 5, 0.45)}</span>)}{sfx('boing', 80)}{sfx('ding', 86)}{sfx('sparkle', 92, 0.7)}
  </Stage>;
}

/* ---------- 17-21.5 s: three people who actually did it answer ---------- */
function Answers() {
  const frame = useCurrentFrame();
  const cards: [string, string, string][] = [
    ['Intel', '我去年夏天在 Intel 实习，', '面试官让我详细讲一个项目。'],
    ['Shopee', '数据组实习：', '用大白话解释你的数字。'],
    ['Grab', '面试主要看团队合作，', '准备两个真实的故事。'],
  ];
  return <Stage bg={C.yellow} hits={[16, 44, 72]}>
    <Head lines={['做过的人，', '亲口告诉你']} color={C.ink} accent={C.deep} frame={frame} />
    {cards.map(([company, a, b], i) => {
      const at = 14 + i * 28; const p = Math.min(1.05, bounce(frame, at, 10));
      return <div key={company} style={{position: 'absolute', left: 70, right: 70, top: 470 + i * 322, height: 296, borderRadius: 48, background: C.white, boxShadow: '0 26px 60px rgba(38,32,28,.2)',
        padding: '28px 40px', boxSizing: 'border-box', transform: `translateX(${(1 - Math.min(1, p)) * 1200}px) rotate(${(1 - Math.min(1, p)) * 6}deg)`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
          <Person size={84} color="#fff" bg={[C.brand, C.green, C.navy][i]} />
          <Pill bg={C.yellow} color={C.ink} size={44}>{company}</Pill>
          <div style={{...en(40, '#8a8f99'), marginLeft: 'auto'}}>R{i + 1} · ████</div>
        </div>
        <div style={{...zh(52), marginTop: 22}}>{a}</div>
        <div style={{...zh(52, C.deep)}}>{b}</div>
      </div>;
    })}
    <Sub color={C.ink} frame={frame}>Real experience, not an average answer.</Sub>
    <Example frame={frame} />
    {sfx('whoosh', 14, 0.6)}{sfx('slam', 16, 0.8)}{sfx('ding', 20, 0.7)}{sfx('whoosh', 42, 0.6)}{sfx('slam', 44, 0.8)}{sfx('ding', 48, 0.7)}{sfx('whoosh', 70, 0.6)}{sfx('slam', 72, 0.8)}{sfx('ding', 76, 0.7)}{sfx('sparkle', 90, 0.8)}
  </Stage>;
}

/* ---------- 21.5-26.5 s: reply, then arrange an online call or a physical meetup ---------- */
function Reply() {
  const frame = useCurrentFrame();
  const dots = '.'.repeat(1 + (Math.floor(frame / 6) % 3));
  const chosen = ramp(frame, 112, 118);
  const bubble = (side: 'l' | 'r', at: number, text: ReactNode, top: number) => <div style={{position: 'absolute', top, [side === 'l' ? 'left' : 'right']: 44, maxWidth: 640,
    background: side === 'l' ? '#EEF0F3' : C.brand, color: side === 'l' ? C.ink : C.white, borderRadius: side === 'l' ? '40px 40px 40px 8px' : '40px 40px 8px 40px',
    padding: '20px 34px 26px', ...zh(52, side === 'l' ? C.ink : C.white), transform: `scale(${Math.max(0.01, Math.min(1.05, bounce(frame, at, 10)))})`,
    transformOrigin: side === 'l' ? '0 100%' : '100% 100%'}}>{text}</div>;
  return <Stage bg={C.green} hits={[34, 100]}>
    <Head lines={['可以回复，', '还能约见面']} color="#F4EFD9" accent={C.yellow} frame={frame} />
    <div style={{position: 'absolute', left: 80, right: 80, top: 450, height: 610, borderRadius: 56, background: C.white, boxShadow: '0 30px 70px rgba(0,0,0,.3)', overflow: 'hidden',
      transform: `scale(${Math.min(1.03, bounce(frame, 2, 11))})`}}>
      <div style={{padding: '24px 40px', borderBottom: '3px solid #eef0f3', display: 'flex', alignItems: 'center', gap: 20}}>
        <Person size={72} color="#fff" bg={C.brand} /><div style={zh(50)}>R1 · 匿名</div></div>
      {bubble('l', 10, '问吧，我来讲讲。', 140)}
      {bubble('r', 30, '谢谢！能多说一点吗？', 290)}
      {frame >= 60 && frame < 76 && <div style={{position: 'absolute', left: 60, top: 440, ...zh(80, '#8a8f99')}}>{dots}</div>}
      {bubble('l', 76, '当然！我们约个时间聊？', 430)}
    </div>
    {[['线上见', 'Online meeting', C.yellow, 76, 100, 70], ['线下见', 'Meetup', C.white, 440, 76, 104]].map(([cn, label, bg, left, at, sfxAt], i) => {
      const picked = i === 1; const scale = Math.min(1.06, bounce(frame, Number(at), 9));
      return <div key={String(label)} style={{position: 'absolute', left: Number(left) === 76 ? 80 : 560, top: 1120, width: 440, height: 250, borderRadius: 52, background: bg as string,
        boxShadow: '0 26px 60px rgba(0,0,0,.32)', transform: `scale(${Math.max(0.01, scale) * (picked ? 1 + 0.08 * chosen : 1 - 0.06 * chosen)})`, opacity: picked ? 1 : 1 - 0.55 * chosen,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8}}>
        <div style={zh(92, C.ink)}>{cn}</div><div style={en(44, C.ink)}>{label}</div>
        {picked && chosen > 0.5 && <div style={{position: 'absolute', right: -16, top: -30, transform: `scale(${bounce(frame, 116, 8)})`}}><Pill bg={C.brand} color={C.white} size={46} rotate={6}>邀请已发出 ✓</Pill></div>}
      </div>;
    })}
    <div style={{...center, top: 1430, ...en(48, '#F4EFD9'), opacity: ramp(frame, 120, 128)}}>Names stay private until both agree</div>
    <Sub color="#F4EFD9" frame={frame} at={124}>Chat first. Meet when you're ready.</Sub>
    <Example frame={frame} />
    {sfx('whoosh', 2, 0.5)}{sfx('pop', 10, 0.8)}{sfx('click', 30, 1)}{sfx('whoosh', 32, 0.5)}{sfx('pop', 76, 0.8)}{sfx('boing', 100)}{sfx('boing', 104)}{sfx('click', 112, 1)}{sfx('ding', 116)}{sfx('sparkle', 120, 0.8)}
  </Stage>;
}

/* ---------- 26.5-30 s: the three answers become one summary ---------- */
function Summary() {
  const frame = useCurrentFrame();
  const fly = ramp(frame, 26, 46);
  const card = bounce(frame, 42, 9);
  const answers = [['Intel', '讲一个项目'], ['Shopee', '说人话'], ['Grab', '团队故事']];
  return <Stage bg={C.peach} hits={[44]}>
    <Head lines={['3 个回答，', 'AI 总结成 1 份']} color={C.ink} accent={C.deep} frame={frame} />
    {answers.map(([company, text], i) => {
      const p = Math.min(1.04, bounce(frame, 4 + i * 5, 10)); const toY = 980 - (620 + i * 150);
      return <div key={company} style={{position: 'absolute', left: 90 + (i % 2 ? 50 : 0), top: 620 + i * 150, width: 800, height: 120, borderRadius: 40, background: C.white,
        boxShadow: '0 20px 40px rgba(38,32,28,.18)', padding: '0 40px', display: 'flex', alignItems: 'center', ...zh(50, C.ink),
        opacity: (1 - fly) * Math.min(1, p), transform: `translate(${(1 - Math.min(1, p)) * (i % 2 ? 900 : -900)}px, ${toY * fly}px) scale(${1 - 0.7 * fly}) rotate(${(i - 1) * 3 * (1 - fly)}deg)`}}>
        <span style={{...num(46, C.deep), marginRight: 22}}>{company}</span>{text}
      </div>;
    })}
    <div style={{position: 'absolute', left: 90, top: 590, width: 900, height: 860, borderRadius: 64, background: C.white, boxShadow: '0 40px 90px rgba(38,32,28,.3)', padding: '48px 56px', boxSizing: 'border-box',
      transform: `scale(${Math.max(0.01, card)})`, opacity: card > 0.05 ? 1 : 0}}>
      <Pill bg={C.mint} color={C.green} size={46}>AI summary</Pill>
      <div style={{...zh(96), marginTop: 26}}>Key insights</div>
      {['Prepare a detailed project story', 'Explain numbers in plain words', 'Practise teamwork stories'].map((t, i) => <div key={t} style={{display: 'flex', alignItems: 'center', gap: 22, marginTop: 30, opacity: ramp(frame, 50 + i * 6, 56 + i * 6)}}>
        <div style={{width: 24, height: 24, borderRadius: 12, background: C.brand, flex: 'none'}} /><div style={en(52, C.ink)}>{t}</div></div>)}
      <div style={{...en(42, '#8a8f99'), marginTop: 50}}>Based on 3 of 3 responses</div>
    </div>
    <Sub color={C.ink} frame={frame}>No more scrolling every reply.</Sub>
    <Example frame={frame} />
    {sfx('pop', 4, 0.6)}{sfx('pop', 9, 0.6)}{sfx('pop', 14, 0.6)}{sfx('whoosh', 28, 0.8)}{sfx('boom', 44, 0.9)}{sfx('ding', 46)}{sfx('sparkle', 50, 0.8)}
  </Stage>;
}

/* ---------- 30-34 s: four kinds of questions, each with a real example (no "category" wording) ---------- */
function Types() {
  const frame = useCurrentFrame();
  const bands: [string, string, string, string, string, ReactNode][] = [
    ['技术', 'Java CSV 报表崩了，怎么查？', C.mint, C.green, '</>', null],
    ['学业', '这门课的期中，怎么准备？', C.yellow, C.ink, 'A+', null],
    ['职业', '下周 Intel 面试，谁面过？', C.peach, C.deep, '↗', null],
    ['组队', '找 UM Hackathon 的队友', C.brand, C.white, '', <div key="p" style={{display: 'flex'}}>{[0, 1, 2].map((i) => <div key={i} style={{marginLeft: i ? -50 : 0}}><Person size={170} color={C.brand} bg={[C.yellow, C.white, C.mint][i]} /></div>)}</div>],
  ];
  const banner = bounce(frame, 52, 8);
  return <Stage bg={C.ink} hits={[0, 10, 20, 30, 52]}>
    {bands.map(([cn, example, bg, color, glyph, extra], i) => {
      const p = Math.min(1.04, bounce(frame, i * 10, 12)); const from = i % 2 ? 1 : -1;
      return <div key={cn} style={{position: 'absolute', left: 0, right: 0, top: i * 480, height: 480, background: bg, transform: `translateX(${(1 - Math.min(1, p)) * 1100 * from}px)`, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: 70, top: 108, ...zh(200, color)}}>{cn}</div>
        <div style={{position: 'absolute', left: 78, top: 322, ...zh(46, color), opacity: 0.92}}>{example}</div>
        <div style={{position: 'absolute', right: 60, top: 110, ...num(230, color), opacity: 0.95}}>{glyph}{extra}</div>
      </div>;
    })}
    <div style={{...center, top: 842, transform: `scale(${Math.max(0.01, banner)}) rotate(-3deg)`}}>
      <div style={{display: 'inline-block', background: C.ink, border: `8px solid ${C.white}`, borderRadius: 40, padding: '6px 48px 16px', boxShadow: '0 30px 60px rgba(0,0,0,.4)'}}>
        <div style={zh(92, C.white)}>想问什么，都能问</div>
        <div style={{...en(42, C.yellow), marginTop: 4}}>Tech · Academic · Career · Team</div>
      </div>
    </div>
    {sfx('slam', 0)}{sfx('slam', 10)}{sfx('slam', 20)}{sfx('slam', 30)}{sfx('whoosh', 50, 0.8)}{sfx('boing', 52)}{sfx('sparkle', 60, 0.7)}
  </Stage>;
}

/* ---------- 35-41 s: end card ---------- */
function End() {
  const frame = useCurrentFrame();
  const a = (start: number, damping = 10) => Math.min(1.06, bounce(frame, start, damping));
  const rise = ramp(frame, 20, 40);
  return <Stage bg={C.brand} hits={[0, 22]}>
    <div style={{...center, top: 190, ...num(290, C.white), transform: `scale(${1 + 0.7 * (1 - Math.min(1, a(0, 12)))})`, opacity: Math.min(1, a(0, 12)), textShadow: '10px 10px 0 rgba(0,0,0,.25)'}}>UMate</div>
    <div style={{...center, top: 480, ...zh(116, C.white), transform: `scale(${Math.max(0.01, a(12))})`}}>AI 知道答案。</div>
    <div style={{...center, top: 610, ...zh(116, C.yellow), transform: `scale(${Math.max(0.01, a(20))})`}}>我们找到亲历者。</div>
    <div style={{...center, top: 780, ...en(40, C.white), opacity: ramp(frame, 34, 42)}}>AI knows answers. UMate finds who lived it.</div>
    <div style={{position: 'absolute', left: 10, top: 1000 + (1 - rise) * 200, opacity: rise}}><FrameUmi width={340} pose={{joy: 1, sprout: Math.sin(frame * 0.5) * 6}} /></div>
    <div style={{position: 'absolute', left: 290, top: 1030 + (1 - rise) * 200, opacity: rise}}><FrameMati width={370} pose={{joy: 1}} /></div>
    <div style={{position: 'absolute', left: 660, top: 900 + (1 - ramp(frame, 26, 50)) * 700, width: 380, borderRadius: 52, border: '12px solid #111', overflow: 'hidden', background: '#111',
      boxShadow: '0 40px 80px rgba(0,0,0,.4)', transform: 'rotate(6deg)'}}>
      <Img src={staticFile('assets/feature-home-mobile.png')} style={{display: 'block', width: '100%'}} />
    </div>
    <div style={{position: 'absolute', left: 60, top: 1500, opacity: ramp(frame, 60, 70)}}>
      <Pill bg={C.ink} color={C.yellow} size={54}>Group Credits Habis</Pill>
      <div style={{...en(40, C.white), marginTop: 18, paddingLeft: 10}}>UM FOP Hackathon 2026</div>
    </div>
    {sfx('boom', 0)}{sfx('slam', 12, 0.8)}{sfx('slam', 20, 0.8)}{sfx('sparkle', 28)}{sfx('whoosh', 26, 0.7)}{sfx('ding', 60)}
  </Stage>;
}

export function Rednote() {
  const frame = useCurrentFrame();
  const seq = (name: string, cut: {from: number; len: number}, child: ReactNode) =>
    <Sequence from={cut.from} durationInFrames={cut.len} name={name}>{child}</Sequence>;
  return <AbsoluteFill style={{background: C.ink}}>
    {seq('Hook', rednoteCuts.hook, <Hook />)}
    {seq('Contrast', rednoteCuts.contrast, <Contrast />)}
    {seq('Reveal', rednoteCuts.reveal, <Reveal />)}
    {seq('Ask', rednoteCuts.ask, <Ask />)}
    {seq('Answers', rednoteCuts.answers, <Answers />)}
    {seq('Reply', rednoteCuts.reply, <Reply />)}
    {seq('Summary', rednoteCuts.summary, <Summary />)}
    {seq('Types', rednoteCuts.types, <Types />)}
    {seq('End', rednoteCuts.end, <End />)}
    <Html5Audio src={staticFile('audio/rednote/music.wav')} volume={interpolate(frame, [0, 10], [0, 0.6], {extrapolateRight: 'clamp'})} />
  </AbsoluteFill>;
}
