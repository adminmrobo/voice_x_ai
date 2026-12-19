# audio — 듣기 자료

이 폴더에는 아래 세 종류의 소리만 둡니다.

1. **코드로 만든 소리** — 순음, 배음, 잡음, 합성음. 만든 스크립트를 `tools/`에 함께 둡니다.
2. **CC0·퍼블릭 도메인 음성** — 예: Mozilla Common Voice(CC0). 파일마다 출처를 아래 표에 적습니다.
3. **제작자가 직접 녹음하고 공개에 동의한 음성**.

## ep00 (0회차)

모두 `tools/make_audio_ep00.py`가 NumPy로 만든 소리입니다. 22,050Hz, 16비트, 모노.

| 파일 | 내용 |
|---|---|
| sine_220/440/880.wav | 순음 (한 옥타브씩) |
| sum_220_440_880.wav | 세 사인파의 합 (배음) |
| chord_a_major.wav | 라장조 화음 (220·277.18·329.63Hz) |
| db_steps_440.wav | 440Hz를 0·−6·−12·−18dB로 |
| noise_uniform.wav / noise_gauss.wav | 균등 난수 잡음 / Box-Muller 정규 난수 잡음 |
| pitch_haru/sia/moa.wav | 하루·시아·모아 높이 가안 (voices/voice_design.json) |

## ep01 (1회차)

`tools/make_audio_ep01.py`가 `tools/voice_synth.py`(소스-필터 합성)로 만든 소리입니다. 사람 녹음이 아닙니다.

| 파일 | 내용 |
|---|---|
| saa_22k/16k/8k.wav | 코드 합성 '사아'를 22.05·16·8kHz로 (푸리에 리샘플링) |
| sweep_22k.wav | 100Hz → 10kHz 스윕 |
| sweep_7k_alias.wav / sweep_7k_clean.wav | 7.35kHz로 줄이기: 거르지 않음(앨리어싱) / 먼저 거름 |
| saa_haru/sia/moa.wav | 세 캐릭터 가안(높이 + 포먼트 배율)의 '사아' |

## ep02 (2회차)

`python3 tools/make_audio_ep02.py` · 22.05kHz · `tools/voice_synth.py`의 `word()`로 만든 낱말 (voice_design.json v2 값)

| 파일 | 내용 |
|---|---|
| {haru,sia,moa}_says_{haru,sia,moa}.wav | 세 캐릭터가 '하루'·'시아'·'모아'를 말하는 소리 (9개) |
| haru_says_haru_fast.wav / _slow.wav | 하루가 '하루'를 1.4배 빠르게 / 0.7배 느리게 (DTW 길이 맞추기용) |

## ep03 (3회차)

`python3 tools/make_audio_ep03.py` · 22.05kHz · `tools/sfx.py`

| 파일 | 내용 |
|---|---|
| clap / whistle / rain / bell.wav | 코드로 만든 박수·휘파람·빗소리·종 |
| mix_rain_clap_speech.wav | 빗소리 + 박수 + 시아 목소리의 "모루"를 섞은 클립 |

페이지의 학습 데이터(말소리 240개, 클립 200개)는 브라우저에서 같은 방법으로 바로 만듭니다.

## ep05 (5회차)

`python3 tools/make_audio_ep05.py` · 22.05kHz · 값은 `voices/voice_design.json` v3

| 파일 | 내용 |
|---|---|
| haru_aa_breath / sia_aa_breath / moa_aa_breath.wav | 세 캐릭터가 숨(Kasdin 1/f^α 잡음)을 섞어 말한 "아" |

## ep06 (6회차)

`python3 tools/make_audio_ep06.py` · 22.05kHz · `tools/voice_tts.py`(규칙 기반 한국어 TTS) · 값은 `voices/voice_design.json` v4

| 파일 | 내용 |
|---|---|
| haru_intro / sia_intro / moa_intro.wav | 세 캐릭터의 첫 자기소개 문장 |

## ep07 (7회차)

