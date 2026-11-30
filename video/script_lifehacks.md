# 쇼츠 대본: 몰랐던 생활 꿀팁 3가지

- 길이: 약 31초 / 세로 1080×1920 (9:16)
- 구성: 훅 → 꿀팁 3개 (질문 → 정답) → 저장·구독 유도
- 장면 데이터: `scenes.json` (이 문서와 내용이 같고, 영상 조립 도구가 이 파일을 읽어요)

## 1. 대본 · 장면 구성표

| # | 시간 | 화면 | 내레이션 (음성) | 자막 |
|---|---|---|---|---|
| 1 | 0:00–0:03 | 놀란 표정의 사람 | 이거 모르면 손해! 몰랐던 생활 꿀팁 세 가지. | 이거 모르면 손해! / 생활 꿀팁 3가지 |
| 2 | 0:03–0:06.5 | 주유구 방향을 헷갈려하는 운전자 | 첫 번째. 주유소에서 주유구가 어느 쪽인지 헷갈리셨죠? | 꿀팁 1 / 주유구, 어느 쪽이더라? |
| 3 | 0:06.5–0:11 | 계기판 주유 표시와 화살표 확대 | 계기판 주유 표시 옆 작은 화살표를 보세요. 그 방향에 주유구가 있어요. | 계기판 주유 표시 옆 / 작은 화살표 방향이 정답! |
| 4 | 0:11–0:14.5 | 가운데만 차가운 음식 | 두 번째. 전자레인지에 데웠는데 가운데만 차가웠던 적 있죠? | 꿀팁 2 / 데웠는데 가운데만 차갑다면? |
| 5 | 0:14.5–0:19 | 도넛 모양으로 펼친 음식 | 음식 가운데를 비우고 도넛 모양으로 펼쳐서 데우면, 훨씬 고르게 데워져요. | 가운데를 비우고 / 도넛 모양으로 펼치세요 |
| 6 | 0:19–0:22.5 | 계란을 들고 고민하는 사람 | 세 번째. 이 계란, 언제 산 건지 기억 안 나시죠? | 꿀팁 3 / 이 계란, 언제 샀더라? |
| 7 | 0:22.5–0:27.5 | 물컵 속 가라앉은 계란과 뜬 계란 | 물에 넣어 보세요. 바닥에 가라앉으면 신선하고, 둥둥 뜨면 오래된 계란이에요. | 물에 넣어서 가라앉으면 신선 / 둥둥 뜨면 오래된 계란 |
| 8 | 0:27.5–0:31 | 밝은 엔딩 배경 | 도움 됐다면 저장하고, 다음 꿀팁도 기대해 주세요! | 도움 됐다면 저장! / 다음 꿀팁도 기대하세요 + [구독하기] |

**사실 확인 메모**
- 주유구 화살표: 대부분의 최신 차량에 있는 표시예요. 오래된 차에는 없을 수 있어요.
- 도넛 모양: 전자레인지는 가장자리가 먼저 데워지고 가운데는 늦게 데워지기 때문에 효과가 있어요.
- 계란 물 테스트: 오래될수록 계란 속 공기주머니가 커져서 떠요. 뜬다고 무조건 상한 건 아니니 "오래된 계란"이라고만 표현했어요.

## 2. AI 프롬프트 (장면별)

이미지 도구(Midjourney, ChatGPT 이미지 등)에는 **이미지 프롬프트**를, 영상 도구(Veo, Kling, Runway 등)에는 **영상 프롬프트**를 넣으세요. 대부분 영어 프롬프트가 더 정확하게 나와요.
모든 프롬프트에 "no text"를 넣었어요. AI가 그린 글자는 깨지기 쉬워서, 자막은 조립 도구가 따로 넣어요.

### scene1 · 훅
- 이미지: `Vertical 9:16 photo, a young Korean person with a surprised, excited expression looking at the camera, bright clean pastel yellow background, soft studio lighting, lots of empty space at the bottom for captions, high detail, no text`
- 영상: `Vertical 9:16, a young Korean person turns to the camera with a surprised expression and points forward, bright pastel yellow studio background, quick energetic camera push-in, 3 seconds`

### scene2 · 꿀팁 1 질문
- 이미지: `Vertical 9:16 photo, a confused driver leaning out of a car window at a modern gas station, looking back at the side of the car, daytime, cinematic natural light, empty space at the bottom, no text, no logos`
- 영상: `Vertical 9:16, a driver pulls into a gas station and leans out the window looking back with a puzzled face, handheld camera, natural daylight, 3 seconds`

### scene3 · 꿀팁 1 정답
- 이미지: `Vertical 9:16 extreme close-up macro photo of a modern car dashboard fuel gauge, glowing fuel pump icon with a small triangle arrow next to it, shallow depth of field, dark interior with soft blue glow, no brand logos, no text`
- 영상: `Vertical 9:16, slow macro camera push-in on a car dashboard fuel gauge until the fuel pump icon and the small arrow beside it fill the frame, soft blue dashboard glow, 4 seconds`
- 팁: AI가 화살표를 엉뚱하게 그릴 수 있어요. 이 장면만큼은 **본인 차 계기판을 휴대폰으로 직접 찍는 것**이 가장 정확해요.

