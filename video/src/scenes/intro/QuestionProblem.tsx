import {AbsoluteFill, Freeze, Img, staticFile, useCurrentFrame} from 'remotion';
import {FullscreenQuestionTransition} from '../../components/FullscreenQuestionTransition';
import {ramp, useReducedMotion} from '../../components/Motion';
import {FPS, frames, openingReveal, type TimedScene, type VideoProps} from '../../timeline/timing';
import {OpeningReveal} from '../opening/OpeningReveal';
import './question-problem.css';

const question = 'Why does my nested loop skip the last row?';
const channels = [
  {title: 'Ask a senior.', window: 'Direct message', room: 'Senior student', label: 'PRIVATE CHAT', response: 'Try checking the loop condition first.'},
  {title: 'Group chats.', window: 'Student group', room: 'Programming study group', label: 'GROUP CHAT', response: 'Which exercise are you on?'},
  {title: 'Online forums.', window: 'Programming forum', room: 'Programming questions', label: 'DISCUSSION THREAD', response: 'One reply · Check the inner loop bounds.'},
];
const desktop = {left: 82, top: 190, scale: 0.46};
const phone = {left: 686, top: 536};
const desktopMove = (frame: number) => ramp(frame, 0, 38);

function OpeningDevices({frame, reduced}: {frame: number; reduced: boolean}) {
  const progress = desktopMove(frame);
  const bezel = ramp(frame, 8, 46);
  const mobile = ramp(frame, 26, 58);
  const desktopPose = reduced ? 1 : progress;
  const dissolve = ramp(frame, 0, 26);
  return <>
    {reduced && dissolve < 1 && <AbsoluteFill style={{opacity: 1 - dissolve}}>
      <Freeze frame={openingReveal.duration * FPS - 1}><OpeningReveal /></Freeze>
    </AbsoluteFill>}
    <div className="qp-web-shell" style={{
      transform: `translate(${desktop.left * desktopPose}px, ${desktop.top * desktopPose}px) scale(${1 + (desktop.scale - 1) * desktopPose})`,
      borderRadius: 33 * bezel,
      opacity: reduced ? dissolve : 1,
    }}>
      <Freeze frame={openingReveal.duration * FPS - 1}><OpeningReveal /></Freeze>
      <div className="qp-web-outline" style={{opacity: bezel}} />
    </div>
    {mobile > 0 && <div className="qp-phone" style={{...phone, opacity: mobile, transform: reduced ? undefined : `translateY(${(1 - mobile) * 35}px)`}}>
      <Img src={staticFile('assets/feature-home-mobile.png')} alt="UMate mobile Home" />
    </div>}
  </>;
}

function DemoInterface({channel, mobile = false, compact = false}: {channel: number; mobile?: boolean; compact?: boolean}) {
  const {window, room, label, response} = channels[channel];
  return <div className={`qp-interface qp-channel-${channel} ${compact ? 'qp-interface-compact' : ''}`}>
    <div className="qp-window-bar"><strong>{window}</strong><span>Fictional example</span></div>
    <div className="qp-interface-body">
      {!mobile && !compact && <div className="qp-side-menu"><b>{window}</b><span>{room}</span></div>}
      <div className="qp-conversation">
        <div className="qp-thread-title"><small>{label}</small><strong>{room}</strong></div>
        <div className="qp-message"><small>You</small><p>{question}</p></div>
        <div className="qp-reply"><small>{channel === 0 ? 'Senior student' : 'Student reply'}</small><p>{response}</p></div>
      </div>
    </div>
  </div>;
}

function ChannelDevices({channel, opacity = 1, phoneOffset = 0}: {channel: number; opacity?: number; phoneOffset?: number}) {
  return <div style={{opacity}}>
    <div className="qp-desktop" style={{left: desktop.left, top: desktop.top}}><DemoInterface channel={channel} /></div>
    <div className="qp-phone qp-phone-demo" style={{...phone, left: phone.left + phoneOffset}}><DemoInterface channel={channel} mobile /></div>
  </div>;
}

function Situation({frame, marks, length, reduced}: {frame: number; marks: number[]; length: number; reduced: boolean}) {
  const desktopRight = 1920 + (desktop.left + desktop.scale * 1920 - 1920) * desktopMove(frame);
  const titleShift = Math.max(0, desktopRight + 24 - 1000);
  return <>
    <OpeningDevices frame={frame} reduced={reduced} />
    <h1 className="qp-situation" aria-label="Imagine you need help." style={{
      opacity: 1 - ramp(frame, length - 9, length - 1),
      transform: reduced ? undefined : `translateX(${titleShift}px)`,
    }}>
      {['IMAGINE', 'YOU NEED', 'HELP.'].map((word, index) => {
        const appear = ramp(frame, marks[index + 1], marks[index + 1] + 13);
        return <span key={word} aria-hidden="true" style={{opacity: appear,
          transform: reduced ? undefined : `translateY(${(1 - appear) * 32}px)`}}>{word}</span>;
      })}
    </h1>
  </>;
}