`python3 tools/make_audio_ep07.py` · 22.05kHz(자기회귀 예시는 8kHz) · `tools/neural_toy.py` · 좌표는 `voices/voice_space.json`

| 파일 | 내용 |
|---|---|
| haru_line / sia_line / moa_line.wav | 세 캐릭터의 두 문장 발화(화자 유사도 비교용) |
| mix_haru_moa.wav | 하루와 모아의 손잡이를 반씩 섞은 목소리 |
| ar_sia_aa.wav | 작은 자기회귀 신경망이 표본을 하나씩 이어 만든 시아의 "아" |

## ep08 (8회차)

`python3 tools/make_audio_ep08.py` · 22.05kHz(확산 모델 소리는 16kHz) · `tools/diffusion_toy.py`, `tools/voice_check.py` · 값은 `voices/voice_design.json` v5

| 파일 | 내용 |
|---|---|
| trio_hello.wav | 최종 목소리 세 사람의 인사 |
| haru_final / sia_final / moa_final.wav | 최종 목소리(v5) 자기소개 |
| haru_v4_vs_v5 / sia_v4_vs_v5 / moa_v4_vs_v5.wav | 같은 문장을 v4(손잡이 없음) → v5(사람다움 손잡이) 순서로 |
| haru_diff_aa / sia_diff_aa / moa_diff_aa.wav | 작은 확산 모델이 잡음에서 되찾은 주기를 이어 붙인 "아" |
| sia_reverse.wav | 같은 잡음에서 t = 50, 40, 30, 20, 10, 0으로 가는 시아의 "아" |

## v7 (지금 목소리: 모아 = 기준 영상 톤, 하루 = 나이 든 톤, 시아 = 셋 중 가장 어른스러운 톤, 작화선생 = 어른 선생님)

`python3 tools/make_audio_v7.py` · 22.05kHz · 값은 `voices/voice_design.json` v7 (영상 소리는 쓰지 않고 숫자만). 말은 한국어(`_ko`)와 영어(`_en`) 두 가지만 씁니다.

| 파일 | 내용 |
|---|---|
| trio_hello_ko.wav · trio_hello_en.wav | 세 사람의 인사 |
| {haru,sia,moa,teacher}_hello_ko.wav · _hello_en.wav | 자기소개 |
| {haru,sia,moa,teacher}_{neutral,joy,surprise,sad,angry,whisper}_{ko,en}.wav | 감정 하나씩(기본·기쁨·놀람·슬픔·화남·속삭임) |
| {haru,sia,moa,teacher}_emotions_{ko,en}.wav | 감정 6가지를 차례로 |
| {haru,sia,moa}_v6_vs_v7.wav | 같은 한국어 문장을 v6 → v7 순서로 |

## v6 (하루 측정 기준 목소리, 기록)

`python3 tools/make_audio_v6.py` · 22.05kHz · 값은 `voices/voice_design.json` v6 (영상 소리는 쓰지 않고 숫자만)

| 파일 | 내용 |
|---|---|
| trio_hello.wav | v6 세 사람의 인사 |
| haru_intro / sia_intro / moa_intro.wav | v6 자기소개 |
| haru_emotions / sia_emotions / moa_emotions.wav | 기본 → 기쁨 → 놀람 → 슬픔 → 화남 → 속삭임 순서(영어) |
| haru_v5_vs_v6 / sia_v5_vs_v6 / moa_v5_vs_v6.wav | 같은 문장을 v5 → v6 순서로 |
| {haru,sia,moa,teacher}_{neutral,joy,surprise,sad,angry,whisper}.wav | 감정 하나씩(기본·기쁨·놀람·슬픔·화남·속삭임), 영어 |
| haru_hello_en / sia_hello_en / moa_hello_en.wav, trio_hello_en.wav | "Hello"로 시작하는 영어 인사(tools/voice_en.py, CMU 발음 사전) |

라이선스: 이 폴더의 코드 생성음은 CC0 1.0으로 공개합니다(LICENSE). 외부 음성을 더할 때는 그 파일의 원 라이선스를 따릅니다.
