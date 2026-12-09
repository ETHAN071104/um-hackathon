"""Synthesises the punchy sound effects and the 40 s beat for the REDnote cut (numpy only, no samples needed).
Run:  python3 scripts/rednote_audio.py   ->  public/audio/rednote/*.wav"""
import numpy as np, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio', 'rednote')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def t_(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.005, d=0.2, power=3.0):
    t = np.arange(n) / SR
    return np.minimum(t / max(a, 1e-4), 1) * np.exp(-t / max(d, 1e-4)) ** 1
def sine(f, t): return np.sin(2 * np.pi * f * t)
def sweep(f0, f1, d, curve=3.0):
    t = t_(d); k = (t / d) ** (1 / curve) if curve != 1 else t / d
    f = f0 + (f1 - f0) * k
    return np.sin(2 * np.pi * np.cumsum(f) / SR), t
def lp(x, n):  # moving-average low-pass
    return np.convolve(x, np.ones(n) / n, mode='same')
def hp(x, n): return x - lp(x, n)
def norm(x, peak=0.9): return x / (np.max(np.abs(x)) + 1e-9) * peak
def save(name, x, peak=0.9):
    x = norm(x, peak); x = np.clip(x, -1, 1)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())

def pop():
    s, t = sweep(900, 180, 0.16, 2); return s * np.exp(-t / 0.045)
def boing():
    d = 0.6; t = t_(d); f = 260 + 520 * np.exp(-t / 0.12) * np.cos(2 * np.pi * 9 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
def whoosh():
    d = 0.55; t = t_(d); n = rng.standard_normal(len(t))
    a = lp(n, 6) * np.sin(np.pi * t / d) ** 2
    return a + 0.5 * lp(n, 40) * np.sin(np.pi * t / d) ** 3
def boom():
    s, t = sweep(130, 32, 0.9, 3); k = s * np.exp(-t / 0.35)
    crack = hp(rng.standard_normal(len(t)), 4) * np.exp(-t / 0.03) * 0.6
    return k * 1.2 + crack + lp(rng.standard_normal(len(t)), 30) * np.exp(-t / 0.4) * 0.35
def slam():
    s, t = sweep(220, 40, 0.5, 3); k = s * np.exp(-t / 0.16)
    return k + hp(rng.standard_normal(len(t)), 3) * np.exp(-t / 0.05) * 0.9
def ding():
    t = t_(1.1); x = 0
    for f, a in ((1318.5, 1), (2637, .45), (3951, .2), (1975, .3)): x = x + a * sine(f, t) * np.exp(-t / (0.35 if f < 2000 else 0.18))
    return x
def sparkle():
    out = np.zeros(int(SR * 0.9))
    for i, f in enumerate((1568, 1976, 2349, 3136, 3951)):
        t = t_(0.5); n = int(SR * 0.07 * i); x = (sine(f, t) + .3 * sine(f * 2, t)) * np.exp(-t / 0.12)
        out[n:n + len(x)] += x[:len(out) - n]
    return out
def womp():
    out = np.zeros(int(SR * 1.5))
    for i, (f0, f1, st, d) in enumerate(((233, 220, 0, .28), (220, 207, .3, .28), (207, 196, .6, .28), (196, 150, .9, .55))):
        t = t_(d); f = f0 + (f1 - f0) * t / d + 3 * np.sin(2 * np.pi * 6 * t) * (i == 3)
        ph = np.cumsum(f) * 2 * np.pi / SR; x = sum(np.sin(h * ph) / h for h in range(1, 7)) * np.minimum(t / .02, 1) * (1 - 0.3 * t / d)
        x = lp(x, 8) * np.exp(-t / (d * 1.6)); n = int(SR * st); out[n:n + len(x)] += x[:len(out) - n]
    return out
def riser(d=2.7):
    t = t_(d); f = 180 * (2400 / 180) ** (t / d)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * hp(rng.standard_normal(len(t)), 5)
    return s * (t / d) ** 2.2
def click():
    t = t_(0.12); return (hp(rng.standard_normal(len(t)), 3) * np.exp(-t / 0.006) + sine(1800, t) * np.exp(-t / 0.01) * .6)
def snap():
    s, t = sweep(1400, 500, 0.12, 2); return s * np.exp(-t / 0.03)
def stab():  # major chord hit for the reveal
    t = t_(0.9); x = 0
    for f in (261.6, 329.6, 392.0, 523.3): x = x + (np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t)) * np.exp(-t / 0.4)
    return x
