# Stick Tales sound kit: original music bed + synthesized SFX + final mix for one short.
# Library files dsp.py / sfx_gen.py / instruments.py are MIT (c) 2026 Mr omi (mromidev/claude-animated-shorts).
# This file: own code for Stick Tales. Only numpy, scipy and ffmpeg needed (no installs).
#
# Usage:
#   python3 stsound.py --voice voice.mp3 --segments segments.json --mood cozy --out mix.wav [--video silent.mp4 --final final.mp4]
#   options: --cues cues.json (extra/own SFX), --music-db -8, --sfx-db -6, --tail 1.8, --seed 7, --no-auto, --no-music
#
# segments.json: either the Stick Tales scene list  [[[start, end, "sentence"], ...], ...]   (one inner list per scene)
#                or a flat word list               [{"w": "word", "s": 0.12, "e": 0.40}, ...]
# cues.json:     [{"t": 3.2, "type": "whoosh"}, {"t": 10.0, "type": "footsteps", "n": 4}, {"t": 0, "type": "birds", "dur": 8}]
# SFX types: whoosh pop ding boing impact thump sting tick clink splash applause cheer oof whoa footsteps
#            birds breeze crickets murmur door
import argparse
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from scipy import ndimage, signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, TAU, ns, tt, rng, dbg, lp, hp, bp, fades, place, pan, st, phase, modal, widen,  # noqa: E402
                 integrated, momentary_max, true_peak, read_wav, write_wav)
import sfx_gen as G  # noqa: E402
import instruments as I  # noqa: E402

TARGET_LUFS = -14.0
CEIL_DBTP = -1.0


def log(*a):
    print("[stsound]", *a, flush=True)


# ------------------------------------------------------------------ input
def load_audio(path):
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", tmp], check=True)
    x, sr = read_wav(tmp)
    os.remove(tmp)
    return x[0]


