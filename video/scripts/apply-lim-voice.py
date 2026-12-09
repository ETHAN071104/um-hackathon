#!/usr/bin/env python3
"""Put Hui Xuan's own recording into the scenes she narrates (replaces the AI take; the original is kept as *.before-lim.wav).
Clips: public/voiceover/human/lim/lim-01..12.wav. Run from video/: python3 scripts/apply-lim-voice.py"""
import json, os, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS = os.path.join(ROOT, 'public/voiceover/human/lim')
AI = os.path.join(ROOT, 'public/voiceover/ai')
TL = os.path.join(ROOT, 'src/timeline')
LEAD = 0.09  # each clip carries ~0.1 s of room before the first word
# scene -> (timeline file, audio path, [(clip number, subtitle/beat index, start in scene seconds)])
PLAN = {
  'Q01': ('question-problem', 'question-problem/Q01.wav', [(3, 0)]),
  'Q02': ('question-problem', 'question-problem/Q02.wav', [(4, 0), (5, 1), (6, 2)]),
  'Q03': ('question-problem', 'question-problem/Q03.wav', [(7, 0)]),
  'Q04': ('question-problem', 'question-problem/Q04.wav', [(8, 0)]),
  'I01': ('introduction', 'introduction/I01.wav', [(9, 0)]),
  'I02': ('introduction', 'introduction/I02.wav', [(2, 0), (1, None, 2.6)]),
  'I03': ('introduction', 'introduction/I03.wav', [(10, 0)]),
  'S06': ('social-impact', 'social-impact/S06.wav', [(11, 0)]),
  'S07': ('social-impact', 'social-impact/S07.wav', [(12, 0)]),
}
def dur(p):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]).decode())
data = {}
for f in {v[0] for v in PLAN.values()}:
    path = os.path.join(TL, f + '.json')
    if not os.path.exists(path + '.before-lim.bak'): shutil.copy(path, path + '.before-lim.bak')
    data[f] = (path, json.load(open(path)))
for sid, (f, rel, items) in PLAN.items():
    scenes = {s['id']: s for s in data[f][1]}
    scene = scenes[sid]
    out = os.path.join(AI, rel)
    if not os.path.exists(out.replace('.wav', '.before-lim.wav')): shutil.copy(out, out.replace('.wav', '.before-lim.wav'))
    inputs, parts, ends = [], [], []
    for k, item in enumerate(items):
        clip, bi = item[0], item[1]
        at = item[2] if len(item) > 2 else scene['beats'][bi]['start']
        clip_path = os.path.join(CLIPS, f'lim-{clip:02d}.wav'); d = dur(clip_path)
        start = max(0.0, at - LEAD)
        inputs += ['-i', clip_path]
        parts.append(f'[{k}:a]adelay={int(start*1000)}:all=1[a{k}]')
        ends.append(start + d)
        if bi is not None:
            b = scene['beats'][bi]; b['audioSeconds'] = round(d, 4); b['end'] = round(at + d, 4)
    total = max(ends) + 0.15
    mix = ''.join(f'[a{k}]' for k in range(len(items)))
    flt = ';'.join(parts) + f';{mix}amix=inputs={len(items)}:normalize=0:duration=longest,apad,atrim=end={total:.3f}[o]'
    subprocess.check_call(['ffmpeg','-v','error','-y',*inputs,'-filter_complex',flt,'-map','[o]','-ar','48000','-ac','1','-c:a','pcm_s16le',out])
    print(f'{sid}: {total:.2f}s  (scene slot {scene["duration"]:.2f}s)')
for path, obj in data.values():
    json.dump(obj, open(path, 'w'), indent=2, ensure_ascii=False); open(path, 'a').write('\n')
print('Done. Originals kept as *.before-lim.wav and *.before-lim.bak')
