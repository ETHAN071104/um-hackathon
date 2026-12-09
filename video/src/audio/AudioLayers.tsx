import {Fragment} from 'react';
import {Html5Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {frames, introductionScenes, introductionSelection, liveDemoSelection, liveDemoStart, openingReveal, questionProblemScenes, questionProblemSelection, socialImpactSelection, type VideoProps, type TimedScene, type NarrationSource} from '../timeline/timing';
import {presenterPlacement, presenterSettings} from '../components/PresenterVideo';
import {teamMediaPlacements} from '../components/TeamMediaLayer';
import voiceTiming from '../timeline/voice-timing.json';
import chapterVoiceTiming from '../timeline/chapter-voice-timing.json';
import featureVoiceTiming from '../timeline/feature-voice-timing.json';
import extendedErrorVoice from '../timeline/extended-error-voice.json';

const aiCues: Record<string, {start: number; end: number; rate: number}[]> = {...voiceTiming, ...chapterVoiceTiming, ...featureVoiceTiming};
const loopSeconds = 32;
const effectFrames = frames(0.28);
export const music = 'audio/music/study-loop.wav';
export const recordingPath = (id: string) => `recordings/${id}.wav`;
export const demoPresenterPath = (id: string) => `recordings/live-demo/presenter/${id}.wav`;

type Timeline = ReturnType<typeof import('../timeline/timing').getTimeline>;
type Interval = {from: number; to: number};

function aiTake({scene, length}: TimedScene) {
  if (scene.id === 'E02' && length === frames(extendedErrorVoice.duration)) {
    return extendedErrorVoice;
  }
  return {path: scene.ai, cues: scene.beats ?? aiCues[scene.id] ?? []};
}

export function narrationPath(entry: TimedScene, source: Exclude<NarrationSource, 'none'>) {
  return source === 'ai' ? aiTake(entry).path : entry.scene.human;
}

function narrationIntervals(entries: TimedScene[], props: VideoProps): Interval[] {
  return entries.flatMap((entry) => {
    const {scene, from, length} = entry;
    const {narrationSource} = props.audio;
    if (narrationSource === 'none' || !props.assetSeconds[narrationPath(entry, narrationSource)]) return [];
    if (narrationSource === 'human') {
      return [{from, to: from + Math.min(length, frames(props.assetSeconds[scene.human]))}];
    }
    const take = aiTake(entry);
    return take.cues.filter(({start}) => frames(start) < length)
      .map(({start, end}) => ({from: from + frames(start), to: from + Math.min(length, frames(end))}));
  });
}

export function AudioLayers({props, timeline}: {props: VideoProps; timeline: Timeline}) {
  const {durationInFrames} = useVideoConfig();
  const {audio, assetSeconds} = props;
  const {narrationSource, narrationVolume} = audio;
  const settings = presenterSettings(props);
  const presenter = settings.audioEnabled ? presenterPlacement(timeline.entries, settings, assetSeconds[settings.path], false) : null;
  const teamEntry = timeline.entries.find(({scene}) => scene.id === 'I02');
  const teamVoice = teamEntry && teamMediaPlacements(teamEntry.length, props)
    .find(({item}) => item.kind === 'presenter' && item.audioEnabled);
  const demoPresenterEntries = props.liveDemoPresenterAudio ? timeline.entries.filter(({scene}) =>
    liveDemoSelection.includes(scene.id) && assetSeconds[demoPresenterPath(scene.id)]) : [];
  const narrationEntries = timeline.entries.filter(({scene}) =>
    !(presenter && questionProblemSelection.includes(scene.id)) && !(teamVoice && scene.id === 'I02')
    && !demoPresenterEntries.some((entry) => entry.scene.id === scene.id));
  const intervals = audio.ducking && narrationVolume > 0 ? narrationIntervals(narrationEntries, props) : [];
  if (audio.ducking && presenter) intervals.push({from: presenter.from, to: presenter.from + presenter.duration});
  const teamVoiceFrom = (teamEntry?.from ?? 0) + (teamVoice?.start ?? 0);
  if (audio.ducking && teamVoice) intervals.push({from: teamVoiceFrom, to: teamVoiceFrom + teamVoice.duration});
  const demoPresenters = demoPresenterEntries.map(({scene, from, length}) => ({id: scene.id, from,
    length: Math.min(length, frames(assetSeconds[demoPresenterPath(scene.id)]))}));
  if (audio.ducking) intervals.push(...demoPresenters.map(({from, length}) => ({from, to: from + length})));
  const musicVolume = (frame: number) => {
    let duck = 1;
    for (const {from, to} of intervals) {
      const envelope = Math.max(0, Math.min(1, (frame - from + 6) / 6, (to + 9 - frame) / 9));
      duck = Math.min(duck, 1 - 0.54 * envelope);
    }
    const fade = Math.max(0, Math.min(1, (frame + 1) / frames(0.5), (durationInFrames - frame) / frames(1.1)));
    return audio.musicVolume * duck * fade;
  };
  const recordingSlots = [
    ...timeline.entries.map(({scene, from, length}) => ({id: scene.id, from, length})),
    ...timeline.planned.map(({id, from, seconds}) => ({id, from, length: frames(seconds)})),
  ];
  const loopFrames = frames(loopSeconds);
  const firstScene = timeline.entries[0]?.scene;
  const questionStart = frames(openingReveal.duration);
  const introStart = questionStart + questionProblemScenes.reduce((total, scene) => total + frames(scene.duration), 0);
  const impactStart = introStart + introductionScenes.reduce((total, scene) => total + frames(scene.duration), 0);
  const sectionStart = firstScene && liveDemoSelection.includes(firstScene.id) ? liveDemoStart
    : firstScene && socialImpactSelection.includes(firstScene.id) ? impactStart
    : firstScene && introductionSelection.includes(firstScene.id) ? introStart
      : firstScene && questionProblemSelection.includes(firstScene.id) ? questionStart : 0;
  const musicOffset = sectionStart && firstScene ? (sectionStart + firstScene.startFrame) % loopFrames : 0;
  const loops = Math.ceil((durationInFrames + musicOffset) / loopFrames);

  return <>
    {narrationSource !== 'none' && narrationVolume > 0 && narrationEntries.map((entry) => {
      const {scene, from, length} = entry;
      const path = narrationPath(entry, narrationSource);
      if (!assetSeconds[path]) return null;
      return <Sequence key={scene.id} from={from} durationInFrames={length} name={`Narration · ${scene.id}`}>
        <Html5Audio src={staticFile(path)} volume={narrationVolume} playbackRate={1} />
      </Sequence>;
    })}
    {presenter && <Sequence from={presenter.from} durationInFrames={presenter.duration} name="Presenter audio">
      <Html5Audio src={staticFile(settings.path)} trimBefore={presenter.trimBefore} playbackRate={1} />
    </Sequence>}
    {teamVoice && <Sequence from={teamVoiceFrom} durationInFrames={teamVoice.duration} name="Team presenter audio">
      <Html5Audio src={staticFile(teamVoice.item.path)} trimBefore={teamVoice.trimBefore} playbackRate={1} />
    </Sequence>}
    {demoPresenters.filter(({length}) => length > 0).map(({id, from, length}) => <Sequence key={id} from={from} durationInFrames={length} name={`Demo presenter · ${id}`}>
      <Html5Audio src={staticFile(demoPresenterPath(id))} playbackRate={1} />
    </Sequence>)}
    {audio.musicEnabled && audio.musicVolume > 0 && Array.from({length: loops}, (_, index) => {
      const from = Math.max(0, index * loopFrames - musicOffset);
      const trimBefore = index === 0 ? musicOffset : 0;
      return <Sequence
        key={from}
        from={from}
        durationInFrames={Math.min(loopFrames - trimBefore, durationInFrames - from)}
        name="Music · Study loop"
        style={{
          translate: '50px 0px'
        }}
      >
        <Html5Audio src={staticFile(music)} trimBefore={trimBefore} volume={(frame) => musicVolume(frame + from)} />
      </Sequence>;
    })}
    {audio.soundEffectsEnabled && audio.soundEffectsVolume > 0 && timeline.entries.map(({scene, from, length, scale}) =>
      <Fragment key={scene.id}>{scene.effects?.map(([seconds, name]) => {
        const cue = frames(seconds * (props.naturalPace && narrationSource !== 'human' ? 1 : scale));
        if (cue >= length) return null;
        return <Sequence key={seconds} from={from + cue} durationInFrames={Math.min(effectFrames, length - cue)} name={`SFX · ${name}`}>
          <Html5Audio src={staticFile(`audio/sfx/${name}.wav`)} volume={audio.soundEffectsVolume} />
        </Sequence>;
      })}</Fragment>)}
    {audio.recordingAudioEnabled && audio.recordingAudioVolume > 0 && recordingSlots.map(({id, from, length}) => {
      const path = recordingPath(id);
      if (!assetSeconds[path]) return null;
      return <Sequence key={id} from={from} durationInFrames={length} name={`Application audio · ${id}`}>
        <Html5Audio src={staticFile(path)} volume={audio.recordingAudioVolume} />
      </Sequence>;
    })}
  </>;
}
