import type {ReactNode} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {ramp, useReducedMotion} from '../../components/Motion';
import {TeamMediaLayer, teamMediaRegion} from '../../components/TeamMediaLayer';
import info from '../../timeline/introduction-script.json';
import {frames, type TimedScene, type VideoProps} from '../../timeline/timing';
import './introduction.css';

function Line({frame, start, className, children}: {frame: number; start: number; className: string; children: ReactNode}) {
  const reduced = useReducedMotion();
  const progress = ramp(frame, start, start + 15);
  return <span className={`intro-line ${className}`}>
    <span style={{opacity: progress, transform: reduced ? undefined : `translateY(${(1 - progress) * 69}%)`}}>{children}</span>
  </span>;
}

export function Introduction({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const frame = useCurrentFrame();
  const reduced = useReducedMotion();
  const {scene, length} = entry;
  const marks = scene.visualCues.map(frames);
  if (scene.id === 'I01') {
    const mascot = ramp(frame, marks[4], marks[4] + 21);
    return <AbsoluteFill className="intro-frame intro-answer">
      <h1 className="intro-answer-title">
        <Line frame={frame} start={marks[1]} className="intro-answer-why">THAT’S WHY</Line>
        <Line frame={frame} start={marks[2]} className="intro-answer-built">WE BUILT</Line>
        <Line frame={frame} start={marks[3]} className="intro-answer-brand">{info.project}<span>.</span></Line>
      </h1>
      <Img src={staticFile('assets/mascot.jpg')} alt="UMate mascot" className="intro-answer-mascot"
        style={{opacity: mascot, transform: reduced ? undefined : `scale(${0.92 + mascot * 0.08})`}} />
    </AbsoluteFill>;
  }
  if (scene.id === 'I02') {
    const team = {...info.team, ...props.team};
    const identity = ramp(frame, marks[4] + 10, marks[4] + 27);
    return <AbsoluteFill className={`intro-frame intro-team${props.teamOverlay ? ' intro-team-alpha' : ''}`}>
      {!props.teamOverlay && <>
        <div className="intro-team-surface" style={teamMediaRegion} />
        <TeamMediaLayer length={length} props={props} />
      </>}
      <p className="intro-team-kicker" style={{opacity: ramp(frame, marks[1], marks[1] + 14)}}>THE PEOPLE BEHIND UMATE</p>
      <h1 className="intro-team-title">
        <Line frame={frame} start={marks[2]} className="intro-team-meet">MEET</Line>
        <Line frame={frame} start={marks[3]} className="intro-team-the">THE</Line>
        <Line frame={frame} start={marks[4]} className="intro-team-team"><b>TEAM.</b></Line>
      </h1>
      {(team.name.trim() || team.groupNumber.trim()) && <div className="intro-team-identity" style={{opacity: identity}}>
        {team.name.trim() && <strong>{team.name}</strong>}
        {team.groupNumber.trim() && <span>Group {team.groupNumber}</span>}
      </div>}
    </AbsoluteFill>;
  }
  const [campus, student] = info.track.name.split(' & ');
  return <AbsoluteFill className="intro-frame intro-track" aria-label={`Track ${info.track.number} — ${info.track.name}`}>
    <p className="intro-competition" style={{opacity: ramp(frame, 0, 13)}}>{info.competition}</p>
    <h1 className="intro-track-title">
      <Line frame={frame} start={marks[1]} className="intro-track-label">TRACK</Line>
      <Line frame={frame} start={marks[2]} className="intro-track-number">{String(info.track.number).padStart(2, '0')}</Line>
      <Line frame={frame} start={marks[3]} className="intro-track-name">{campus}<br />&amp; {student.split(' ')[0]}<br />{student.split(' ')[1]}.</Line>
    </h1>
  </AbsoluteFill>;
}
