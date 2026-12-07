import {Img, OffthreadVideo, Sequence, staticFile} from 'remotion';
import {frames, type VideoProps} from '../timeline/timing';

export type TeamMediaItem = {
  path: string;
  kind: 'group' | 'portrait' | 'presenter';
  visible?: boolean;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  fit?: 'cover' | 'contain';
  crop?: string;
  startFrame?: number;
  endFrame?: number;
  sourceStartFrame?: number;
  audioEnabled?: boolean;
};

export const teamMediaRegion = {left: 1004, top: 0, width: 916, height: 1080};

export function teamMediaPlacements(length: number, props: VideoProps) {
  const region = teamMediaRegion;
  return (props.teamMedia ?? []).flatMap((item) => {
    if (item.visible === false || !props.teamMediaAssets?.includes(item.path)) return [];
    const moving = item.kind === 'presenter';
    const trimBefore = Math.max(0, Math.round(item.sourceStartFrame ?? 0));
    const start = Math.max(0, Math.round(item.startFrame ?? 0));
    const assetLength = moving ? frames(props.assetSeconds[item.path]) - trimBefore : Infinity;
    const duration = Math.min(length, Math.round(item.endFrame ?? length), start + assetLength) - start;
    if (!(duration > 0)) return [];
    const width = Math.min(region.width, Math.max(1, item.width ?? region.width));
    const height = Math.min(region.height, Math.max(1, item.height ?? region.height));
    const left = Math.min(region.left + region.width - width, Math.max(region.left, item.left ?? region.left));
    const top = Math.min(region.top + region.height - height, Math.max(region.top, item.top ?? region.top));
    return [{item, start, duration, trimBefore, box: {left, top, width, height}}];
  });
}

export function TeamMediaLayer({length, props}: {length: number; props: VideoProps}) {
  return <>
    {teamMediaPlacements(length, props).map(({item, start, duration, trimBefore, box}, index) => {
      const style = {display: 'block', width: '100%', height: '100%', objectFit: item.fit ?? 'cover', objectPosition: item.crop ?? '50% 50%'};
      return <Sequence key={`${item.path}-${index}`} from={start} durationInFrames={duration} layout="none" name={`Team media · ${item.kind}`}>
        <div style={{position: 'absolute', ...box, overflow: 'hidden'}}>
          {item.kind === 'presenter'
            ? <OffthreadVideo src={staticFile(item.path)} trimBefore={trimBefore} muted style={style} />
            : <Img src={staticFile(item.path)} style={style} alt="" />}
        </div>
      </Sequence>;
    })}
    {props.teamLayoutGuide && <div className="intro-team-guide" style={teamMediaRegion}>
      <strong>TEAM MEDIA SAFE AREA</strong>
      <span>Group photo · member portraits · presenter video</span>
      <span>{teamMediaRegion.width} × {teamMediaRegion.height} px · x {teamMediaRegion.left}, y {teamMediaRegion.top}</span>
    </div>}
  </>;
}
