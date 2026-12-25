**[한국어](#ko) · [English](#en) · [中文](#zh) · [日本語](#ja) · [Oʻzbekcha](#uz) · [Русский](#ru) · [Tiếng Việt](#vi)**

---

<a id="ko"></a>

# 소리를 듣는 기계, 소리를 만드는 기계 (voice_x_ai)

> 소리를 알아듣는 과정을 거꾸로 돌리면 소리를 만들 수 있다.

음성·소리 **인식**의 원리를 규칙 기반(신호처리·통계)과 딥러닝으로 설명하고, 그 화살표를 뒤집어 **생성**까지 따라가는 9회차(0~8) 시리즈입니다. 최종 목표는 연구실 캐릭터 **하루·시아·모아의 가상 목소리**를 처음부터 만드는 것입니다.

[캐릭터 × 인공지능](https://adminmrobo.github.io/character_x_ai/)(그림 편)의 소리 편 자매 시리즈이며, GitHub Pages로 공개합니다.

- 공개 주소(Pages 설정 후): https://adminmrobo.github.io/voice_x_ai/

## 언어

이 시리즈는 한국어 원본과 외국어판 6개로 볼 수 있다.

- 고르는 방법: 화면 최상단 메뉴의 🌐 언어 선택 상자나 오른쪽 아래 🌐 배너에서 고른다. 고른 언어는 브라우저에 기억된다.
- 자동 전환: 한국어 페이지에 처음 들어오면, 브라우저 언어가 지원 언어일 때 그 언어판으로 옮겨 간다. 번역판 주소로 들어오면 그대로 연다.
- 주소 끝에 `?lang=en`처럼 붙이면 그 언어로 바로 연다.
- 언어판 파일은 `이름.언어코드.html` 꼴이다.

<!-- i18n:langtable -->
| 언어 | 파일 이름 | 바로 보기 |
|---|---|---|
| 한국어 | `index.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [바로 보기](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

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

---

<a id="en"></a>

# Machines that hear sound, machines that make sound (voice_x_ai)

> Run the process of recognizing sound backwards and you can make sound.

A nine-episode series (0–8) that explains the principles of speech and sound **recognition** through rule-based methods (signal processing and statistics) and deep learning, then follows the arrow in reverse to **generation**. The ultimate goal is to build, from scratch, the fictional voices of the lab's characters **Haru, Sia, and Moa**.

A sound companion series to [Character × AI](https://adminmrobo.github.io/character_x_ai/) (the drawing series), published on GitHub Pages.

- Public address (after Pages setup): https://adminmrobo.github.io/voice_x_ai/index.en.html

## Language

This series is available in the Korean original and six translated editions.

- How to choose: pick from the 🌐 language selector in the top menu, or from the 🌐 banner at the bottom right. Your choice is remembered in the browser.
- Auto-switching: on your first visit to the Korean page, if your browser language is a supported one, it moves you to that language edition. If you open a translated address directly, it opens as is.
- Add `?lang=en` (or similar) to the end of the address to open directly in that language.
- Language files are named `name.languagecode.html`.

<!-- i18n:langtable -->
| Language | File name | Open |
|---|---|---|
| 한국어 | `index.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [Open](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

## Structure

| Episode | Title (tentative) | Core material | Status |
|---|---|---|---|
| 0 | [The math and statistics for reading sound](episodes/00_math_stats/index.en.html) | Episode 0 concept table, ahnboat.xyz ML and DL articles | Draft |
| 1 | [Sound is numbers](episodes/01_sound_is_numbers/index.en.html) | Foundational DSP (sampling, STFT, log mel, MFCC) | Draft |
| 2 | [Listening with rules people wrote](episodes/02_rule_based_listening/index.en.html) | DTW, Rabiner 1989 (HMM) | Draft |
| 3 | [Listening by learning from data](episodes/03_learning_to_listen/index.en.html) | CTC 2006, PANNs 2020 | Draft |
| 4 | [A machine that understands any sound](episodes/04_whisper/index.en.html) | Whisper 2022 | Draft |
| 5 | [Noise is the raw material of sound](episodes/05_noise/index.en.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | Draft |
| 6 | [Speaking with rules](episodes/06_rule_based_speech/index.en.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | Draft |
| 7 | [Speaking with neural networks](episodes/07_neural_speech/index.en.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | Draft |
| 8 | [From noise to voice](episodes/08_diffusion_voices/index.en.html) | DDPM 2020, DiffWave 2021, DDIM 2021, Carlini et al. 2023 | Draft |

Each episode includes five things: **diagrams · hands-on models · charts · animations · sounds you can actually hear**.

## Folder

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## Viewing locally

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

Double-clicking the files opens them, but the sound waveform graphs are only drawn when served from a local server (browsers block file reads under file://).

## Re-making the sounds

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

## Copyright principles

- The three voices were built from the start as **fictional timbres** and went through a similarity check against real people.
- For training and listening data, we use only **CC0 or public domain** material, or direct recordings with consent to publish. Non-commercial (NC) licensed data is not used.
- For code and pretrained weights, we use only licenses that allow commercial use, such as **MIT or Apache-2.0**, and we also check the training data sources of the weights.
- The code-generated sounds in `audio/` are released under CC0 (audio/LICENSE).

## Writing

Ahn Sangsun · CEO, M-Robo Inc. · [Author profile](https://adminmrobo.github.io/who_am_i/who_am_i.html)


The English pronunciation dictionary `assets/data/cmudict.txt` is the CMU Pronouncing Dictionary (Carnegie Mellon University), and it follows that permission notice (`assets/data/CMUDICT_LICENSE.txt`). No external data other than this dictionary was used.

---

<a id="zh"></a>

# 听声音的机器，做声音的机器 (voice_x_ai)

> 把识别声音的过程倒过来，就能制造声音。

这是一个 9 集（0~8）系列，讲解声音 **识别** 的原理（基于规则的方法：信号处理与统计；以及深度学习），并沿着这个箭头反过来，一直讲到 **生成**。最终目标是从零开始制作实验室角色 **Haru·Sia·Moa** 的虚拟声音。

这是 [角色 × 人工智能](https://adminmrobo.github.io/character_x_ai/)（绘画篇）的声音篇姊妹系列，通过 GitHub Pages 公开。

- 公开地址（Pages 设置后）：https://adminmrobo.github.io/voice_x_ai/index.zh.html

## 语言

本系列提供韩语原版与 6 种外语版本。

- 选择方法：在页面最上方菜单的 🌐 语言选择框或右下角 🌐 横幅中选择。所选语言会保存在浏览器中。
- 自动切换：首次访问韩语页面时，如果浏览器语言是受支持的语言，会切换到该语言版本。通过翻译版地址进入则直接打开。
- 在地址末尾加上 `?lang=en` 这样的参数，即可直接以该语言打开。
- 语言版文件名格式为 `名称.语言代码.html`。

<!-- i18n:langtable -->
| 语言 | 文件名 | 直接查看 |
|---|---|---|
| 한국어 | `index.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [直接查看](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

## 结构

| 集 | 标题（暂定） | 核心资料 | 状态 |
|---|---|---|---|
| 0 | [读懂声音的数学·统计](episodes/00_math_stats/index.zh.html) | 第0幕概念表，ahnboat.xyz 的 ML·DL 讲解 | 草稿 |
| 1 | [声音是数字](episodes/01_sound_is_numbers/index.zh.html) | 基础 DSP（采样·STFT·对数梅尔·MFCC） | 草稿 |
| 2 | [用人编写的规则来听](episodes/02_rule_based_listening/index.zh.html) | DTW, Rabiner 1989 (HMM) | 草稿 |
| 3 | [用数据来听](episodes/03_learning_to_listen/index.zh.html) | CTC 2006, PANNs 2020 | 草稿 |
| 4 | [能听懂任何声音的机器](episodes/04_whisper/index.zh.html) | Whisper 2022 | 草稿 |
| 5 | [噪声是声音的原材料](episodes/05_noise/index.zh.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | 草稿 |
| 6 | [用规则来说话](episodes/06_rule_based_speech/index.zh.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | 草稿 |
| 7 | [用神经网络来说话](episodes/07_neural_speech/index.zh.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | 草稿 |
| 8 | [从噪声到声音](episodes/08_diffusion_voices/index.zh.html) | DDPM 2020，DiffWave 2021，DDIM 2021，Carlini 等 2023 | 草稿 |

每集都具备 **示意图 · 可直接操作的模型 · 图表 · 动画 · 可实际聆听的声音** 五个要素。

## 文件夹

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## 本地查看

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

直接双击文件也能看，但声音波形图只有在本地服务器上打开时才会绘制（因为浏览器会禁止 file:// 读取文件）。

## 重新制作声音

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

## 版权原则

- 三个角色的声音从一开始就以**虚拟音色**制作，并经过与真实人物的相似度检验。
- 学习与听力数据只使用 **CC0·公有领域** 或已同意公开的本人录音。不使用非商业（NC）条件的数据。
- 代码与预训练权重只使用 **MIT·Apache-2.0** 等允许商业使用的许可证，并确认权重的训练数据来源。
- `audio/` 中由代码生成的声音以 CC0 公开（audio/LICENSE）。

## 作者

安相善 · (株)M-Robo 社长 · [作者简介](https://adminmrobo.github.io/who_am_i/who_am_i.html)


英语发音词典 `assets/data/cmudict.txt` 为 CMU Pronouncing Dictionary（Carnegie Mellon University），遵循其许可声明（`assets/data/CMUDICT_LICENSE.txt`）。除此词典外，未使用任何外部数据。

---

<a id="ja"></a>

# 音を聞く機械、音を作る機械 (voice_x_ai)

> 音を聞き取る過程を逆に回すと、音を作れる。

音声・音の**認識**の原理をルールベース（信号処理・統計）とディープラーニングで説明し、その矢印を逆にして**生成**までたどる9回（0～8）のシリーズです。最終目標は研究室のキャラクター**ハル・シア・モアの架空の声**を最初から作ることです。

[キャラクター × 人工知能](https://adminmrobo.github.io/character_x_ai/)（絵の編）の音編の姉妹シリーズで、GitHub Pages で公開しています。

- 公開アドレス（Pages 設定後）: https://adminmrobo.github.io/voice_x_ai/index.ja.html

## 言語

このシリーズは韓国語の原本と外国語版6つで読めます。

- 選び方: 画面最上部のメニューの 🌐 言語選択ボックス、または右下の 🌐 バナーから選びます。選んだ言語はブラウザに記憶されます。
- 自動切り替え: 韓国語のページに初めて入ると、ブラウザの言語が対応言語の場合にその言語版へ移ります。翻訳版のアドレスで入った場合はそのまま開きます。
- アドレスの末尾に `?lang=en` のように付けると、その言語ですぐ開きます。
- 言語版のファイルは `名前.言語コード.html` の形です。

<!-- i18n:langtable -->
| 言語 | ファイル名 | すぐ見る |
|---|---|---|
| 한국어 | `index.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [すぐ見る](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

## 構成

| 回 | タイトル（仮） | 主な資料 | 状態 |
|---|---|---|---|
| 0 | [音を読む数学・統計](episodes/00_math_stats/index.ja.html) | 0幕の概念表、ahnboat.xyz の ML・DL 解説 | 初稿 |
| 1 | [音は数字である](episodes/01_sound_is_numbers/index.ja.html) | 基礎 DSP（標本化・STFT・対数メル・MFCC） | 初稿 |
| 2 | [人が書いたルールで聴く](episodes/02_rule_based_listening/index.ja.html) | DTW, Rabiner 1989 (HMM) | 初稿 |
| 3 | [データから聴く](episodes/03_learning_to_listen/index.ja.html) | CTC 2006, PANNs 2020 | 初稿 |
| 4 | [どんな音も聞き取る機械](episodes/04_whisper/index.ja.html) | Whisper 2022 | 初稿 |
| 5 | [ノイズは音の原材料](episodes/05_noise/index.ja.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | 初稿 |
| 6 | [ルールで話す](episodes/06_rule_based_speech/index.ja.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | 初稿 |
| 7 | [ニューラルネットで話す](episodes/07_neural_speech/index.ja.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | 初稿 |
| 8 | [ノイズから声へ](episodes/08_diffusion_voices/index.ja.html) | DDPM 2020、DiffWave 2021、DDIM 2021、Carlini ほか 2023 | 初稿 |

各回に **図・直接動かせるモデル・グラフ・アニメーション・実際に聞ける音** の五つを備えます。

## フォルダ

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## ローカルで見る

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

ファイルをダブルクリックして開いても見えますが、音の波形の図はローカルサーバーで開いたときだけ描かれます（ブラウザが file:// でファイルを読むのを禁じるため）。

## 音を作り直す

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

## 著作権の原則

- 3つの声は最初から**架空の音色**として作り、実在の人物との類似度の検査を経ています。
- 学習・聴取データは **CC0・パブリックドメイン** か、公開に同意した直接録音だけを使います。非商用（NC）条件のデータは使いません。
- コード・事前学習済みの重みは **MIT・Apache-2.0** のように商用利用が許されたライセンスだけを使い、重みの学習データの出所まで確認します。
- `audio/` 内のコード生成音は CC0 で公開します（audio/LICENSE）。

## 文

安相善 · (株)M-Robo 代表 · [著者紹介](https://adminmrobo.github.io/who_am_i/who_am_i.html)


英語の発音辞書 `assets/data/cmudict.txt` は CMU Pronouncing Dictionary（Carnegie Mellon University）で、その許諾文（`assets/data/CMUDICT_LICENSE.txt`）に従います。この辞書以外に外部データは使っていません。

---

<a id="uz"></a>

# Ovozni eshituvchi mashina, ovoz yaratuvchi mashina (voice_x_ai)

> Ovozni tushunish jarayonini teskari aylantirsak, ovoz yaratish mumkin.

Ovoz/nutqni **tanib olish** tamoyilini qoida asosida (signal ishlovi·statistika) va chuqur o'rganish bilan tushuntiradigan, so'ng o'sha o'qni teskari aylantirib **yaratish**gacha boradigan 9 qismli (0–8) seriya. Yakuniy maqsad — laboratoriya personajlari **Haru·Sia·Moa ning virtual ovozini** noldan yaratish.

[Personaj × sun'iy intellekt](https://adminmrobo.github.io/character_x_ai/) (rasm bo'limi) ning ovoz bo'limi sherik seriyasi, GitHub Pages orqali ochiq.

- Ochiq manzil (Pages sozlanganidan keyin): https://adminmrobo.github.io/voice_x_ai/index.uz.html

## Til

Bu seriya koreyscha asl nusxa va 6 ta tarjimada ko'riladi.

- Tanlash: sahifaning yuqori menyusidagi 🌐 til tanlovchi yoki o'ng pastdagi 🌐 bannerdan tanlang. Tanlangan til brauzerda eslab qolinadi.
- Avtomatik o'tish: koreyscha sahifaga birinchi kirganda, brauzer tili qo'llab-quvvatlanadigan bo'lsa, o'sha tildagi sahifaga o'tiladi. Tarjima manziliga kirilsa, o'sha holatda ochiladi.
- Manzil oxiriga `?lang=en` kabi qo'shsangiz, o'sha tilda to'g'ridan-to'g'ri ochiladi.
- Tildagi fayl nomi `nom.tilkodi.html` shaklida.

<!-- i18n:langtable -->
| Til | Fayl nomi | Ko'rish |
|---|---|---|
| 한국어 | `index.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [Ko'rish](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

## Tuzilma

| Qism | Sarlavha (vaqtinchalik) | Asosiy material | Holat |
|---|---|---|---|
| 0 | [Ovozni o'qish matematikasi va statistikasi](episodes/00_math_stats/index.uz.html) | 0-parda tushunchalar jadvali, ahnboat.xyz ML·DL sharhlari | Qoralama |
| 1 | [Ovoz — bu raqam](episodes/01_sound_is_numbers/index.uz.html) | Asosiy DSP (diskretlash·STFT·log mel·MFCC) | Qoralama |
| 2 | [Odam yozgan qoidalar bilan tinglash](episodes/02_rule_based_listening/index.uz.html) | DTW, Rabiner 1989 (HMM) | Qoralama |
| 3 | [Ma'lumot bilan tinglash](episodes/03_learning_to_listen/index.uz.html) | CTC 2006, PANNs 2020 | Qoralama |
| 4 | [Har qanday ovozni tushunadigan mashina](episodes/04_whisper/index.uz.html) | Whisper 2022 | Qoralama |
| 5 | [Shovqin — ovozning xom ashyosi](episodes/05_noise/index.uz.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | Qoralama |
| 6 | [Qoida bilan gapirish](episodes/06_rule_based_speech/index.uz.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | Qoralama |
| 7 | [Neyron tarmoq bilan gapirish](episodes/07_neural_speech/index.uz.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | Qoralama |
| 8 | [Shovqindan ovozgacha](episodes/08_diffusion_voices/index.uz.html) | DDPM 2020, DiffWave 2021, DDIM 2021, Carlini va b. 2023 | Qoralama |

Har bir qismda **diagrammalar · qo'lda harakatlanadigan model · grafiklar · animatsiyalar · haqiqatda eshitiladigan ovoz** beshta narsa bo'ladi.

## Papka

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## Mahalliy ko'rish

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

Faylni ikki marta bosib ochsangiz ham ko'rinadi, lekin ovoz to'lqini rasmi faqat mahalliy serverda chiziladi (brauzer file:// dan fayl o'qishni taqiqlaydi).

## Ovozni qayta yaratish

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

## Mualliflik huquqi tamoyili

- Uchta ovoz boshidanoq **virtual timbr** sifatida yaratiladi va haqiqiy shaxsga o'xshashlikka tekshiruvdan o'tadi.
- O'quv va tinglash ma'lumotlari faqat **CC0·ommaviy domen** yoki oshkor qilishga rozi bo'lgan shaxsiy yozuvlardir. Faqat tijoriy bo'lmagan (NC) shartli ma'lumot ishlatilmaydi.
- Kod va oldindan o'rgatilgan og'irliklar faqat **MIT·Apache-2.0** kabi tijoriy foydalanishga ochiq litsenziyali bo'lishi kerak, og'irliklarning o'quv ma'lumoti manbasi ham tekshiriladi.
- `audio/` ichidagi kod yaratgan ovozlar CC0 bilan ochiq (audio/LICENSE).

## Muallif

Ahn Sangsun · (M-Robo kompaniyasi rahbari) · [muallif haqida](https://adminmrobo.github.io/who_am_i/who_am_i.html)


Ingliz talaffuz lug'ati `assets/data/cmudict.txt` — CMU Pronouncing Dictionary (Carnegie Mellon University), uning ruxsatnomasi (`assets/data/CMUDICT_LICENSE.txt`) ga bo'ysunadi. Bu lug'atdan tashqari tashqi ma'lumot ishlatilmagan.

---

<a id="ru"></a>

# Машина, которая слушает звук, и машина, которая создаёт звук (voice_x_ai)

> Если обратить процесс распознавания звука, можно создавать звук.

Это серия из 9 эпизодов (0–8), в которой объясняется принцип **распознавания** речи и звука по правилам (обработка сигналов, статистика) и глубоким обучением, а затем переворачивается стрелка и показывается **генерация**. Конечная цель — с нуля создать виртуальные голоса персонажей лаборатории **Хару, Сии и Моа**.

Это звуковая сестра-серия [Персонаж × ИИ](https://adminmrobo.github.io/character_x_ai/) (визуальная часть), публикуется через GitHub Pages.

- Публичный адрес (после настройки Pages): https://adminmrobo.github.io/voice_x_ai/index.ru.html

## Язык

Эта серия доступна на корейском оригинале и на 6 иностранных языках.

- Как выбрать: в верхнем меню выберите язык в поле 🌐 или в баннере 🌐 в правом нижнем углу. Выбранный язык запоминается в браузере.
- Автопереход: при первом открытии корейской страницы, если язык браузера поддерживается, вы переходите на его версию. Если вы открыли адрес перевода, страница открывается как есть.
- Добавив в конец адреса, например, `?lang=en`, можно сразу открыть нужный язык.
- Файлы языковых версий имеют вид `имя.код_языка.html`.

<!-- i18n:langtable -->
| Язык | Имя файла | Открыть |
|---|---|---|
| 한국어 | `index.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [Открыть](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

## Состав

| Серия | Название (черновик) | Основной материал | Статус |
|---|---|---|---|
| 0 | [Математика и статистика звука](episodes/00_math_stats/index.ru.html) | Таблица понятий 0-го акта, разборы ML·DL на ahnboat.xyz | Черновик |
| 1 | [Звук — это числа](episodes/01_sound_is_numbers/index.ru.html) | Базовая DSP (дискретизация·STFT·лог-мел·MFCC) | Черновик |
| 2 | [Слушание по правилам, написанным человеком](episodes/02_rule_based_listening/index.ru.html) | DTW, Rabiner 1989 (HMM) | Черновик |
| 3 | [Слушание, которому учатся на данных](episodes/03_learning_to_listen/index.ru.html) | CTC 2006, PANNs 2020 | Черновик |
| 4 | [Машина, которая распознаёт любые звуки](episodes/04_whisper/index.ru.html) | Whisper 2022 | Черновик |
| 5 | [Шум — исходный материал звука](episodes/05_noise/index.ru.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | Черновик |
| 6 | [Говорить по правилам](episodes/06_rule_based_speech/index.ru.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | Черновик |
| 7 | [Говорить с помощью нейросети](episodes/07_neural_speech/index.ru.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | Черновик |
| 8 | [От шума к голосу](episodes/08_diffusion_voices/index.ru.html) | DDPM 2020, DiffWave 2021, DDIM 2021, Carlini и др. 2023 | Черновик |

В каждой серии есть **схемы · модели для самостоятельного управления · графики · анимации · звуки, которые можно послушать** — пять элементов.

## Папка

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## Просмотр локально

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

Файлы открываются и двойным щелчком, но графики звуковых волн рисуются только на локальном сервере (браузер не разрешает читать файлы через file://).

## Пересоздать звуки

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

## Принципы авторских прав

- Все три голоса с самого начала созданы как **виртуальные тембры** и проходят проверку на сходство с реальными людьми.
- Учебные и слуховые материалы — только **CC0 · общественное достояние** или записи, сделанные с согласием на публикацию. Данные с условием NC (некоммерческое использование) не используются.
- Код и предобученные веса — только с лицензиями **MIT·Apache-2.0** и другими, разрешающими коммерческое использование; дополнительно проверяется источник обучающих данных весов.
- Звуки, созданные кодом в `audio/`, публикуются под CC0 (audio/LICENSE).

## Автор

Ан Сангсун · генеральный директор M-Robo · [о авторе](https://adminmrobo.github.io/who_am_i/who_am_i.html)


Английский словарь произношения `assets/data/cmudict.txt` — это CMU Pronouncing Dictionary (Carnegie Mellon University), действуют условия его лицензии (`assets/data/CMUDICT_LICENSE.txt`). Кроме этого словаря внешние данные не использовались.

---

<a id="vi"></a>

# Máy nghe âm thanh, máy tạo âm thanh (voice_x_ai)

> Chạy ngược quá trình nghe hiểu âm thanh thì có thể tạo ra âm thanh.

Loạt 9 tập (0~8) giải thích nguyên lý **nhận dạng** giọng nói·âm thanh bằng quy tắc dựa trên (xử lý tín hiệu·thống kê) và học sâu, rồi lật mũi tên đó để đi đến **tạo**. Mục tiêu cuối là tạo từ đầu giọng ảo của các nhân vật phòng nghiên cứu **Haru·Sia·Moa**.

Đây là loạt bài anh em phần âm thanh của [Nhân vật × Trí tuệ nhân tạo](https://adminmrobo.github.io/character_x_ai/) (phần hình ảnh), được công bố qua GitHub Pages.

- Địa chỉ công khai (sau khi thiết lập Pages): https://adminmrobo.github.io/voice_x_ai/index.vi.html

## Ngôn ngữ

Loạt bài này có bản tiếng Hàn gốc và 6 bản ngoại ngữ.

- Cách chọn: Chọn ở hộp 🌐 Ngôn ngữ trên menu đầu trang hoặc ở biểu ngữ 🌐 góc dưới bên phải. Ngôn ngữ đã chọn được trình duyệt ghi nhớ.
- Tự động chuyển: Khi vào trang tiếng Hàn lần đầu, nếu ngôn ngữ trình duyệt được hỗ trợ thì sẽ chuyển sang bản ngôn ngữ đó. Nếu vào bằng địa chỉ bản dịch thì mở đúng bản đó.
- Thêm `?lang=en` vào cuối địa chỉ để mở ngay bằng ngôn ngữ đó.
- Tệp bản ngôn ngữ có dạng `tên.mã_ngôn_ngữ.html`.

<!-- i18n:langtable -->
| Ngôn ngữ | Tên tệp | Xem ngay |
|---|---|---|
| 한국어 | `index.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.html) |
| English | `index.en.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.en.html) |
| 中文 | `index.zh.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.zh.html) |
| 日本語 | `index.ja.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.ja.html) |
| Oʻzbekcha | `index.uz.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.uz.html) |
| Русский | `index.ru.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.ru.html) |
| Tiếng Việt | `index.vi.html` | [Xem ngay](https://adminmrobo.github.io/voice_x_ai/index.vi.html) |
<!-- /i18n:langtable -->

## Cấu trúc

| Tập | Tiêu đề (dự kiến) | Tài liệu chính | Trạng thái |
|---|---|---|---|
| 0 | [Toán và thống kê để đọc âm thanh](episodes/00_math_stats/index.vi.html) | Bảng khái niệm hồi 0, giải thích ML·DL của ahnboat.xyz | Bản nháp |
| 1 | [Âm thanh là số](episodes/01_sound_is_numbers/index.vi.html) | DSP cơ bản (lấy mẫu·STFT·mel log·MFCC) | Bản nháp |
| 2 | [Nghe bằng quy tắc con người viết](episodes/02_rule_based_listening/index.vi.html) | DTW, Rabiner 1989 (HMM) | Bản nháp |
| 3 | [Nghe bằng dữ liệu](episodes/03_learning_to_listen/index.vi.html) | CTC 2006, PANNs 2020 | Bản nháp |
| 4 | [Máy biết nghe mọi âm thanh](episodes/04_whisper/index.vi.html) | Whisper 2022 | Bản nháp |
| 5 | [Nhiễu là nguyên liệu của âm thanh](episodes/05_noise/index.vi.html) | Box-Muller 1958, Ziggurat 2000, Kasdin 1995, DiffWave 2021 | Bản nháp |
| 6 | [Nói bằng quy tắc](episodes/06_rule_based_speech/index.vi.html) | Fant 1960, Klatt 1980, Griffin-Lim 1984, Tacotron 2017 | Bản nháp |
| 7 | [Nói bằng mạng nơ-ron](episodes/07_neural_speech/index.vi.html) | WaveNet 2016, GAN 2014, HiFi-GAN 2020 | Bản nháp |
| 8 | [Từ nhiễu đến giọng nói](episodes/08_diffusion_voices/index.vi.html) | DDPM 2020, DiffWave 2021, DDIM 2021, Carlini và cs. 2023 | Bản nháp |

Mỗi tập có đủ **sơ đồ · mô hình chạy trực tiếp · biểu đồ · hoạt hình · âm thanh thật để nghe** năm thứ.

## Thư mục

```
index.html              시리즈 목차 (GitHub Pages 첫 화면)
episodes/NN_*/          회차별 해설 HTML (외부 라이브러리 없이 동작)
audio/                  듣기 자료. 코드로 만든 소리와 CC0 음성만 (audio/README.md)
notebooks/              전처리·생성 실습 노트북
voices/                 하루·시아·모아 음색 설계표와 완성 샘플
tools/                  소리·그림을 만드는 스크립트
assets/                 공통 스타일, 캐릭터 그림
```

## Xem trên máy cục bộ

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

Mở tệp bằng cách nhấp đúp vẫn xem được, nhưng hình sóng âm thanh chỉ vẽ được khi mở qua máy chủ cục bộ (vì trình duyệt chặn đọc tệp qua file://).

## Tạo lại âm thanh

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

## Nguyên tắc bản quyền

- Ba giọng được tạo từ đầu thành **âm sắc ảo** và phải qua kiểm tra độ giống với người thật.
- Dữ liệu học·nghe chỉ dùng **CC0·thuộc công cộng** hoặc bản thu trực tiếp của người đồng ý công khai. Không dùng dữ liệu có điều kiện phi thương mại (NC).
- Mã·trọng số đã huấn luyện chỉ dùng giấy phép cho phép sử dụng thương mại như **MIT·Apache-2.0**, và kiểm tra cả nguồn dữ liệu huấn luyện của trọng số.
- Âm thanh tạo bằng mã trong `audio/` được công bố theo CC0 (audio/LICENSE).

## Tác giả

An Sangsun · Giám đốc M-Robo · [Giới thiệu tác giả](https://adminmrobo.github.io/who_am_i/who_am_i.html)


Từ điển phát âm tiếng Anh `assets/data/cmudict.txt` là CMU Pronouncing Dictionary (Đại học Carnegie Mellon) và tuân theo giấy phép của nó (`assets/data/CMUDICT_LICENSE.txt`). Ngoài từ điển này không dùng dữ liệu bên ngoài nào.
