# notebooks — 실습

| 노트북 | 회차 | 내용 |
|---|---|---|
| 00_math_stats.ipynb | 0 | 사인파·데시벨·FFT·거리·베이즈·Box-Muller·자기상관·마르코프·경사하강법을 NumPy로 |
| 01_sound_is_numbers.ipynb | 1 | 전처리 사다리: 리샘플링·정리·프리엠퍼시스·STFT·멜·MFCC·증강을 NumPy로 |
| 02_rule_based_listening.ipynb | 2 | DTW 이름 인식기, HMM Forward·Viterbi·Baum-Welch, 잡음 시험, F0 상자그림을 NumPy로 |
| 03_learning_to_listen.ipynb | 3 | 시그모이드·소프트맥스, CTC 길 세기·Forward·학습, 약한 이름표 소리 분류(평균 대 최댓값)를 NumPy로 |
| 04_whisper.ipynb | 4 | 손계산 확인(곱셈 정리·어텐션·바이트 BPE·빔 탐색·WER/CER·압축률), 실제 Whisper로 받아 적기(선택) |
| 05_noise.ipynb | 5 | LCG·Box-Muller·Ziggurat 표, Kasdin 기울기, HNR, Q, DiffWave 일정 검산과 v3 목소리 |
| 06_rule_based_speech.ipynb | 6 | 한글 쪼개기·발음 규칙, VOT·운율 손계산, NumPy Griffin-Lim, 정렬 검사, 자기소개 합성 |
| 07_neural_speech.ipynb | 7 | μ-law, LPC 예측 이득, 수용 영역, 작은 자기회귀 신경망 학습·생성, GAN 손실, MPD 접기, 목소리 공간 거리, 화자 유사도 |
| 08_diffusion_voices.ipynb | 8 | 확산 일정, 잡음 맞히기 학습, 역과정, 조건부 생성, 걸음 건너뛰기, 외움 점검, 최종 목소리 v5 검사(높이·DTW 낱말·화자 유사도) |

GPU 없이 돌아가는 범위를 기본으로 합니다. `pip install -r ../requirements.txt`
