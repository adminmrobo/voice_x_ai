"""1회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

    python tools/make_audio_ep01.py
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from voice_synth import saa  # noqa: E402

SR = 22050
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio" / "ep01"


def save(name, x, sr):
    OUT.mkdir(parents=True, exist_ok=True)
    x = np.clip(x, -1, 1)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    print("wrote", name, sr, f"{len(x) / sr:.2f}s")


def fft_resample(x, sr_from, sr_to):
    """푸리에 변환으로 새 표본화 주파수의 나이퀴스트보다 높은 성분을 잘라 내고 다시 잰다."""
    n_to = int(round(len(x) * sr_to / sr_from))
    X = np.fft.rfft(x)
    keep = n_to // 2 + 1
    Y = np.zeros(keep, dtype=complex)
    m = min(keep, len(X))
    Y[:m] = X[:m]
    return np.fft.irfft(Y, n=n_to) * n_to / len(x)


def fade(x, sr, ms=20):
    n = int(sr * ms / 1000)
    x = x.copy()
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return x


def main():
    v = saa(SR) * 0.6
    save("saa_22k.wav", v, SR)
    save("saa_16k.wav", fft_resample(v, SR, 16000), 16000)
    save("saa_8k.wav", fft_resample(v, SR, 8000), 8000)

    # 낮은 음에서 높은 음으로 미끄러지는 소리(스윕) 100Hz → 10kHz, 2초
    t = np.arange(int(SR * 2.0)) / SR
    f0, f1, T = 100.0, 10000.0, 2.0
    phase = 2 * np.pi * f0 * T / np.log(f1 / f0) * (np.exp(t / T * np.log(f1 / f0)) - 1)
    sweep = fade(np.sin(phase) * 0.4, SR)
    save("sweep_22k.wav", sweep, SR)
    save("sweep_7k_alias.wav", sweep[::3], SR // 3)                 # 거르지 않고 세 개 중 하나만 → 겹침(앨리어싱)
    save("sweep_7k_clean.wav", fade(fft_resample(sweep, SR, SR // 3), SR // 3), SR // 3)

    # 오늘의 목소리: 세 캐릭터의 '사아' (높이 + 포먼트 배율 가안)
    design = json.loads((ROOT / "voices" / "voice_design.json").read_text(encoding="utf-8"))
    for i, c in enumerate(design["characters"]):
        x = saa(SR, f0=c["f0_hz"], scale=c["formant_scale"], seed=10 + i) * 0.6
        save(f"saa_{c['id']}.wav", x, SR)


if __name__ == "__main__":
    main()