function Channels({frame, marks, reduced}: {frame: number; marks: number[]; reduced: boolean}) {
  const available = marks.slice(1);
  const active = available.findLastIndex(mark => frame >= mark);
  const progress = ramp(frame, available[0], available[0] + 10);
  return <>
    {progress < 1 && <OpeningDevices frame={70} reduced={reduced} />}
    {active >= 0 && <ChannelDevices channel={active} opacity={progress} />}
    <div className="qp-labels">
      {channels.map(({title}, index) => {
        const appear = ramp(frame, available[index], available[index] + 13);
        const tilt = [-1.15, 0.75, -0.68][index];
        return <div key={title} className={`qp-label qp-label-${index}`} style={{
          opacity: appear, transform: reduced ? undefined : `translateX(${18 * (1 - appear)}px) rotate(${tilt}deg)`,
        }}>{title}</div>;
      })}
    </div>
  </>;
}

function Switching({frame, marks, length, reduced}: {frame: number; marks: number[]; length: number; reduced: boolean}) {
  const active = frame < marks[1] ? 2 : frame < marks[3] ? 0 : 1;
  const exit = ramp(frame, length - 11, length - 1);
  return <div style={{opacity: 1 - exit, transform: reduced ? undefined : `translateX(${-16 * exit}px)`}}>
    <ChannelDevices channel={active} phoneOffset={reduced ? 163 : 163 * ramp(frame, 0, 43)} />
    <div className="qp-stack">
      {[2, 0, 1].map((channel, index) => {
        const appear = ramp(frame, marks[index + 1], marks[index + 1] + 15);
        return <div key={channel} className="qp-stack-item" style={{
          left: index * 74, top: index * 95, opacity: appear,
          transform: reduced ? undefined : `translate(${-28 * (1 - appear)}px, ${-16 * (1 - appear)}px)`,
        }}><DemoInterface channel={channel} compact /></div>;
      })}
    </div>
    <h1 className="qp-switch">
      <span style={{opacity: ramp(frame, marks[1], marks[1] + 15)}}>TOO MANY<br />PLATFORMS.</span>
      <em style={{opacity: ramp(frame, marks[4], marks[4] + 16)}}>STILL SEARCHING.</em>
    </h1>
  </div>;
}

export function QuestionProblem({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const {scene, length} = entry;
  const marks = scene.visualCues.map(frames);
  if (scene.id === 'Q04') {
    const spokenEndFrame = Math.ceil(scene.beats![0].end * FPS);
    return <FullscreenQuestionTransition frame={frame} timing={{
      endFrame: length, spokenStartFrame: marks[1], spokenEndFrame, holdFrames: length - spokenEndFrame,
    }} design={{
      question: 'What if the right person is already on campus?',
      background: 'mint', foreground: 'mint-deep', entranceFrames: 13,
      lines: [
        {text: 'WHAT IF', x: 122, y: 102, size: 126, weight: 755, enter: 'up', entranceFrame: marks[1]},
        {text: 'THE RIGHT PERSON', x: 122, y: 224, size: 173, weight: 850, enter: 'up', entranceFrame: marks[2]},
        {text: 'IS ALREADY', x: 122, y: 421, size: 130, weight: 755, enter: 'up', entranceFrame: marks[3]},
        {text: 'ON CAMPUS?', x: 122, y: 555, size: 238, weight: 900, enter: 'up', entranceFrame: marks[4]},
      ],
    }} />;
  }
  const time = frame / FPS;
  const override = props.subtitleOverrides[scene.id];
  const cue = (override ?? scene.subtitles).findLastIndex(([start]) => time >= start);
  const caption = cue >= 0 && (override || time < (scene.beats?.[cue]?.end ?? Infinity))
    ? (override ?? scene.subtitles)[cue][1] : '';
  return <AbsoluteFill className="qp-frame">
    {scene.id === 'Q01' && <Situation frame={frame} marks={marks} length={length} reduced={reduced} />}
    {scene.id === 'Q02' && <Channels frame={frame} marks={marks} reduced={reduced} />}
    {scene.id === 'Q03' && <Switching frame={frame} marks={marks} length={length} reduced={reduced} />}
    {props.subtitles && caption && <p className="qp-caption">{caption}</p>}
  </AbsoluteFill>;
}
