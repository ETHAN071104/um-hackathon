import '@fontsource-variable/dm-sans';
import '@fontsource-variable/bricolage-grotesque';
import './theme/theme.css';
import './theme/editorial.css';
import './theme/features.css';
import './theme/lively.css';
import './theme/subtitles.css';
import {getAudioDurationInSeconds, getVideoMetadata} from '@remotion/media-utils';
import {Composition, Folder, getStaticFiles, registerRoot, staticFile, type CalculateMetadataFunction} from 'remotion';
import {AudioComposition, Technical} from './compositions/Technical';
import {Rednote, REDNOTE_FPS, REDNOTE_FRAMES, REDNOTE_H, REDNOTE_W} from './compositions/Rednote';
import {demoPresenterPath, narrationPath, recordingPath} from './audio/AudioLayers';
import {presenterSettings} from './components/PresenterVideo';
import {chapterCompositions, chapterSelection, chapterStoryScenes, defaults, featureScenes, featureSelection, FPS, getTimeline, HEIGHT, introductionSelection, liveDemoSelection, openingReveal, questionProblemSelection, questionScenes, scenes, socialImpactSelection, WIDTH, type VideoProps} from './timeline/timing';

const metadata: CalculateMetadataFunction<VideoProps> = async ({props}) => {
  const timeline = getTimeline(props);
  const available = new Set(getStaticFiles().map(({name}) => name));
  const wanted: string[] = [];
  if (props.audio.narrationSource !== 'none') {
    const source = props.audio.narrationSource;
    for (const entry of timeline.entries) wanted.push(narrationPath(entry, source));
  }
  if (props.audio.recordingAudioEnabled) {
    wanted.push(...timeline.entries.map(({scene}) => recordingPath(scene.id)), ...timeline.planned.map(({id}) => recordingPath(id)));
  }
  if (props.liveDemoPresenterAudio) {
    wanted.push(...timeline.entries.filter(({scene}) => liveDemoSelection.includes(scene.id)).map(({scene}) => demoPresenterPath(scene.id)));
  }
  const assetSeconds = Object.fromEntries(await Promise.all(
    wanted.filter((path) => available.has(path)).map(async (path) => [path, await getAudioDurationInSeconds(staticFile(path))] as const),
  ));
  const presenter = presenterSettings(props);
  if ((presenter.visible || presenter.audioEnabled) && available.has(presenter.path)
    && timeline.entries.some(({scene}) => questionProblemSelection.includes(scene.id))) {
    assetSeconds[presenter.path] = (await getVideoMetadata(staticFile(presenter.path))).durationInSeconds;
  }
  const teamMedia = timeline.entries.some(({scene}) => scene.id === 'I02')
    ? (props.teamMedia ?? []).filter(({path, visible}) => visible !== false && available.has(path)) : [];
  await Promise.all(teamMedia.filter(({kind}) => kind === 'presenter').map(async ({path}) => {
    assetSeconds[path] = (await getVideoMetadata(staticFile(path))).durationInSeconds;
  }));
  return {durationInFrames: timeline.durationInFrames, props: {...props, assetSeconds, teamMediaAssets: teamMedia.map(({path}) => path)}};
};

