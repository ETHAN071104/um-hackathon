import type {Scene, VideoProps} from '../timeline/timing';

export function Captions({scene, time, scale, props}: {scene: Scene; time: number; scale: number; props: VideoProps}) {
  const overrides = props.subtitleOverrides[scene.id];
  const human = props.audio.narrationSource === 'human';
  const multiplier = !overrides && (human || !props.naturalPace) ? scale : 1;
  const index = (overrides ?? scene.subtitles).findLastIndex(([at]) => at * multiplier <= time);
  const cue = (overrides ?? scene.subtitles)[index];
  const measured = scene.beats?.[index];
  const inside = human || overrides || !measured || time < measured.end;
  return <footer className="frame-footer">
    {props.subtitles && cue && inside ? <div className="subtitle">{cue[1]}</div> : null}
  </footer>;
}
