# Flash Discovery branded outro: 3.3 s bright card (lightning bolt + channel name) + voice sign-off + zap SFX.
# usage: python3 outro.py  -> outro.mp4 (1440x2560, 30 fps, 48 kHz stereo). Appended by each episode's encode.sh.
import numpy as np, soundfile as sf, subprocess, os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from kokoro_onnx import Kokoro
W, H, FPS, D = 1440, 2560, 30, 3.3
N = int(D * FPS)
FONT = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
os.makedirs('frames', exist_ok=True)
bg = Image.new('RGB', (W, H)); g = ImageDraw.Draw(bg)
for y in range(H):  # bright sky-blue to violet gradient
    k = y / H; g.line([(0, y), (W, y)], fill=(int(40 + 60 * k), int(150 - 60 * k), int(255 - 40 * k)))
rays = Image.new('L', (W, H), 0); rd = ImageDraw.Draw(rays)
for i in range(16):
    a0 = i * math.pi / 8; a1 = a0 + math.pi / 16
    rd.polygon([(W / 2, H * 0.42), (W / 2 + 3000 * math.cos(a0), H * 0.42 + 3000 * math.sin(a0)), (W / 2 + 3000 * math.cos(a1), H * 0.42 + 3000 * math.sin(a1))], fill=40)
bolt = [(0.10, -0.50), (-0.28, 0.06), (-0.02, 0.06), (-0.14, 0.50), (0.28, -0.08), (0.02, -0.08), (0.16, -0.50)]
def ease(x): x = max(0, min(1, x)); return 1 - (1 - x) ** 3
for f in range(N):
    t = f / FPS
    im = bg.copy()
    rot = rays.rotate(t * 12, center=(W / 2, H * 0.42))
    im.paste((255, 255, 255), (0, 0), rot)
    d = ImageDraw.Draw(im)
    s = 620 * (ease(f / 8) * (1 + 0.08 * math.sin(min(1, f / 14) * math.pi)))
    cx, cy = W / 2, H * 0.42
    pts = [(cx + x * s, cy + y * s) for x, y in bolt]
    sh = [(x + 18, y + 22) for x, y in pts]
    if s > 1:
        d.polygon(sh, fill=(20, 20, 60)); d.polygon(pts, fill=(255, 214, 58), outline=(30, 20, 40), width=14)
    font = ImageFont.truetype(FONT, 150); k = ease((f - 8) / 10)
    for j, (txt, col, yy) in enumerate([("FLASH", (255, 255, 255), 0.62), ("DISCOVERY", (255, 214, 58), 0.69)]):
        tw = d.textlength(txt, font=font); y = H * yy + (1 - k) * 120
        if k > 0: d.text(((W - tw) / 2, y), txt, font=font, fill=col, stroke_width=16, stroke_fill=(20, 16, 40))
    f2 = ImageFont.truetype(FONT, 64); k2 = ease((f - 20) / 10)
    if k2 > 0:
        txt = "A TRUE STORY EVERY DAY"; tw = d.textlength(txt, font=f2)
        d.text(((W - tw) / 2, H * 0.78), txt, font=f2, fill=(255, 255, 255), stroke_width=8, stroke_fill=(20, 16, 40))
    if f < 4: im = Image.blend(im, Image.new('RGB', (W, H), (255, 255, 255)), [0.9, 0.6, 0.35, 0.15][f])
    im.save(f'frames/o{f:03d}.png')
# audio: zap + voice sign-off
SR = 48000; out = np.zeros(int(D * SR)); rng = np.random.default_rng(3)
tt = np.arange(int(0.45 * SR)) / SR
zap = (np.sin(2 * np.pi * (1800 * np.exp(-tt * 6) + 120) * tt) * 0.5 + rng.standard_normal(len(tt)) * 0.25) * np.exp(-tt * 7)
out[:len(zap)] += zap * 0.6
k = Kokoro('/root/tts/kokoro-v1.0.onnx', '/root/tts/voices-v1.0.bin')
v, vsr = k.create("This was Flash Discovery. See you tomorrow.", voice='am_michael', speed=1.18, lang='en-us')
v = np.interp(np.arange(int(len(v) * SR / vsr)) / SR, np.arange(len(v)) / vsr, v)
i0 = int(0.3 * SR); out[i0:i0 + len(v)] += v[:len(out) - i0]
out = out / np.abs(out).max() * 0.89
sf.write('outro.wav', np.stack([out, out], 1), SR)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', 'frames/o%03d.png', '-i', 'outro.wav', '-map', '0:v', '-map', '1:a',
                '-vf', 'format=yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', 'outro.mp4'], check=True)
print('outro.mp4', round(len(v) / SR, 2), 's voice')
