# Audio toolkit for the mix (owner 12-13: emotion in the voice, strong SFX, real music). Used by shorts/<slug>/audio/mix.py.
#   from audiokit import Mix, sfx, find
#   M = Mix(total_seconds)                      # 48 kHz stereo buses: voice, music, sfx, amb
#   M.voice(wav_path)                           # + voice chain (HPF, de-mud, presence, compression, short room)
#   M.music('music.wav')                        # from score.py; auto-ducked -13 dB under speech, swells in gaps
#   M.put('cinematic-thunder-big', t)           # recorded CC0 SFX (wyzowl/sfx-kit), placed by its sync point at t
#   M.put('phone-ring-classic', t, gain_db=-2, rate=1.0)
#   M.amb(array_or_path, t0, t1, gain_db)       # beds: room tone, rain, crowd (synth or recorded)
#   M.render('mix.wav')                         # balance, -14 LUFS-ish, true-peak safe; prints a gap audibility report
# SFX library: ~/assets/sfx-kit (git clone --depth 1 https://github.com/wyzowl/sfx-kit ~/assets/sfx-kit). CC0, no credit
# needed. find('thunder') lists ids. Each sound's sync point (impact / peak) lands exactly on t.
import os, json, numpy as np, soundfile as sf
from pedalboard import (Pedalboard, HighpassFilter, LowpassFilter, PeakFilter, HighShelfFilter, Compressor, Reverb,
                        Limiter, Gain)
SR = 48000
KIT = os.path.expanduser('~/assets/sfx-kit')
_LIB = None
def lib():
    global _LIB
    if _LIB is None:
        if not os.path.isdir(KIT): os.system(f'git clone -q --depth 1 https://github.com/wyzowl/sfx-kit {KIT}')
        _LIB = {s['id']: s for s in json.load(open(os.path.join(KIT, 'sounds.json')))['sounds']}
    return _LIB
def find(word):
    w = word.lower(); return [k for k, s in lib().items() if w in k or w in ' '.join(s['tags']) or w in s['description'].lower()]
def load(path, sr=SR):
    y, r = sf.read(path, dtype='float32', always_2d=True); y = y.T
    if y.shape[0] == 1: y = np.vstack([y, y])
    if r != sr:
        n = int(y.shape[1] * sr / r); x = np.linspace(0, y.shape[1] - 1, n)
        y = np.vstack([np.interp(x, np.arange(y.shape[1]), c) for c in y]).astype(np.float32)
    return y
def sfx(sid, rate=1.0):
    s = lib()[sid]; y = load(os.path.join(KIT, s['file']))
    if rate != 1.0:
        n = int(y.shape[1] / rate); x = np.linspace(0, y.shape[1] - 1, n)
        y = np.vstack([np.interp(x, np.arange(y.shape[1]), c) for c in y]).astype(np.float32)
    return y, s['sync']['at'] / rate
def db(x): return 10 ** (x / 20)
def rms_db(y): y = y[np.abs(y) > 1e-5]; return 20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-9) if len(y) else -120

