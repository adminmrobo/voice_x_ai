# voices — 하루·시아·모아

세 캐릭터의 **가상 목소리**를 회차마다 한 단계씩 쌓는 곳입니다.

| 회차 | 이 폴더에 더해지는 것 |
|---|---|
| 0 | 높이(F0)와 밝기 가안 — `voice_design.json` |
| 1 | 포먼트 배율 가안(formant_scale), 목표 음색 스펙트로그램 |
| 2 | 분위기 가안에 맞춘 v2 값(F0·높낮이 폭·포먼트 배율·기울기·숨소리), F0로 세 목소리를 가르는 기준 |
| 3 | CTC 강제 정렬로 본 음소 길이(6회차 박자 규칙의 출발점) |
| 4 | Whisper 채점표(CER·압축률·평균 로그 확률·VAD)와 사전 검사 |
| 5 | 숨소리 노이즈 색 — voice_design.json v3 (하루 숨 0.08·α 0.6, 시아 0.05·α 1.0, 모아 0.28·α 1.5), audio/ep05/*_aa_breath.wav |
| 6 | 규칙 버전 목소리 — voice_design.json v4 (말 빠르기·끝맺음), tools/voice_tts.py, audio/ep06/*_intro.wav |
| 7 | 목소리 공간 좌표 — voices/voice_space.json, audio/ep07 |
| 8 | 최종 v5 — 사람다움 손잡이(jitter·shimmer·drift), voices/final_check.json, audio/ep08 |

8회차에서 **최종 v5**로 확정했습니다. 캐릭터 설정(나이·성격·원하는 음색)이 정해지면 손잡이 값만 바꿔 다시 맞출 수 있습니다.

## 분위기 가안 (2026-12-18)

참고 영상에서 **말로 된 인상만** 뽑았습니다. 영상의 소리는 저장·분석·학습에 쓰지 않으며, 특정 성우의 목소리를 흉내 내지 않습니다.

| 캐릭터 | 분위기 | 말투 | 숫자로 옮길 방향 |
|---|---|---|---|
| 하루 | 밝음 · 활기 · 장난기 | 빠른 편, 높낮이 폭 넓게 | 높이 폭↑, 밝기↑ |
| 시아 | 차분함 · 또렷함 · 당참 | 보통 빠르기, 높낮이 폭 좁게 | 높이는 가운데로, 밝기 조금↓ |
| 모아 | 부드러움 · 수줍음 · 따뜻함 | 느린 편, 숨소리 조금 | 낮은 높이 유지, 숨소리↑(5회차) |

2회차에서 이 방향에 맞춰 숫자를 v2로 다시 정했습니다(하루 250Hz·폭 넓게, 시아 230Hz·폭 좁게, 모아 200Hz·숨소리 조금). 이전 값은 `voice_design.json`의 history에 남겼습니다.

## 최종 목소리 쓰는 법 (v5, 2026-12-19)

최종 목소리 = 6회차 규칙 TTS + `voice_design.json` v5 값. 사람 녹음은 쓰지 않았고, 값·코드·소리 모두 CC0입니다.

```python
import sys; sys.path.insert(0, "tools")
from voice_tts import load_voices, speak
V = load_voices()                                   # voices/voice_design.json v5
y, info = speak("안녕하세요! 저는 하루예요.", V["haru"], sr=22050, seed=1)
```

```html
<script src="assets/js/voice-kit.js"></script><script src="assets/js/voice-tts.js"></script>
<script> var s = VK.speak("안녕하세요. 저는 시아입니다.", VK.VOICES5.sia); VK.play(s.y, 16000); </script>
```

| 캐릭터 | 높이 · 폭 | 몸집 · 밝기 | 숨 양 · 색 | 빠르기 · 끝맺음 | 지터 · 시머 · 느린 흔들림 |
|---|---|---|---|---|---|
| 하루 | 250Hz · 0.25 | 1.08 · 0.8 | 0.08 · 0.6 | 1.12 · bright | 0.6% · 2.8% · 1.5% |
| 시아 | 230Hz · 0.10 | 1.00 · 1.0 | 0.05 · 1.0 | 1.00 · clear | 0.4% · 2.2% · 1.0% |
| 모아 | 200Hz · 0.12 | 0.95 · 1.2 | 0.28 · 1.5 | 0.88 · soft | 0.7% · 3.2% · 1.2% |

검사표(`final_check.json`, `python tools/make_audio_ep08.py`로 다시 만듦): 높이 가운데값 254 · 232 · 200Hz(사분위 상자가 서로 겹치지 않음), 낱말 알아듣기(다른 두 캐릭터를 본보기로 한 DTW) 30/30, 화자 유사도 같은 캐릭터 평균 0.74 · 다른 캐릭터 평균 −0.37. 사람 듣기 평가(MOS)와 실존 인물과의 비교는 하지 않았습니다. 듣기 예: `audio/ep08/trio_hello.wav`, `*_final.wav`.