def media_dur(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def load_segments(path):
    """returns (sentences [(s, e, text, scene_idx)], words [(s, e)])"""
    d = json.load(open(path, encoding="utf-8"))
    sents = []
    if d and isinstance(d[0], dict):                       # flat word list -> one pseudo scene, sentences split on . ! ?
        cur, s0 = [], None
        for w in d:
            if s0 is None:
                s0 = float(w["s"])
            cur.append(w["w"])
            if str(w["w"]).rstrip().endswith((".", "!", "?")):
                sents.append((s0, float(w["e"]), " ".join(cur), 0))
                cur, s0 = [], None
        if cur:
            sents.append((s0, float(d[-1]["e"]), " ".join(cur), 0))
    else:
        for k, scene in enumerate(d):
            for s, e, txt in scene:
                sents.append((float(s), float(e), str(txt), k))
    sents.sort(key=lambda x: x[0])
    return sents


def speech_spans_from_audio(v, thr_db=-38.0):
    env = ndimage.uniform_filter1d(np.abs(v), ns(0.03))
    on = env > dbg(thr_db) * max(env.max(), 1e-9) * 10
    spans, i, n = [], 0, len(on)
    idx = np.flatnonzero(np.diff(on.astype(np.int8)))
    edges = [0] + list(idx + 1) + [n]
    for a, b in zip(edges[:-1], edges[1:]):
        if on[a]:
            spans.append((a / SR, b / SR))
    return spans


# ------------------------------------------------------------------ extra SFX (own synthesis on top of sfx_gen)
def sfx_pop(r):
    t = tt(0.14)
    f = 520 * (1 + 1.6 * np.exp(-t / 0.012))
    y = np.sin(phase(f)) * np.exp(-t / 0.035) + hp(r.standard_normal(len(t)), 2500) * np.exp(-t / 0.002) * 0.3
    return fades(y, 0.0005, 0.03)


def sfx_ding(r, f=1568.0):
    a = I.glock(f, 0.8, r, 1.4)
    b = I.glock(f * 1.5, 0.5, r, 1.0)
    a[: len(b)] += 0.5 * b[: len(a)]
    return a


def sfx_boing(r):
    t = tt(0.7)
    f = 180 + 140 * np.exp(-t / 0.25) * (1 + 0.35 * np.sin(TAU * 11 * t))
    y = np.sin(phase(f)) * np.exp(-t / 0.22)
    return fades(lp(y + 0.3 * np.sin(2 * phase(f)) * np.exp(-t / 0.12), 3000), 0.001, 0.08)


def sfx_impact(r):
    t = tt(0.9)
    body = np.sin(phase(70 * (1 + 0.8 * np.exp(-t / 0.03)))) * np.exp(-t / 0.18) * 1.3
    crack = bp(r.standard_normal(len(t)), 300, 4000) * np.exp(-t / 0.025) * 0.8
    y = np.zeros(len(t) + ns(0.3))
    w = G.whoosh(0.3, r, peak=0.26, tail=0.05)
    y[: len(w)] += w * 0.5
    y[ns(0.28): ns(0.28) + len(t)] += body + crack
    return fades(y, 0.0, 0.1), 0.28                           # (sound, offset of the hit inside the sound)


def sfx_tick(r):
    t = tt(0.05)
    return fades(bp(r.standard_normal(len(t)), 2000, 7000) * np.exp(-t / 0.004), 0.0002, 0.01)


def sfx_door(r):
    t = tt(0.6)
    knock = np.zeros(len(t))
    for k, at in enumerate((0.0, 0.16, 0.30)):
        i = ns(at)
        tk = tt(0.12)
        hit = (np.sin(phase(160 * (1 + 0.3 * np.exp(-tk / 0.01)))) * np.exp(-tk / 0.03)
               + lp(r.standard_normal(len(tk)), 1200) * np.exp(-tk / 0.008) * 0.6)
        knock[i:i + len(tk)] += hit[: len(knock) - i]
    return fades(knock, 0.0, 0.05)


def sfx_sting(r, mood):
    """short musical sting for the punchline: rising arpeggio on the tonic"""
    root = MOODS[mood]["root"] + 12
    notes = [root, root + 4 if MOODS[mood]["major"] else root + 3, root + 7, root + 12]
    out = np.zeros(ns(1.6))
    for k, m in enumerate(notes):
        x = I.glock(I.m2f(m + 12), 0.7, r, 1.2)
        i = ns(0.07 * k)
        out[i:i + len(x)] += x[: len(out) - i]
    return out


def make_sfx(c, r, mood):
    """returns (stereo signal, hit offset in s) for one cue dict"""
    k = c["type"]
    hit = 0.0
    if k == "whoosh":
        x, hit = G.whoosh(0.55, r, peak=0.22, tail=0.18), 0.22
        x = widen(x, r, amount=0.8)
    elif k == "pop":
        x = sfx_pop(r)
    elif k == "ding":
        x = sfx_ding(r)
    elif k == "boing":
        x = sfx_boing(r)
    elif k == "impact":
        x, hit = sfx_impact(r)
    elif k == "thump":
        x = G.push_thump(r)
    elif k == "sting":
        x = sfx_sting(r, mood)
    elif k == "tick":
        x = sfx_tick(r)
    elif k == "clink":
        x = G.clink(r)
    elif k == "splash":
        x = G.splash_big(r)
    elif k == "applause":
        x = G.applause(c.get("dur", 2.5), r, people=24)
    elif k == "cheer":
        x = np.zeros((2, ns(1.4)))
        for p in range(6):
            h = G.hurrah(r, r.uniform(120, 220), r.uniform(0.95, 1.15), kid=bool(p % 2))
            place(x, pan(h, r.uniform(-0.7, 0.7)), r.uniform(0, 0.25), 0.4)
    elif k == "oof":
        x = G.oof(r)
    elif k == "whoa":
        x = G.whoa(r)
    elif k == "footsteps":
        n, gap = int(c.get("n", 4)), float(c.get("gap", 0.42))
        x = np.zeros(ns(n * gap + 0.4))
        for j in range(n):
            s = G.stroll_step(r)
            i = ns(j * gap)
            x[i:i + len(s)] += s[: len(x) - i] * (0.8 + 0.2 * (j % 2))
    elif k == "birds":
        x = G.bird_chirps(c.get("dur", 6.0), r)
    elif k == "breeze":
        x = G.breeze(c.get("dur", 6.0), r)
    elif k == "crickets":
        x = G.crickets(c.get("dur", 6.0), r)
    elif k == "murmur":
        d = c.get("dur", 4.0)
        x = np.zeros((2, ns(d)))
        for p in range(5):
            b = G.babble(d, r, r.uniform(100, 220), r.uniform(0.95, 1.15))
            place(x, pan(b, r.uniform(-0.8, 0.8)), 0, 0.35)
    elif k == "door":
        x = sfx_door(r)
    else:
        raise ValueError(f"unknown SFX type {k}")
    return st(x), hit


AMBIENT = {"birds", "breeze", "crickets", "murmur", "applause"}


# ------------------------------------------------------------------ music
MOODS = {
    # root = MIDI note of the key, chords as semitone offsets of chord roots + quality
    "cozy":    dict(bpm=100, root=48, major=True,  prog=[(0, "M"), (7, "M"), (9, "m"), (5, "M")], lead="musicbox", drums="brush"),
    "funny":   dict(bpm=116, root=53, major=True,  prog=[(0, "M"), (5, "M"), (7, "M"), (0, "M")], lead="pluck",    drums="brush"),
    "tense":   dict(bpm=92,  root=45, major=False, prog=[(0, "m"), (8, "M"), (3, "M"), (7, "M")], lead="glock",    drums="timp"),
    "mystery": dict(bpm=84,  root=50, major=False, prog=[(0, "m"), (8, "M"), (5, "m"), (7, "M")], lead="glock",    drums="none"),
}


def chord_notes(root, q):
    return [root, root + (4 if q == "M" else 3), root + 7]


def build_music(dur, mood, seed, end_at):
    """original loop-based score; hits the tonic on end_at and lets it ring to dur"""
    M = MOODS[mood]
    r = rng(seed)
    q = 60.0 / M["bpm"]
    bar = 4 * q
    out = np.zeros((2, ns(dur) + ns(3)))
    nbars = int(np.ceil(end_at / bar))
    scale = [0, 2, 4, 5, 7, 9, 11] if M["major"] else [0, 2, 3, 5, 7, 8, 10]
    # one 2-bar motif per video (seeded), reused with variation -> feels like a tune, not random notes
    motif = [int(r.integers(0, 5)) for _ in range(6)]
    for b in range(nbars):
        t0 = b * bar
        if t0 >= end_at - 0.05:
            break
        off, qual = M["prog"][b % 4]
        root = M["root"] + off
        tones = chord_notes(root, qual)
        # bass: root on 1, fifth on 3
        for beat, m in ((0, root - 12), (2, root - 5)):
            tb = t0 + beat * q
            if tb < end_at:
                place(out, pan(I.pluck(I.m2f(m), 0.75, r, 0.8, bright=0.3), -0.15), tb)
        # pad (tense/mystery) or soft chord stabs (cozy/funny)
        if not M["major"]:
            place(out, I.pad([I.m2f(n + 12) for n in tones], min(bar, end_at - t0), 0.35, r, att=0.4, rel=0.5, warm=700), t0, 0.6)
        else:
            for beat in (1, 3):
                tb = t0 + beat * q
                if tb < end_at:
                    for n in tones:
                        place(out, pan(I.pluck(I.m2f(n + 12), 0.25, r, 0.35, bright=0.4), 0.25), tb + r.uniform(0, 0.01))
        # lead melody: motif notes on 8ths, chord-tone anchored, skip some
        for j, deg in enumerate(motif):
            if (b % 2 == 1 and j >= 4) or r.random() < 0.15:
                continue
            tb = t0 + j * q * (0.5 if M["major"] else 0.75)
            if tb >= end_at:
                continue
            m = M["root"] + 24 + scale[(deg + off // 2) % 7]
            if M["lead"] == "musicbox":
                x = I.musicbox(I.m2f(m), 0.5, r, 1.0)
            elif M["lead"] == "pluck":
                x = I.pluck(I.m2f(m), 0.45, r, 0.4, bright=0.7)
            else:
                x = I.glock(I.m2f(m), 0.45, r, 1.2)
            place(out, pan(x, 0.3), tb, 0.55)
        # rhythm
        if M["drums"] == "brush":
            for beat in range(4):
                tb = t0 + beat * q
                if tb < end_at:
                    place(out, pan(I.brush(0.35 if beat % 2 else 0.2, r), 0.1), tb, 0.5)
        elif M["drums"] == "timp" and b % 2 == 0:
            place(out, I.timpani(I.m2f(M["root"] - 12), 0.5, r), t0, 0.5)
    # resolution: tonic chord exactly at end_at, rings out
    tonic = chord_notes(M["root"], "M" if M["major"] else "m")
    place(out, pan(I.pluck(I.m2f(M["root"] - 12), 0.9, r, 2.5, bright=0.3), -0.15), end_at)
    for n in tonic:
        place(out, I.glock(I.m2f(n + 24), 0.5, r, 2.5), end_at, 0.5)
    out = out[:, : ns(dur)]
    fo = ns(min(1.5, max(0.2, dur - end_at)))
    out[:, -fo:] *= np.linspace(1, 0, fo)[None, :]
    return out


# ------------------------------------------------------------------ limiter (adapted from mromidev mix.py, MIT)
def limiter(x, ceil_db=CEIL_DBTP, look=0.003, rel=0.08):
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    kr = 1 - np.exp(-1 / (rel * SR))
    # vectorised-enough release: process only reduced regions
    out = g.copy()
    idx = np.flatnonzero(g < 1.0)
    if len(idx):
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]])
        ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b_ in zip(starts, ends):
            e = min(n, b_ + gap)
            gg, prev = g[a:e], 1.0
            seg = np.empty(len(gg))
            for k in range(len(gg)):
                prev = min(gg[k], prev + (1 - prev) * kr)
                seg[k] = prev
            out[a:e] = seg
    out = np.minimum(ndimage.uniform_filter1d(out, 2 * La + 1, mode="nearest"), 1.0)
    return x * out[None, :]


