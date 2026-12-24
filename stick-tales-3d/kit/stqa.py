# Stick Tales QA + upload check (adapted from mromidev short_qa.py, MIT).
# Usage: python3 stqa.py final.mp4 qa_out/ [--scenes segments.json] [--expect-dur 31.9]
# Checks: 1080x1920 / 30 fps / audio present / -14 LUFS / true peak <= -1 / length 15-80 s,
#         black, unplanned white, frozen (>= 12 f static) and pop frames, writes first_frame.jpg (= what the
#         viewer sees in the first second) and a 1-frame-per-second contact sheet. Ends with PASS or a FIX list.
# Upload check: in YouTube Studio compare the length and first image with first_frame.jpg + the length printed here.
import argparse
import hashlib
import json
import os
import subprocess

import numpy as np
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument("video")
ap.add_argument("out")
ap.add_argument("--scenes", help="segments.json (scene starts are allowed jumps)")
ap.add_argument("--flash", type=float, help="planned white flash time (s)")
ap.add_argument("--hits", default="", help="planned impact/shake times, comma separated (s)")
ap.add_argument("--expect-dur", type=float)
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
run = lambda *x: subprocess.run(x, capture_output=True, text=True)
R, FIX = [], []

pr = json.loads(run("ffprobe", "-v", "error", "-show_entries",
                    "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels:format=duration",
                    "-of", "json", a.video).stdout)
v = next(s for s in pr["streams"] if s["codec_type"] == "video")
au = [s for s in pr["streams"] if s["codec_type"] == "audio"]
dur = float(pr["format"]["duration"])
md5 = hashlib.md5(open(a.video, "rb").read()).hexdigest()[:10]
R.append(f"FILE {os.path.basename(a.video)}  md5 {md5}")
R.append(f"SPECS {v['width']}x{v['height']} {v['r_frame_rate']} fps, {dur:.2f} s ({int(dur // 60)}:{dur % 60:05.2f}), audio: "
         + (", ".join(f"{s['codec_name']} {s['sample_rate']} Hz {s['channels']}ch" for s in au) or "NONE"))
if (int(v["width"]), int(v["height"])) != (1080, 1920):
    FIX.append("Format ist nicht 1080x1920")
if v["r_frame_rate"] not in ("30/1", "30000/1001"):
    FIX.append(f"fps {v['r_frame_rate']} statt 30")
if not au:
    FIX.append("KEIN TON im Video")
if not 15 <= dur <= 80:
    FIX.append(f"Länge {dur:.1f} s ausserhalb 15-80 s")
if a.expect_dur and abs(dur - a.expect_dur) > 0.3:
    FIX.append(f"Länge {dur:.2f} s passt nicht zur erwarteten {a.expect_dur:.2f} s -> falsche Datei?")

if au:
    e = run("ffmpeg", "-i", a.video, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    tail = e[e.rfind("Summary:"):]
    vals = {}
    for l in tail.splitlines():
        l = l.strip()
        for key in ("I:", "Peak:"):
            if l.startswith(key):
                try:
                    vals[key] = float(l.split()[1])
                except ValueError:
                    pass
    R.append(f"LOUDNESS {vals.get('I:', 'na')} LUFS, true peak {vals.get('Peak:', 'na')} dBTP")
    if "I:" in vals and abs(vals["I:"] + 14) > 1.0:
        FIX.append(f"Lautheit {vals['I:']} LUFS statt -14")
    if "Peak:" in vals and vals["Peak:"] > -0.9:
        FIX.append(f"True Peak {vals['Peak:']} dBTP > -1")

planned = set()
if a.scenes:
    d = json.load(open(a.scenes, encoding="utf-8"))
    if d and not isinstance(d[0], dict):
        for sc in d[1:]:
            f0 = int(round(float(sc[0][0]) * 30))
            planned.update(range(f0 - 6, f0 + 10))
if a.flash is not None:
    f0 = int(round(a.flash * 30))
    planned.update(range(f0 - 1, f0 + 7))
for h in [x for x in a.hits.split(",") if x.strip()]:
    f0 = int(round(float(h) * 30))
    planned.update(range(f0 - 1, f0 + 9))

W, H = 180, 320
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo",
                      "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
n = len(F)
luma = (F.astype(np.float32) / 255) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
mean = luma.reshape(n, -1).mean(1)
diff = np.abs(np.diff(F.astype(np.int16), axis=0)).mean(axis=(1, 2, 3))
med = np.array([np.median(diff[max(0, i - 8):i + 9]) for i in range(len(diff))])
pops = [i + 1 for i in range(len(diff)) if diff[i] > 3 * med[i] + 1.5 and (i + 1) not in planned]
black = [i for i in range(n) if mean[i] < 0.04]
white = [i for i in range(n) if mean[i] > 0.93 and i not in planned]
frozen, rs = [], None
for i in range(len(diff)):
    if diff[i] < 0.02:
        rs = i if rs is None else rs
    else:
        if rs is not None and i - rs >= 12:
            frozen.append((rs, i))
        rs = None
if rs is not None and len(diff) - rs >= 12:
    frozen.append((rs, len(diff)))
R.append(f"FRAMES {n}; black {black[:10]}; white {white[:10]}; frozen>=12f {frozen[:10]}; pops {pops[:15]}")
R.append(f"MOTION mean frame diff {diff.mean():.2f}; static frames {(diff < 0.3).mean() * 100:.0f}%")
if black:
    FIX.append(f"{len(black)} schwarze Frames (erste: {black[:5]})")
if white:
    FIX.append(f"{len(white)} ungeplante weisse Frames")
if frozen:
    FIX.append(f"Standbilder >= 12 Frames bei {[(round(x / 30, 2), round(y / 30, 2)) for x, y in frozen[:5]]} s -> Kamera-Creep fehlt")
if pops:
    R.append(f"HINWEIS Harte Bildwechsel bei Frames {pops}: geplante Schnitte sind ok, sonst ansehen")

# first frame = the swipe decision; plus a 1 fps contact sheet
full = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-vframes", "1", "-f", "image2pipe", "-vcodec", "png", "-"],
                      capture_output=True).stdout
open(os.path.join(a.out, "first_frame.png"), "wb").write(full)
cw, ch = 135, 240
idx = list(range(0, n, 30))
cols = 8
S = Image.new("RGB", (cw * cols, ch * ((len(idx) + cols - 1) // cols)), "black")
dr = ImageDraw.Draw(S)
for j, k in enumerate(idx):
    x, y = (j % cols) * cw, (j // cols) * ch
    S.paste(Image.fromarray(F[k]).resize((cw, ch)), (x, y))
    dr.rectangle([x, y, x + 30, y + 12], fill="black")
    dr.text((x + 2, y + 1), f"{k // 30}s", fill="yellow")
S.save(os.path.join(a.out, "sheet_1fps.jpg"), quality=85)

R.append("RESULT " + ("PASS" if not FIX else "FIX:\n  - " + "\n  - ".join(FIX)))
open(os.path.join(a.out, "report.txt"), "w", encoding="utf-8").write("\n".join(R) + "\n")
print("\n".join(R))
