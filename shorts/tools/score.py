# Real-instrument score for a short (owner 12-13: "no real music"). Writes an arranged General-MIDI score that follows
# the story's mood cues and renders it with FluidSynth + the FluidR3_GM soundfont (sampled orchestra, piano, drums;
# MIT licence), then a studio chain (pedalboard: EQ, glue compression, hall reverb, limiter).
# Setup once per session:  apt-get install -y fluidsynth fluid-soundfont-gm && pip install --break-system-packages pretty_midi pedalboard
# usage (python):
#   from score import render
#   render([(0.0, 'tension'), (3.2, 'dark'), (19.5, 'curious'), (40.0, 'hope'), (55.0, 'triumph')], total=64.0,
#          out='music.wav', bpm=104, key='D', hits=[3.1, 40.1])
#   cues = (start_seconds, mood) - each mood plays until the next cue; sections join on the beat with a short swell.
#   hits = orchestral stabs (brass + timpani + crash) on punchlines/reveals.
# Moods: tension, dark, curious, comedy, sad, hope, triumph, wonder.
import subprocess, os, random, numpy as np, soundfile as sf, pretty_midi as pm
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, LowShelfFilter, HighShelfFilter, Limiter, Gain

SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'; SR = 48000
KEYS = {'C': 60, 'C#': 61, 'D': 62, 'Eb': 63, 'E': 64, 'F': 65, 'F#': 66, 'G': 67, 'Ab': 68, 'A': 69, 'Bb': 70, 'B': 71}
MAJ = [0, 2, 4, 5, 7, 9, 11]; MIN = [0, 2, 3, 5, 7, 8, 10]
# progressions as scale degrees (0-based) per mood; minor moods use the minor scale
PROG = {'tension': ([0, 5, 3, 4], MIN), 'dark': ([0, 0, 5, 4], MIN), 'curious': ([0, 3, 4, 0], MAJ),
        'comedy': ([0, 4, 0, 4], MAJ), 'sad': ([0, 5, 3, 4], MIN), 'hope': ([0, 4, 5, 3], MAJ),
        'triumph': ([0, 3, 4, 4], MAJ), 'wonder': ([0, 2, 3, 4], MAJ)}
P = dict(piano=0, celesta=8, glock=9, marimba=12, strings=48, slow_strings=49, trem=44, pizz=45, harp=46, timp=47,
         choir=52, trumpet=56, trombone=57, horn=60, brass=61, oboe=68, bassoon=70, clarinet=71, flute=73, cello=42,
         contrabass=43, pad=89)

class Arr:
    def __init__(s): s.m = pm.PrettyMIDI(initial_tempo=120); s.inst = {}; s.drums = pm.Instrument(0, is_drum=True, name='kit'); s.m.instruments.append(s.drums)
    def i(s, name):
        if name not in s.inst: s.inst[name] = pm.Instrument(P[name], name=name); s.m.instruments.append(s.inst[name])
        return s.inst[name]
    def n(s, name, pitch, t0, dur, vel):
        if dur <= 0.02: return
        s.i(name).notes.append(pm.Note(int(np.clip(vel, 1, 127)), int(pitch), float(t0), float(t0 + dur)))
    def d(s, pitch, t0, vel, dur=0.1): s.drums.notes.append(pm.Note(int(np.clip(vel, 1, 127)), pitch, float(t0), float(t0 + dur)))