def lufs_on(x, spans):
    if not spans:
        return integrated(x)
    m = np.zeros(x.shape[1], bool)
    for a, b in spans:
        m[ns(a): ns(b)] = True
    return integrated(x[:, m]) if m.sum() > ns(0.5) else integrated(x)


# ------------------------------------------------------------------ main
def auto_cues(sents, mood):
    """Stick Tales defaults: hook hit, scene whooshes, DAY dings, punchline sting, question pop"""
    cues = []
    if not sents:
        return cues
    cues.append({"t": sents[0][1] + 0.02, "type": "impact", "why": "hook end (white flash)"})
    last_scene = max(s[3] for s in sents)
    seen = set()
    for s, e, txt, k in sents:
        if k in seen:
            continue
        seen.add(k)
        if k > 0:
            cues.append({"t": s - 0.03, "type": "whoosh", "why": f"scene {k} cut"})
            if txt.strip().lower().startswith("day"):
                cues.append({"t": s + 0.02, "type": "ding", "why": f"DAY label scene {k}"})
    punch = [x for x in sents if x[3] == last_scene]
    if punch and last_scene > 0:
        cues.append({"t": punch[0][0] + 0.05, "type": "sting", "why": "punchline scene"})
    for s, e, txt, k in sents:
        if txt.strip().endswith("?") and s > sents[-1][0] - 6:
            cues.append({"t": s, "type": "pop", "why": "question to the viewer"})
            break
    return cues


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True)
    ap.add_argument("--segments")
    ap.add_argument("--cues")
    ap.add_argument("--mood", default="cozy", choices=list(MOODS))
    ap.add_argument("--music-db", type=float, default=-8.0, help="music loudness vs voice while speaking (LU)")
    ap.add_argument("--sfx-db", type=float, default=-6.0, help="SFX peak loudness vs voice (LU)")
    ap.add_argument("--tail", type=float, default=1.8)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--no-auto", action="store_true")
    ap.add_argument("--no-music", action="store_true")
    ap.add_argument("--video", help="silent (or old-audio) video to put the mix on")
    ap.add_argument("--final", help="output mp4 when --video is given")
    ap.add_argument("--out", default="mix.wav")
    a = ap.parse_args()

    v = load_audio(a.voice)
    vdur = len(v) / SR
    dur = media_dur(a.video) if a.video else vdur + a.tail
    N = ns(dur)
    voice = np.zeros(N)
    voice[: min(N, len(v))] = v[:N]
    voice = st(voice)

    sents = load_segments(a.segments) if a.segments else []
    spans = [(s, e) for s, e, *_ in sents] if sents else speech_spans_from_audio(v)
    last_word = max(e for s, e in spans) if spans else vdur
    Lv = lufs_on(voice, spans)
    vpeak = float(np.abs(voice).max()) or 1.0
    log(f"voice {vdur:.2f}s, total {dur:.2f}s, voice loudness while speaking {Lv:.1f} LUFS, last word {last_word:.2f}s")

    cues = [] if a.no_auto else auto_cues(sents, a.mood)
    if a.cues:
        cues += json.load(open(a.cues, encoding="utf-8"))
    r = rng(a.seed)

    sfx = np.zeros((2, N))
    report = []
    for c in sorted(cues, key=lambda c: c["t"]):
        x, hit = make_sfx(c, r, a.mood)
        lvl = Lv + a.sfx_db + float(c.get("gain_db", 0)) - (8 if c["type"] in AMBIENT else 0)
        mm = momentary_max(x)
        if np.isfinite(mm):
            x = x * dbg(lvl - mm)
        pk = np.abs(x).max()
        cap = 0.6 * vpeak                                   # no hit pokes out over the narration
        if pk > cap:
            x = x * (cap / pk)
        place(sfx, x, float(c["t"]) - hit)
        report.append(f"{float(c['t']):6.2f}s  {c['type']:<9} {c.get('why', 'cue')}")

    music = np.zeros((2, N))
    if not a.no_music:
        music = build_music(dur, a.mood, a.seed, min(last_word + 0.15, dur - 0.2))
        Lm = lufs_on(music, spans)
        music *= dbg(Lv + a.music_db - Lm)

    mix = voice + music + sfx
    g = TARGET_LUFS - integrated(mix)
    mix = limiter(mix * dbg(g))
    write_wav(a.out, mix)
    base = os.path.splitext(a.out)[0]
    for name, x in (("voice", voice), ("music", music), ("sfx", sfx)):
        write_wav(f"{base}_stem_{name}.wav", x * dbg(g))
    rep = [f"mood {a.mood}, seed {a.seed}, music {a.music_db} LU, sfx {a.sfx_db} LU vs voice",
           f"final: {integrated(mix):.1f} LUFS, true peak {true_peak(mix):.1f} dBTP, {dur:.2f}s",
           "cues:"] + report
    open(f"{base}_cues.txt", "w", encoding="utf-8").write("\n".join(rep) + "\n")
    log("\n".join(rep))

    if a.video:
        out = a.final or base + "_final.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.video, "-i", a.out, "-map", "0:v:0", "-map", "1:a:0",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", out], check=True)
        log("video written:", out)


if __name__ == "__main__":
    main()