### scene4 · 꿀팁 2 질문
- 이미지: `Vertical 9:16 photo, a person in a cozy kitchen taking a plate of rice out of a microwave and touching the cold center with a disappointed face, warm home lighting, empty space at the bottom, no text, no logos`
- 영상: `Vertical 9:16, a person opens a microwave, takes out a plate of food, pokes the center with a fork and frowns, warm cozy kitchen lighting, 3 seconds`

### scene5 · 꿀팁 2 정답
- 이미지: `Vertical 9:16 top-down photo of a white plate with rice and side dishes spread into a ring (donut) shape with an empty center, placed on a microwave turntable, clean bright lighting, minimal, no text`
- 영상: `Vertical 9:16 top-down shot, hands use a spoon to push food on a plate outward into a ring shape leaving the center empty, then the plate starts rotating on a microwave turntable, 4 seconds`

### scene6 · 꿀팁 3 질문
- 이미지: `Vertical 9:16 photo, a person holding a single egg in front of an open refrigerator with a puzzled thinking face, soft cool fridge light, empty space at the bottom, no text, no logos`
- 영상: `Vertical 9:16, a person takes an egg out of the refrigerator, holds it up to eye level and tilts their head in confusion, soft fridge light, 3 seconds`

### scene7 · 꿀팁 3 정답
- 이미지: `Vertical 9:16 photo, two clear glasses of water side by side on a white kitchen counter, left glass: an egg resting flat at the bottom, right glass: an egg floating near the surface, bright clean lighting, minimal, no text`
- 영상: `Vertical 9:16, a hand gently drops an egg into a clear glass of water and it sinks to the bottom, then cut to a second glass where an egg floats up to the surface, bright clean kitchen, 5 seconds`
- 팁: 이것도 직접 찍기 쉬운 장면이에요. 실제로 찍으면 신뢰도가 올라가요.

### scene8 · 엔딩
- 이미지: `Vertical 9:16 abstract background, soft pastel gradient from yellow to mint with gentle bokeh light circles, lots of empty space, clean and cheerful, no text`
- 영상: `Vertical 9:16, soft pastel yellow-to-mint gradient background with slowly drifting bokeh light circles, calm and cheerful, 3 seconds`

## 3. 내레이션(음성) 만들기

1. 타입캐스트, 클로바더빙, ElevenLabs 중 하나에 위 표의 **내레이션** 문장을 장면별로 넣어요.
2. 밝고 빠른 톤의 목소리를 고르고, 속도는 1.1배 정도로 맞춰요.
3. 장면별로 따로 저장해요: `scene1.mp3`, `scene2.mp3` … `scene8.mp3`
4. 음성이 장면 길이보다 길면, 조립 도구가 그 장면을 자동으로 늘려 줘요.

## 4. 영상 조립 (make_video.py)

```
video/assets/
  scene1.png  (또는 scene1.mp4)   ← AI 이미지/영상, 직접 찍은 사진·영상
  scene1.mp3                      ← 장면별 내레이션
  ...
  bgm.mp3                         ← 배경음악 (없으면 잔잔한 음을 자동 생성)
```

```
python3 video/make_video.py
```

- 결과: `video/output/lifehacks_shorts.mp4` (영상), `lifehacks_shorts.srt` (자막 파일)
- 이미지는 천천히 확대·축소되는 효과가 자동으로 들어가요.
- 음량은 유튜브 기준(-14 LUFS)에 맞춰져요.
- 필요한 것: ffmpeg, Python 3, Pillow(`pip install pillow`)

## 5. 유튜브 업로드 정보

- **제목**: 이거 모르면 손해! 몰랐던 생활 꿀팁 3가지 #shorts
- **설명**:
  ```
  알아두면 바로 써먹는 생활 꿀팁 3가지!
  1. 주유구 방향은 계기판 화살표로 확인
  2. 전자레인지는 도넛 모양으로 펼쳐서 데우기
  3. 계란 신선도는 물에 넣어서 확인

  도움이 됐다면 저장하고 구독해 주세요 🙌
  #생활꿀팁 #꿀팁 #살림꿀팁 #자동차꿀팁 #shorts
  ```
- **태그**: 생활꿀팁, 꿀팁, 살림꿀팁, 자동차 꿀팁, 주유구 위치, 전자레인지 꿀팁, 계란 신선도, 쇼츠
- **자막**: `lifehacks_shorts.srt`를 업로드하면 한국어 자막으로 등록돼요. 화면에 이미 자막이 있으니 선택 사항이에요.
- **AI 콘텐츠 표시**: AI로 만든 사실적인 사람 장면(scene1, 2, 4, 6)을 쓰면, 업로드할 때 "변경되거나 합성된 콘텐츠" 항목에 **예**를 체크하세요.
- **썸네일**: 쇼츠는 영상 안의 한 장면을 고르면 돼요. scene1(훅 문구 화면)을 추천해요.