function RemotionRoot() {
  const specs = {fps: FPS, width: WIDTH, height: HEIGHT, calculateMetadata: metadata};
  const revised = {...defaults, selection: featureSelection};
  const natural = {...revised, naturalPace: true};
  const questions = {...natural, questionTransitions: true};
  const story = {...defaults, chapterStory: true, naturalPace: true};
  const full = {...questions, chapterStory: true, fullTimeline: true};
  const problem = {...defaults, selection: questionProblemSelection, naturalPace: true};
  const openingAndProblem = {...problem, selection: [openingReveal.id, ...problem.selection]};
  const presenterLayout = {...problem, presenterGuide: true};
  const intro = {...defaults, selection: introductionSelection, naturalPace: true};
  const team = {...intro, selection: ['I02'], audio: {...intro.audio, narrationSource: 'none' as const, musicEnabled: false, soundEffectsEnabled: false}};
  const teamLayout = {...team, teamLayoutGuide: true};
  const teamOverlay = {...team, teamOverlay: true};
  const socialImpact = {...defaults, selection: socialImpactSelection, naturalPace: true};
  const liveDemo = {...defaults, selection: liveDemoSelection, naturalPace: true};
  // S06/S07 hold Hui Xuan's own recording (5.4 s and 6.7 s), longer than the old AI slots.
  const impactReview = {...full, chapterStory: false, impactReview: true, timing: {...full.timing, S06: 5.7, S07: 7.0}};
  return <>
    <Composition id="CodeExplanation" component={Technical} defaultProps={defaults} durationInFrames={getTimeline(defaults).durationInFrames} {...specs} />
    <Composition id="FeatureDrivenTechnical" component={Technical} defaultProps={revised} durationInFrames={getTimeline(revised).durationInFrames} {...specs} />
    <Composition id="NaturalPaceTechnical" component={Technical} defaultProps={natural} durationInFrames={getTimeline(natural).durationInFrames} {...specs} />
    <Composition id="TechnicalQuestions" component={Technical} defaultProps={questions} durationInFrames={getTimeline(questions).durationInFrames} {...specs} />
    <Folder name="Technical-question-interludes">
      {questionScenes.map(({id, question}) => <Composition key={id} id={`Question${id}`} component={Technical}
        defaultProps={{...questions, selection: [id], questionOnly: true}} durationInFrames={question.endFrame} {...specs} />)}
    </Folder>
    <Composition id="T01VisualProof" component={Technical}
      defaultProps={{...defaults, selection: ['T01'], t01VisualProof: true}} durationInFrames={15 * FPS} {...specs} />
    <Composition id="UMateOpeningReveal" component={Technical}
      defaultProps={{...defaults, selection: [openingReveal.id], audio: {...defaults.audio, narrationSource: 'none'}}}
      durationInFrames={openingReveal.duration * FPS} {...specs} />
    <Composition id="UMateQuestionProblem" component={Technical} defaultProps={problem}
      durationInFrames={getTimeline(problem).durationInFrames} {...specs} />
    <Composition id="UMateOpeningAndQuestion" component={Technical} defaultProps={openingAndProblem}
      durationInFrames={getTimeline(openingAndProblem).durationInFrames} {...specs} />
    <Composition id="UMateQuestionPresenterLayout" component={Technical} defaultProps={presenterLayout}
      durationInFrames={getTimeline(presenterLayout).durationInFrames} {...specs} />
    <Composition id="UMateIntroduction" component={Technical} defaultProps={intro}
      durationInFrames={getTimeline(intro).durationInFrames} {...specs} />
    <Composition id="UMateTeamLayout" component={Technical} defaultProps={teamLayout}
      durationInFrames={getTimeline(teamLayout).durationInFrames} {...specs} />
    <Composition id="UMateTeamTypographyOverlay" component={Technical} defaultProps={teamOverlay}
      durationInFrames={getTimeline(teamOverlay).durationInFrames} {...specs} />
    <Composition id="UMateSocialImpact" component={Technical} defaultProps={socialImpact}
      durationInFrames={getTimeline(socialImpact).durationInFrames} {...specs} />
    {liveDemoSelection.length > 0 && <Composition id="UMateLiveDemonstration" component={Technical} defaultProps={liveDemo}
      durationInFrames={getTimeline(liveDemo).durationInFrames} {...specs} />}
    <Composition id="UMateStoryboardImpactReview" component={Technical} defaultProps={impactReview}
      durationInFrames={getTimeline(impactReview).durationInFrames} {...specs} />
    <Composition id="UMateRednote" component={Rednote} width={REDNOTE_W} height={REDNOTE_H} fps={REDNOTE_FPS} durationInFrames={REDNOTE_FRAMES} />
    <Composition id="UMateStoryboard" component={Technical} defaultProps={full} durationInFrames={getTimeline(full).durationInFrames} {...specs} />
    <Folder name="Feature-driven-scenes">
      {featureScenes.map(({id, duration}) => <Composition key={id} id={id} component={Technical}
        defaultProps={{...defaults, selection: [id]}} durationInFrames={duration * FPS} {...specs} />)}
    </Folder>
    <Folder name="Archived-technical-scenes">
      {scenes.map(({id, duration}) => <Composition key={id} id={id} component={Technical}
        defaultProps={{...defaults, selection: [id]}} durationInFrames={duration * FPS} {...specs} />)}
    </Folder>
    <Folder name="Chapters-07-09">
      {['07', '08', '09', 'all'].map((chapter) => {
        const id = chapter === 'all' ? 'Chapters07To09Story' : `Chapter${chapter}Story`;
        const chapterProps = {...story, selection: chapterStoryScenes
          .filter((scene) => chapter === 'all' || scene.chapter === chapter).map(({id}) => id)};
        return <Composition key={id} id={id} component={Technical} defaultProps={chapterProps}
          durationInFrames={getTimeline(chapterProps).durationInFrames} {...specs} />;
      })}
      {chapterCompositions.map(([id, chapter]) => {
        const chapterProps = {...defaults, selection: chapterSelection(chapter)};
        return <Composition key={id} id={id} component={Technical} defaultProps={chapterProps}
          durationInFrames={getTimeline(chapterProps).durationInFrames} {...specs} />;
      })}
    </Folder>
    <Composition id="AudioTimeline" component={AudioComposition} defaultProps={defaults} durationInFrames={getTimeline(defaults).durationInFrames} {...specs} />
  </>;
}

registerRoot(RemotionRoot);
