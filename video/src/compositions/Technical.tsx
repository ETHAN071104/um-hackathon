import {useEffect} from 'react';
import {AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, useDelayRender} from 'remotion';
import {AudioLayers} from '../audio/AudioLayers';
import {Captions} from '../components/Captions';
import {Code} from '../components/Code';
import {MotionPreference, Reveal} from '../components/Motion';
import {PresenterVideo} from '../components/PresenterVideo';
import {codeScenes} from '../scenes/code/CodeScenes';
import {FeatureFrame} from '../scenes/features/FeatureFrame';
import {ChapterFrame} from '../scenes/chapters/ChapterFrame';
import {implementationScenes} from '../scenes/implementation/ImplementationScenes';
import {OpeningReveal} from '../scenes/opening/OpeningReveal';
import {QuestionProblem} from '../scenes/intro/QuestionProblem';
import {Introduction} from '../scenes/intro/Introduction';
import {LiveDemo} from '../scenes/demo/LiveDemo';
import {SocialImpact} from '../scenes/impact/SocialImpact';
import {FPS, frames, getTimeline, openingReveal, type TimedScene, type Placeholder, type VideoProps} from '../timeline/timing';

const contents = {...codeScenes, ...implementationScenes};

function FontGate() {
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  useEffect(() => {
    const handle = delayRender('Load original UMate typefaces');
    Promise.all([
      document.fonts.load('600 30px "DM Sans Variable"'),
      document.fonts.load('700 76px "Bricolage Grotesque Variable"'),
    ]).then(() => continueRender(handle), cancelRender);
  }, [continueRender, delayRender, cancelRender]);
  return null;
}

function Wordmark({chapter}: {chapter: string}) {
  return <header className="brand-row">
    <div className="wordmark"><Img src={staticFile('assets/mascot.jpg')} alt="" />UMate</div>
    <span className="chapter">{chapter}</span>
  </header>;
}

function SceneFrame({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const {scene, scale} = entry;
  const frame = useCurrentFrame();
  const seconds = frame / FPS;
  const time = seconds / scale;
  const beat = scene.visualCues.findLastIndex((cue) => cue <= time);
  const since = time - scene.visualCues[beat];
  const content = contents[scene.id as keyof typeof contents]({beat, time, since});
  return <AbsoluteFill className="frame dark-video-bars">
    <Wordmark chapter={scene.chapter} />
    <div className="frame-title"><h1>{scene.title}</h1><p>{scene.deck}</p></div>
    <div className={`stage ${content.layout ?? ''}`}>
      <div className="code-stack">{content.code.map((excerpt) => <Code key={excerpt.id} excerpt={excerpt} elapsed={since} />)}</div>
      {content.diagram}
    </div>
    <Captions scene={scene} time={seconds} scale={scale} props={props} />
  </AbsoluteFill>;
}

/* Scenes that draw their own layout (introduction, social impact) get the same caption pill, lifted clear of their artwork. */
const captionLift: Record<string, {bottom?: number; left?: number}> = {I01: {bottom: 30, left: 470}, I02: {bottom: 30}, S04: {bottom: 84}, S06: {bottom: 84}, S07: {bottom: 84}};
function CaptionOverlay({entry, props}: {entry: TimedScene; props: VideoProps}) {
  const frame = useCurrentFrame();
  return <Captions scene={entry.scene} time={frame / FPS} scale={entry.scale} props={props} place={captionLift[entry.scene.id]} />;
}

function PlaceholderFrame({item, homeHandoff}: {item: Placeholder; homeHandoff?: boolean}) {
  const frame = useCurrentFrame();
  if (homeHandoff && frame < FPS) {
    return <AbsoluteFill className="frame">
      <Img src={staticFile('assets/feature-home.png')} alt="Recorded UMate homepage"
        style={{width: '100%', height: '100%', objectFit: 'contain'}} />
    </AbsoluteFill>;
  }
  return <AbsoluteFill className="frame">
    <Wordmark chapter="Storyboard placeholder" />
    <div className="frame-title" style={{top: 290, maxWidth: 1350}}>
      <Reveal time={frame / FPS}><h1>{item.title}</h1><p>Planned scene · {item.seconds} seconds</p></Reveal>
    </div>
  </AbsoluteFill>;
}

export function Technical(props: VideoProps) {
  const timeline = getTimeline(props);
  return <MotionPreference value={props.reducedMotion}>
    <FontGate />
    {timeline.planned.map((item) => <Sequence key={item.id} from={item.from} durationInFrames={frames(item.seconds)} name={item.title}>
      <PlaceholderFrame item={item} homeHandoff={props.impactReview && item.id === 'D01'} />
    </Sequence>)}
    {timeline.entries.map((entry) => <Sequence key={entry.scene.id} from={entry.from} durationInFrames={entry.length} name={entry.scene.title}>
      {entry.scene.id === openingReveal.id
        ? <OpeningReveal />
        : entry.scene.id.startsWith('Q')
          ? <QuestionProblem entry={entry} props={props} />
          : entry.scene.id.startsWith('I')
            ? <><Introduction entry={entry} props={props} /><CaptionOverlay entry={entry} props={props} /></>
            : entry.scene.id.startsWith('S')
              ? <><SocialImpact entry={entry} /><CaptionOverlay entry={entry} props={props} /></>
              : entry.scene.id.startsWith('D')
                ? <LiveDemo entry={entry} props={props} />
                : entry.scene.id.startsWith('C')
                  ? <SceneFrame entry={entry} props={props} />
                  : entry.scene.id.startsWith('T')
                    ? <FeatureFrame entry={entry} props={props} />
                    : <ChapterFrame entry={entry} props={props} />}
    </Sequence>)}
    <PresenterVideo entries={timeline.entries} props={props} />
    <AudioLayers props={props} timeline={timeline} />
  </MotionPreference>;
}

export function AudioComposition(props: VideoProps) {
  return <AudioLayers props={props} timeline={getTimeline(props)} />;
}
