"""Replay the encoded Chapter 05 with real browser timing and capture visual checkpoints."""
import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

HTML = '''<!doctype html><meta charset="utf-8"><title>UMate Chapter 05 review</title>
<style>body{margin:0;background:#201d1b}video{display:block;width:100vw;height:100vh}button{position:absolute;z-index:1;left:16px;top:16px}</style>
<button>Play full Chapter 05</button><video preload="auto" src="umate-live-demo-preview-ai.mp4"></video>
<script>
const video = document.querySelector('video');
const button = document.querySelector('button');
const checkpoints = __REVIEW_CHECKPOINTS__;
const recordings = [];
const events = [];
const canvas = Object.assign(document.createElement('canvas'), {width: 1280, height: 720});
const ctx = canvas.getContext('2d');
let next = 0;
let start = 0;
const capture = (now, frame) => {
  if (frame.mediaTime >= checkpoints[next]?.at) {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    recordings.push({...checkpoints[next], time:frame.mediaTime, image:canvas.toDataURL('image/jpeg', .9)});
    next++;
  }
  video.requestVideoFrameCallback(capture);
};
for (const type of ['playing', 'waiting', 'stalled', 'seeking', 'ratechange', 'error'])
  video.addEventListener(type, () => events.push({type, time:video.currentTime}));
button.onclick = async () => {
  start = performance.now();
  video.playbackRate = 1;
  await video.play();
  button.remove();
  video.requestVideoFrameCallback(capture);
};
video.onended = () => {
  const quality = video.getVideoPlaybackQuality();
  window.review = {duration:video.duration, playbackRate:video.playbackRate, elapsed:(performance.now()-start)/1000,
    dimensions:[video.videoWidth, video.videoHeight], events:events,
    totalVideoFrames:quality.totalVideoFrames, droppedVideoFrames:quality.droppedVideoFrames, recordings};
};
</script>'''


class LocalMedia(SimpleHTTPRequestHandler):
    def __init__(self, *args, checkpoints, **kwargs):
        self.checkpoints = checkpoints
        super().__init__(*args, **kwargs)

    def do_GET(self):
        if self.path != '/review':
            return super().do_GET()
        body = HTML.replace('__REVIEW_CHECKPOINTS__', json.dumps(self.checkpoints)).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def review_checkpoints(output):
    cues = json.loads((output / 'umate-live-demo-sync.json').read_text())
    checkpoints = [dict(at=(cue['audioStart'] + cue['audioEnd']) / 2,
                        scene=cue['scene'], cue=index, text=cue['text'])
                   for index, cue in enumerate(cues, 1)]
    facts = ('profile_review', 'profile_saved', 'manual', 'review', 'matching', 'invite1',
             'reply2', 'reply3', 'summary', 'resolved', 'academic_form', 'hackathon_consent',
             'ride_consent', 'connections')
    project_timeline = Path(__file__).resolve().parents[1] / 'src/timeline'
    timeline = json.loads((project_timeline / 'live-demo.json').read_text())
    all_shots = json.loads((project_timeline / 'live-demo-shots.json').read_text())
    for scene in timeline:
        for shot in all_shots[scene['id']]:
            start = (scene['startFrame'] + shot['from']) / 30
            if shot['evidence'] in facts:
                at = start + shot['length'] / 30 * .68
                checkpoints.append(dict(at=at, evidence=shot['evidence']))
            for related in shot.get('related', []):
                if related['evidence'] in facts:
                    source_local = related['source'] - shot['sourceFrom'] + shot['startHold']
                    at = start + min(shot['length'] / 30 - .16, source_local + .22)
                    checkpoints.append(dict(at=at, evidence=related['evidence']))
    return sorted(checkpoints, key=lambda point: point['at'])


def review(output):
    checkpoints = review_checkpoints(output)
    chrome = Path(os.environ.get('RETRIEVER_CHROME_PATH', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalMedia, directory=output, checkpoints=checkpoints)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                options = {'executable_path': str(chrome)} if chrome.is_file() else {}
                browser = playwright.chromium.launch(headless=True, **options)
                try:
                    page = browser.new_page(viewport={'width': 1280, 'height': 720})
                    page.goto(f'http://127.0.0.1:{server.server_port}/review')
                    page.get_by_role('button', name='Play full Chapter 05').click()
                    page.wait_for_function('document.querySelector("video").currentTime >= 40', timeout=50000)
                    print('Playback reached 40 seconds at 1×.', flush=True)
                    page.wait_for_function('document.querySelector("video").currentTime >= 80', timeout=50000)
                    print('Playback reached 80 seconds at 1×.', flush=True)
                    page.wait_for_function('window.review !== undefined', timeout=50000)
                    report = page.evaluate('window.review')
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    assert report['dimensions'] == [1920, 1080]
    assert report['playbackRate'] == 1
    assert abs(report['elapsed'] - report['duration']) < 2
    assert not [e for e in report['events'] if e['type'] in ('error', 'seeking', 'stalled', 'ratechange')]
    assert not [e for e in report['events'] if e['type'] == 'waiting' and e['time'] > 0.1]
    recordings = report.pop('recordings')
    assert len(recordings) == len(checkpoints)
    assert all(0 <= item['time'] - item['at'] < 0.22 for item in recordings)
    stills = output / 'playback-frames'
    stills.mkdir(exist_ok=True)
    report['checkpoints'] = []
    for index, row in enumerate(recordings, 1):
        name = f'{index:02}-{row["time"]:.2f}s.jpg'
        (stills / name).write_bytes(base64.b64decode(row['image'].split(',', 1)[1]))
        row.pop('image')
        report['checkpoints'].append({**row, 'image': name})
    (output / 'playback-verification.json').write_text(json.dumps(report, indent=2) + '\n')
    print(f'Completed {report["duration"]:.2f}s actual playback and all {len(checkpoints)} visual checkpoints', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    review(parser.parse_args().output.resolve())