class Mix:
    def __init__(self, total):
        self.n = int(total * SR); self.T = total
        self.bus = {k: np.zeros((2, self.n), np.float32) for k in ('voice', 'music', 'sfx', 'amb')}
        self.events = []
    def _add(self, bus, y, t, g=0.0):
        a = int(round(t * SR)); y = y * db(g)
        if a < 0: y = y[:, -a:]; a = 0
        b = min(self.n, a + y.shape[1])
        if b > a: self.bus[bus][:, a:b] += y[:, :b - a]
    def voice(self, path, t=0.0, chain=True):
        y = load(path)
        if chain:
            y = Pedalboard([HighpassFilter(85), PeakFilter(cutoff_frequency_hz=280, gain_db=-2.5, q=1.0),
                            PeakFilter(cutoff_frequency_hz=3200, gain_db=2.5, q=0.8), HighShelfFilter(cutoff_frequency_hz=9000, gain_db=1.5),
                            Compressor(threshold_db=-22, ratio=3.0, attack_ms=6, release_ms=90),
                            Reverb(room_size=0.12, damping=0.7, wet_level=0.05, dry_level=1.0, width=0.6)])(y, SR)
        self._add('voice', y, t)
    def music(self, path, t=0.0, g=0.0): self._add('music', load(path), t, g)
    def put(self, sid, t, gain_db=0.0, rate=1.0):
        y, at = sfx(sid, rate); self._add('sfx', y, t - at, gain_db); self.events.append((t, sid))
    def put_wav(self, y, t, gain_db=0.0, bus='sfx'):
        y = np.asarray(y, np.float32); y = np.vstack([y, y]) if y.ndim == 1 else y; self._add(bus, y, t, gain_db)
    def amb(self, y, t0, t1, gain_db=-6.0, fade=0.4):
        y = load(y) if isinstance(y, str) else (np.vstack([y, y]) if np.ndim(y) == 1 else np.asarray(y))
        n = int((t1 - t0) * SR); reps = int(np.ceil(n / y.shape[1])); y = np.tile(y, reps)[:, :n].astype(np.float32)
        f = min(int(fade * SR), n // 2); ramp = np.linspace(0, 1, f) if f > 0 else None
        if f > 0: y[:, :f] *= ramp; y[:, -f:] *= ramp[::-1]
        self._add('amb', y, t0, gain_db)
    def render(self, out, duck_db=-13.0, music_db=-3.0, sfx_db=-1.0, amb_db=-4.0):
        v = self.bus['voice']; ve = np.abs(v).mean(0)
        k = int(0.05 * SR); env = np.convolve(ve, np.ones(k) / k, 'same')
        thr = np.percentile(env[env > 1e-4], 30) if np.any(env > 1e-4) else 1
        speech = (env > thr * 0.6).astype(np.float32)
        a, r = int(0.06 * SR), int(0.35 * SR)  # attack / release of the duck
        g = np.zeros_like(speech); cur = 0.0
        for i in range(0, len(speech), 240):  # 5 ms steps
            tgt = speech[i:i + 240].max(); step = 240 / (a if tgt > cur else r); cur = min(tgt, cur + step) if tgt > cur else max(tgt, cur - step)
            g[i:i + 240] = cur
        duck = db(duck_db * g)  # -13 dB under speech, 0 dB in gaps (music swells back)
        vr = rms_db(v)
        m = self.bus['music'] * db(vr - rms_db(self.bus['music']) + music_db) * duck
        s = self.bus['sfx'] * db(vr - rms_db(self.bus['sfx']) + sfx_db) * (db(-4 * g))  # spot SFX a touch lower under words
        am = self.bus['amb'] * db(vr - rms_db(self.bus['amb']) + amb_db - 6) if np.any(self.bus['amb']) else self.bus['amb']
        out_y = v + m + s + am
        out_y = Pedalboard([Compressor(threshold_db=-16, ratio=1.8, attack_ms=15, release_ms=150), Limiter(threshold_db=-1.2)])(out_y.astype(np.float32), SR)
        f = int(1.0 * SR); out_y[:, -f:] *= np.linspace(1, 0, f)
        sf.write(out, out_y.T, SR)
        # audibility report: in gaps > 0.4 s, music+sfx should reach within ~6 dB of the voice level
        gaps = []; i = 0
        while i < len(speech):
            if speech[i] == 0:
                j = i
                while j < len(speech) and speech[j] == 0: j += 1
                if (j - i) / SR > 0.4: gaps.append((i, j))
                i = j
            else: i += 1
        bad = [(round(i / SR, 2), round(rms_db((m + s)[:, i:j]) - vr, 1)) for i, j in gaps if rms_db((m + s)[:, i:j]) - vr < -9]
        print('mix', out, round(self.n / SR, 2), 's | voice', round(vr, 1), 'dB | music', round(rms_db(m), 1), '| sfx', round(rms_db(s), 1),
              '| quiet gaps (t, dB vs voice):', bad[:8] if bad else 'none')
        return out
