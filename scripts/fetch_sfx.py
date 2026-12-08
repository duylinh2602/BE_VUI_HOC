#!/usr/bin/env python3
"""
Download CC0 UI click audio from Calinou/kenney-ui-audio and synthesize
kid-friendly, non-harsh interactive SFX into public/assets/audio/sfx/.
"""

from __future__ import annotations

import math
import random
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import imageio_ffmpeg
import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
SFX_DIR = ROOT_DIR / "public" / "assets" / "audio" / "sfx"

KENNEY_CLICK_URL = (
    "https://raw.githubusercontent.com/Calinou/kenney-ui-audio/"
    "master/addons/kenney_ui_audio/click1.wav"
)
SAMPLE_RATE = 44100
MIN_BYTES = 1024


def write_wav(path: Path, samples: list[float]) -> None:
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.88 / peak if peak > 0.88 else 1.0
    pcm = bytearray()
    for sample in samples:
        clamped = max(-1.0, min(1.0, sample * scale))
        pcm.extend(struct.pack("<h", int(clamped * 32767)))

    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(bytes(pcm))


def encode_with_ffmpeg(src_wav: Path, dst_audio: Path) -> None:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_exe,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(src_wav),
        str(dst_audio),
    ]
    subprocess.run(cmd, check=True)


def synth_click(duration_s: float = 0.06) -> list[float]:
    n = int(SAMPLE_RATE * duration_s)
    out: list[float] = []
    for i in range(n):
        t = i / SAMPLE_RATE
        env = math.exp(-t * 95.0)
        tone = math.sin(2 * math.pi * 1100 * t) * 0.6 + math.sin(2 * math.pi * 2400 * t) * 0.3
        out.append(tone * env)
    return out


def synth_pop(duration_s: float = 0.11) -> list[float]:
    n = int(SAMPLE_RATE * duration_s)
    out: list[float] = []
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        progress = i / max(1, n - 1)
        freq = 320.0 + 440.0 * (progress**1.3)
        phase += 2 * math.pi * freq / SAMPLE_RATE
        env = math.sin(math.pi * progress) ** 0.75 * math.exp(-t * 14.0)
        out.append(math.sin(phase) * env * 0.9)
    return out


def synth_correct(duration_s: float = 0.62) -> list[float]:
    # Cheerful C-major bell arpeggio: C5, E5, G5, C6
    notes = [(0.0, 523.25), (0.09, 659.25), (0.18, 783.99), (0.27, 1046.50)]
    n = int(SAMPLE_RATE * duration_s)
    out = [0.0] * n
    for start_s, freq in notes:
        start_idx = int(start_s * SAMPLE_RATE)
        for i in range(start_idx, n):
            dt = (i - start_idx) / SAMPLE_RATE
            attack = min(1.0, dt / 0.008)
            decay = math.exp(-dt * 8.5)
            tone = (
                0.70 * math.sin(2 * math.pi * freq * dt)
                + 0.22 * math.sin(2 * math.pi * freq * 2.0 * dt)
                + 0.08 * math.sin(2 * math.pi * freq * 3.0 * dt)
            )
            out[i] += tone * attack * decay * 0.45
    return out


def synth_gentle_try(duration_s: float = 0.38) -> list[float]:
    # Soft, warm wooden "boong" (D4 -> A3 gentle glide, zero harshness)
    n = int(SAMPLE_RATE * duration_s)
    out: list[float] = []
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        progress = i / max(1, n - 1)
        freq = 293.66 - 73.66 * (progress**0.8)
        phase += 2 * math.pi * freq / SAMPLE_RATE
        attack = min(1.0, t / 0.015)
        decay = math.exp(-t * 6.5) * (1.0 - progress**3)
        tone = 0.85 * math.sin(phase) + 0.15 * math.sin(phase * 2.0)
        out.append(tone * attack * decay * 0.8)
    return out


def synth_celebrate(duration_s: float = 1.65) -> list[float]:
    # Festive chime fanfare + warm soft applause shimmer
    n = int(SAMPLE_RATE * duration_s)
    out = [0.0] * n
    fanfare = [
        (0.00, 523.25, 0.35),
        (0.11, 659.25, 0.35),
        (0.22, 783.99, 0.40),
        (0.36, 1046.50, 0.90),
        (0.36, 783.99, 0.85),
        (0.36, 659.25, 0.85),
    ]
    for start_s, freq, dur in fanfare:
        start_idx = int(start_s * SAMPLE_RATE)
        end_idx = min(n, int((start_s + dur) * SAMPLE_RATE))
        for i in range(start_idx, end_idx):
            dt = (i - start_idx) / SAMPLE_RATE
            attack = min(1.0, dt / 0.01)
            decay = math.exp(-dt * 4.2)
            tone = 0.7 * math.sin(2 * math.pi * freq * dt) + 0.2 * math.sin(2 * math.pi * freq * 2 * dt)
            out[i] += tone * attack * decay * 0.30

    # Soft smoothed applause bursts using seeded PRNG + 1-pole low-pass filter
    rng = random.Random(42)
    lp = 0.0
    for i in range(int(0.15 * SAMPLE_RATE), n):
        t = (i - int(0.15 * SAMPLE_RATE)) / SAMPLE_RATE
        clap_env = math.sin(min(1.0, t / 0.25) * math.pi / 2) * math.exp(-max(0.0, t - 0.55) * 2.6)
        pulse = 0.55 + 0.45 * math.sin(2 * math.pi * 7.5 * t)
        white = rng.uniform(-1.0, 1.0)
        lp = lp * 0.82 + white * 0.18
        out[i] += lp * clap_env * pulse * 0.28
    return out


def fetch_kenney_click(tmp_dir: Path) -> Path:
    wav_path = tmp_dir / "click_src.wav"
    try:
        resp = requests.get(KENNEY_CLICK_URL, timeout=15)
        if resp.status_code == 200 and resp.content.startswith(b"RIFF"):
            wav_path.write_bytes(resp.content)
            print("Downloaded CC0 click1.wav from Calinou/kenney-ui-audio")
            return wav_path
    except requests.RequestException as exc:
        print(f"Kenney download fallback ({exc}); synthesizing click...")

    write_wav(wav_path, synth_click())
    return wav_path


def main() -> int:
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    generated: list[Path] = []

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)

        click_wav = fetch_kenney_click(tmp_dir)
        for ext in ("mp3", "ogg"):
            out_file = SFX_DIR / f"click.{ext}"
            encode_with_ffmpeg(click_wav, out_file)
            generated.append(out_file)

        synthesized = {
            "pop.mp3": synth_pop(),
            "correct.mp3": synth_correct(),
            "gentle-try.mp3": synth_gentle_try(),
            "celebrate.mp3": synth_celebrate(),
        }
        for filename, samples in synthesized.items():
            wav_tmp = tmp_dir / f"{filename}.wav"
            write_wav(wav_tmp, samples)
            out_file = SFX_DIR / filename
            encode_with_ffmpeg(wav_tmp, out_file)
            generated.append(out_file)

    print("\n=== SFX GENERATION SUMMARY ===")
    ok = True
    for file_path in generated:
        size = file_path.stat().st_size if file_path.exists() else 0
        status = "OK  " if size >= MIN_BYTES else "SMALL/WARN"
        if size == 0:
            ok = False
        print(f"  {status} {file_path.name:<16} ({size} bytes)")

    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