def stamp():
    s, t = sweep(300, 60, 0.4, 3); return s * np.exp(-t / 0.1) * 1.1 + hp(rng.standard_normal(len(t)), 4) * np.exp(-t / 0.04)
def tick():
    t = t_(0.08); return sine(2100, t) * np.exp(-t / 0.012)

for name, fn in dict(pop=pop, boing=boing, whoosh=whoosh, boom=boom, slam=slam, ding=ding, sparkle=sparkle, womp=womp, riser=riser, click=click,
                     snap=snap, stab=stab, stamp=stamp, tick=tick).items():
    save(name, fn(), 0.95)

# ---- music: 128 bpm, C - G - Am - F.  Sparse and tense until the lights come on at 10.7 s, then a full beat to the end.
BPM = 128; beat = 60 / BPM; total = 40.0; N = int(SR * total); m = np.zeros(N)
def put(x, at, gain=1.0):
    i = int(at * SR)
    if i >= N: return
    x = x[:N - i]; m[i:i + len(x)] += x * gain
kick = lambda: (lambda s_t: s_t[0] * np.exp(-s_t[1] / 0.22))(sweep(165, 42, 0.45, 3))
def clap():
    t = t_(0.22); return hp(rng.standard_normal(len(t)), 6) * np.exp(-t / 0.055)
def hat(o=False):
    t = t_(0.25 if o else 0.06); return hp(rng.standard_normal(len(t)), 3) * np.exp(-t / (0.09 if o else 0.012))
def note(f, d, harm=5):
    t = t_(d); x = sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, harm + 1)); return x * np.minimum(t / .005, 1) * np.exp(-t / (d * .55))
chords = [(130.8, (261.6, 329.6, 392.0)), (98.0, (196.0, 246.9, 293.7)), (110.0, (220.0, 261.6, 329.6)), (87.3, (174.6, 220.0, 261.6))]
DROP = 10.7
# intro: clock ticks and a muted bass pulse (0 - 7.5 s), then silence with the riser sitting on top (7.5 - 10.2 s)
for i in range(int(8.0 / (beat / 2))):
    put(tick(), i * beat / 2, 0.30 if i % 2 == 0 else 0.15)
for bar in range(int(8.0 / (beat * 4)) + 1):
    f = chords[bar % 4][0]
    for k in (0, 1.5, 2.5): put(note(f, beat * 0.9, 3), bar * beat * 4 + k * beat, 0.18)
# drop section
t0 = DROP; bars = int((total - t0) / (beat * 4)) + 1
for bar in range(bars):
    b0 = t0 + bar * beat * 4; root, tri = chords[bar % 4]
    for k in range(4): put(kick(), b0 + k * beat, 1.0)
    for k in (1, 3): put(clap(), b0 + k * beat, 0.55)
    for k in range(8): put(hat(k % 2 == 1 and False), b0 + k * beat / 2 + (beat / 2 if False else 0), 0.16 if k % 2 == 0 else 0.28)
    for k in range(4): put(hat(True), b0 + k * beat + beat / 2, 0.14)
    for k, o in ((0, 1), (0.75, 1), (1.5, 1), (2, 1), (2.75, 2), (3.25, 1)): put(note(root * o, beat * 0.5, 4), b0 + k * beat, 0.5)
    for k in range(16):  # 16th-note arpeggio
        f = tri[(k * 2 + k // 4) % 3] * 2; put(note(f, beat * 0.28, 3), b0 + k * beat / 4, 0.17)
    if bar % 4 == 0: put(np.sin(2 * np.pi * tri[0] * 2 * t_(beat * 4)) * np.exp(-t_(beat * 4) / 2.0), b0, 0.07)
m = norm(lp(m, 2), 0.85)
m *= np.minimum(np.arange(N) / (SR * 0.4), 1) * np.minimum((N - np.arange(N)) / (SR * 1.4), 1)
save('music', m, 0.85)
print('wrote', sorted(os.listdir(OUT)))
