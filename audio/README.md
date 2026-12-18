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

라이선스: 이 폴더의 코드 생성음은 CC0 1.0으로 공개합니다(LICENSE). 외부 음성을 더할 때는 그 파일의 원 라이선스를 따릅니다.