def chord(root, scale, deg):  # triad (root position) from a scale degree, as midi notes around root
    pc = [root + scale[(deg + k) % 7] + 12 * ((deg + k) // 7) for k in (0, 2, 4)]
    return pc

def section(A, mood, t0, t1, bpm, root, rng, first):
    prog, scale = PROG[mood]; beat = 60.0 / bpm; bar = 4 * beat
    nb = max(1, int(np.ceil((t1 - t0) / bar - 0.05)))
    swell = 0 if first else 1
    for b in range(nb):
        tb = t0 + b * bar
        if tb >= t1 - 0.05: break
        deg = prog[b % len(prog)]; c = chord(root, scale, deg); bass = c[0] - 24; L = min(bar, t1 - tb)
        last = b == nb - 1
        if mood == 'tension':
            for k in range(8): s0 = tb + k * beat / 2; (s0 < t1) and A.n('pizz', c[k % 3] - 12 + (12 if k in (3, 7) else 0), s0, beat * 0.45, 78 + 10 * (k % 2 == 0))
            A.n('trem', c[0] - 12, tb, L, 62); A.n('trem', c[2] - 12, tb, L, 58)
            A.n('contrabass', bass, tb, L, 80); A.n('timp', bass + 12, tb, 0.6, 92)
            if b % 2 == 1: A.n('timp', bass + 12, tb + 3 * beat, 0.4, 70)
            if b % 4 == 3: A.n('horn', c[2], tb, L, 70)
        elif mood == 'dark':
            A.n('choir', c[0] - 12, tb, L, 54); A.n('choir', c[1] - 12, tb, L, 50); A.n('pad', c[0] - 24, tb, L, 60)
            A.n('contrabass', bass, tb, L, 70)
            for k in (0, 2): A.n('timp', bass + 12, tb + k * beat, 0.5, 64)  # heartbeat-like
            if b % 2 == 0: A.n('celesta', c[2] + 12, tb + 2.5 * beat, beat, 44)
        elif mood in ('curious', 'comedy'):
            lead = 'clarinet' if mood == 'curious' else 'bassoon'
            pat = [0, 2, 1, 2, 0, 2, 1, 2]
            for k in range(8): s0 = tb + k * beat / 2; (s0 < t1) and A.n('pizz', c[pat[k]] - 12, s0, beat * 0.35, 84 if k % 2 == 0 else 66)
            A.n('contrabass', bass, tb, beat * 0.5, 84); A.n('contrabass', bass + 7, tb + 2 * beat, beat * 0.5, 74)
            mel = [c[2], c[1], c[0] + 12, c[2]] if b % 2 == 0 else [c[1], c[2], c[1], c[0]]
            for k, nt in enumerate(mel):
                s0 = tb + k * beat
                if s0 < t1 and (k != 3 or b % 2 == 0): A.n(lead, nt, s0, beat * (0.4 if mood == 'comedy' else 0.8), 82)
            if b % 2 == 1: A.n('glock', c[2] + 24, tb + 3.5 * beat, beat, 60)
            for k in range(8): A.d(42, tb + k * beat / 2, 42 + 14 * (k % 2 == 0))  # closed hat (soft shaker feel)
        elif mood == 'sad':
            for k in range(4): s0 = tb + k * beat; (s0 < t1) and A.n('piano', c[(k * 2) % 3] + (12 if k == 2 else 0), s0, beat * 1.6, 60)
            A.n('cello', c[0] - 12, tb, L, 66); A.n('slow_strings', c[1], tb, L, 48); A.n('contrabass', bass, tb, L, 60)
        elif mood in ('hope', 'wonder'):
            arp = [c[0], c[1], c[2], c[0] + 12, c[2], c[1], c[2], c[0] + 12]
            inst = 'piano' if mood == 'hope' else 'harp'
            for k in range(8): s0 = tb + k * beat / 2; (s0 < t1) and A.n(inst, arp[k], s0, beat * 0.9, 70 if k % 4 == 0 else 58)
            for nt in c: A.n('strings', nt - 12, tb, L, 60 + 6 * swell)
            A.n('contrabass', bass, tb, L, 72)
            if b % 2 == 1: A.n('horn' if mood == 'hope' else 'flute', c[2], tb, beat * 2, 74); A.n('horn' if mood == 'hope' else 'flute', c[1], tb + 2 * beat, beat * 2, 70)
            if mood == 'wonder' and b % 2 == 0: A.n('celesta', c[0] + 24, tb + beat, beat, 52)
        elif mood == 'triumph':
            for nt in c: A.n('strings', nt, tb, L, 84); A.n('brass', nt - 12, tb, beat * 1.5, 92); A.n('brass', nt - 12, tb + 2.5 * beat, beat * 1.4, 84)
            A.n('trumpet', c[2] + 12 if b % 2 else c[0] + 12, tb, beat * 2, 88); A.n('trumpet', c[1] + 12, tb + 2 * beat, beat * 2, 84)
            A.n('contrabass', bass, tb, L, 90); A.n('timp', bass + 12, tb, 0.5, 100); A.n('timp', bass + 12, tb + 2 * beat, 0.5, 86)
            for k in range(4): A.d(36, tb + k * beat, 92 if k % 2 == 0 else 70); A.d(38 if k % 2 else 42, tb + k * beat, 86 if k % 2 else 50)
            if b == 0: A.d(49, tb, 100, 1.5)
        if last and t1 - tb > 2 * beat and mood not in ('dark', 'sad'):  # fill into the next section
            for k in range(4): A.d(45 + k, tb + 3 * beat + k * beat / 4, 60 + 8 * k)

def hit(A, t, root):
    for nt in (root - 12, root - 5, root, root + 4): A.n('brass', nt, t, 0.9, 112)
    A.n('timp', root - 24 + 12, t, 1.2, 120); A.n('strings', root, t, 0.6, 100); A.d(49, t, 110, 2.0); A.d(36, t, 120)

def render(cues, total, out, bpm=100, key='D', hits=(), seed=7, music_gain_db=0.0):
    rng = random.Random(seed); A = Arr(); root = KEYS[key]
    beat = 60.0 / bpm
    for k, (t0, mood) in enumerate(cues):
        t1 = cues[k + 1][0] if k + 1 < len(cues) else total
        if mood == 'silence': continue
        section(A, mood, t0, t1, bpm, root if mood not in ('tension', 'dark', 'sad') else root - 3, rng, k == 0)
        if k > 0 and mood not in ('dark',): A.d(49, t0, 70, 1.5)  # soft crash on section changes
    for t in hits: hit(A, t, root)
    mid = out.replace('.wav', '.mid'); raw = out.replace('.wav', '_raw.wav'); A.m.write(mid)
    subprocess.run(['fluidsynth', '-ni', '-g', '0.8', '-r', str(SR), '-F', raw, SF2, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    y, sr = sf.read(raw, dtype='float32'); y = y.T if y.ndim == 2 else np.stack([y, y])
    n = int(total * SR); y = y[:, :n] if y.shape[1] >= n else np.pad(y, ((0, 0), (0, n - y.shape[1])))
    board = Pedalboard([HighpassFilter(40), LowShelfFilter(cutoff_frequency_hz=180, gain_db=1.5), HighShelfFilter(cutoff_frequency_hz=7000, gain_db=2.0),
                        Compressor(threshold_db=-18, ratio=2.2, attack_ms=20, release_ms=200), Reverb(room_size=0.62, damping=0.45, wet_level=0.2, dry_level=0.85, width=1.0),
                        Gain(music_gain_db), Limiter(threshold_db=-1.5)])
    y = board(y, SR)
    f = int(1.5 * SR); y[:, -f:] *= np.linspace(1, 0, f)
    sf.write(out, y.T, SR); os.remove(raw)
    return out

if __name__ == '__main__':  # demo: one of every mood, 6 s each
    ms = ['tension', 'dark', 'curious', 'comedy', 'sad', 'hope', 'wonder', 'triumph']
    render([(i * 6.0, m) for i, m in enumerate(ms)], len(ms) * 6.0, 'score_demo.wav', bpm=100, hits=[12.0, 42.0])
    print('wrote score_demo.wav')
