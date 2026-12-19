# 소리를 듣는 기계, 소리를 만드는 기계 (voice_x_ai)

> 소리를 알아듣는 과정을 거꾸로 돌리면 소리를 만들 수 있다.

음성·소리 **인식**의 원리를 규칙 기반(신호처리·통계)과 딥러닝으로 설명하고, 그 화살표를 뒤집어 **생성**까지 따라가는 9회차(0~8) 시리즈입니다. 최종 목표는 연구실 캐릭터 **하루·시아·모아의 가상 목소리**를 처음부터 만드는 것입니다.

[캐릭터 × 인공지능](https://adminmrobo.github.io/character_x_ai/)(그림 편)의 소리 편 자매 시리즈이며, GitHub Pages로 공개합니다.

- 공개 주소(Pages 설정 후): https://adminmrobo.github.io/voice_x_ai/

## 구성

| 회차 | 제목(가안) | 핵심 자료 | 상태 |
|---|---|---|---|
| 0 | [소리를 읽는 수학·통계](episodes/00_math_stats/index.html) | 0막 개념표, ahnboat.xyz ML·DL 해설 | 초안 |
| 1 | [소리는 숫자다](episodes/01_sound_is_numbers/index.html) | 기초 DSP (표본화·STFT·로그 멜·MFCC) | 초안 |
| 2 | [사람이 짠 규칙으로 듣기](episodes/02_rule_based_listening/index.html) | DTW, Rabiner 1989 (HMM) | 초안 |
| 3 | [데이터로 듣기](episodes/03_learning_to_listen/index.html) | CTC 2006, PANNs 2020 | 초안 |
| 4 | [어떤 소리도 알아듣는 기계](episodes/04_whisper/index.html) | Whisper 2022 | 초안 |
| 5 | [잡음은 소리의 원재료](episodes/05_noise/index.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | 초안 |
| 6 | [규칙으로 말하기](episodes/06_rule_based_speech/index.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | 초안 |
| 7 | [신경망으로 말하기](episodes/07_neural_speech/index.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | 초안 |
| 8 | [노이즈에서 목소리로](episodes/08_diffusion_voices/index.html) | DDPM 2020, DiffWave 2021, DDIM 2021, Carlini 외 2023 | 초안 |

회차마다 **다이어그램 · 직접 움직이는 모델 · 차트 · 애니메이션 · 실제로 듣는 소리** 다섯 가지를 갖춥니다.

## 폴더

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## 로컬에서 보기

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

파일을 더블클릭해서 열어도 보이지만, 소리 파형 그림은 로컬 서버에서 열 때만 그려집니다(브라우저가 file:// 에서 파일 읽기를 막기 때문).

## 소리 다시 만들기

```bash
pip install -r requirements.txt
python3 tools/make_audio_ep00.py     # audio/ep00/*.wav
python3 tools/make_audio_ep01.py     # audio/ep01/*.wav (tools/voice_synth.py 사용)
python3 tools/make_audio_ep02.py     # audio/ep02/*.wav (세 캐릭터가 세 이름을 말하는 소리)
python3 tools/make_audio_ep03.py     # audio/ep03/*.wav (박수·휘파람·빗소리·종, tools/sfx.py)
python3 tools/make_audio_ep05.py     # audio/ep05/*.wav (세 캐릭터의 숨 섞인 '아', voice_design.json v3)
python3 tools/make_audio_ep06.py     # audio/ep06/*.wav (세 캐릭터의 자기소개, 규칙 기반 TTS tools/voice_tts.py)
python3 tools/make_audio_ep07.py     # audio/ep07/*.wav + voices/voice_space.json (신경망 장난감 tools/neural_toy.py)
python3 tools/make_audio_ep08.py     # audio/ep08/*.wav + 확산 모델 무게 + voices/final_check.json (최종 목소리 v5)
python3 tools/make_audio_v6.py       # audio/v6/*.wav (하루 영상 측정값에 맞춘 v6 목소리, 영어 인사·감정 6가지는 tools/voice_en.py)
python3 tools/make_audio_v7.py       # audio/v7/*.wav (지금 목소리 v7: 모아 = 기준 영상 톤, 하루·시아는 나이 든 톤, 한국어 _ko · 영어 _en)
```

## 저작권 원칙

- 세 목소리는 처음부터 **가상 음색**으로 만들고, 실존 인물과의 유사도 검사를 거칩니다.
- 학습·듣기 데이터는 **CC0·퍼블릭 도메인** 또는 공개에 동의한 직접 녹음만 씁니다. 비상업(NC) 조건 데이터는 쓰지 않습니다.
- 코드·사전학습 가중치는 **MIT·Apache-2.0**처럼 상업 이용이 열린 라이선스만 쓰고, 가중치의 학습 데이터 출처까지 확인합니다.
- `audio/` 안의 코드 생성음은 CC0로 공개합니다(audio/LICENSE).

## 글

안상선 · (주)M-Robo 대표 · [저자 소개](https://adminmrobo.github.io/who_am_i/who_am_i.html)


영어 발음 사전 `assets/data/cmudict.txt`는 CMU Pronouncing Dictionary(Carnegie Mellon University)이며, 그 허가문(`assets/data/CMUDICT_LICENSE.txt`)을 따릅니다. 이 사전 말고는 외부 데이터를 쓰지 않았습니다.
