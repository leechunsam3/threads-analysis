# Threads 분석

Threads에서 내 글이 어떤 인상을 남기는지 살펴봐요. 글 유형과 반응을 비교하고, 빌리쌤의 글쓰기 원칙으로 다음에 바꿀 점을 찾아요. 브라우저에서 리포트를 열 수 있어요.

## 브라우저에서 시작하기

[카카오톡 공유용 QR 이미지](site/threads-analysis-qr.png)

1. [시작 페이지](index.html)에서 **Muse로 시작하기**를 누르세요. Threads에 쓰는 Meta 계정으로 [Muse](https://muse.ai/chat)에 로그인하고 돌아오세요. 바로 시작하려면 **이미 연결했다면 요청문 복사**를 눌러 3단계로 넘어가세요.
2. [계정 센터](https://accountscenter.threads.com/)의 프로필과 Muse의 **설정 → 커넥터**에서 Threads 연결을 확인하세요. **분석 요청문 복사**를 누르면 연결된 내 계정을 분석하도록 요청해요. 아이디는 따로 입력하지 않아요. [Meta 연결 안내](https://www.meta.com/ko-kr/help/superintelligence/1687253048996149/)
3. **Muse 열기**로 채팅에 요청문을 붙여넣고 전송하세요. 연결된 프로필이 여러 개라면 Muse에서 분석할 계정을 선택하세요. 원글을 읽기 어려우면 링크와 날짜가 보이는 캡처를 보내요.
4. 일반 텍스트 답변의 **계정** 줄부터 **끝**까지 복사해 돌아온 뒤 **답변 붙여넣기**를 눌러요. 답변을 넣고 **내 리포트 보기**를 누르세요. 시작 화면의 **AI 답변 붙여넣기**에서도 답변을 입력하거나 파일을 열 수 있어요.

답변이 잘리면 **이어서 받을 요청 복사**를 눌러 같은 채팅에 보내세요. 새 답변의 **계속** 줄부터 기존 답변 아래에 붙여넣으면 마지막 줄을 교체하고 분석을 이어서 읽어요. 이전 JSON과 코드 블록도 열 수 있어요.

안내 도중 같은 탭을 새로고침하면 1시간 이내에 마지막 단계부터 이어갈 수 있어요. 탭의 세션 저장소에 선택한 AI와 단계를 보관해요. ChatGPT와 Claude에서만 아이디나 Threads 링크를 입력받아 함께 보관해요. 안내창을 닫으면 진행 정보는 지워요. 저장한 리포트는 같은 브라우저에서 **내 리포트 열기**로 다시 볼 수 있어요. 새 리포트를 만들면 이전 리포트를 대체해요.

기본 범위는 오늘을 포함한 최근 15일이에요. 확인한 원글이 30편보다 많으면 기간 전체에서 고르게 골라 최대 30편을 분석해요. 리포트의 집계 기준에서 실제 확인 범위를 볼 수 있어요. 웹 브라우저와 평소 쓰는 AI 채팅으로 시작할 수 있어요.

템플릿이나 프롬프트를 고친 뒤에는 `python3 -B site/build.py`로 `index.html`을 다시 만들어요. GitHub Pages의 게시 위치는 `main` 브랜치 루트예요.

시작 페이지의 **예시 보기**에서 실제 계정의 공개 글을 분석한 리포트를 볼 수 있어요. [가상 계정 데이터](examples/demo.html)는 별도 예시로 제공해요.

![가상 계정 리포트 미리보기](examples/preview.png)

## 리포트 살펴보기

- **브랜딩 분석**에서 독자가 떠올릴 인상과 대표 글을 확인하세요.
- **체크리스트**는 12개 원칙마다 해당하는 글만 평가해요. 항목을 펼치면 몇 편이 기준을 충족했는지, 독자가 어디서 막혔는지, 다음 글에서 바꿀 점을 볼 수 있어요. [도장 기준](docs/writing-principles.md#판정과-원글-근거)
- **글 유형 분포**의 조각을 고르면 유형별 성과, 두 글 비교, 반응 상위 글을 같은 유형으로 좁혀 볼 수 있어요.
- **운영 방향**과 **발행 계획**을 확인한 뒤 다음 실험의 조건과 판단 기준을 복사하세요.

## Codex·Claude에 바로 요청하기

아래 요청문에서 Threads 주소만 본인 계정으로 바꿔 붙여넣으세요.

```text
이 폴더의 skills/threads-analysis/SKILL.md에 따라 내 Threads 계정을 분석해 주세요.

계정: https://www.threads.com/@내계정
범위: 최근 15일. 확인한 원글을 최대 30편 분석해 주세요.

대표 글에서 독자가 어떤 인상을 받을지 설명해 주세요. 글 유형별 발행 비중과 편당 성과를 비교해 주세요. 반응이 가장 큰 한 편을 제외했을 때도 같은 양상이 반복되는지 확인해 주세요. 원글 사례를 들어 유지할 점과 보완할 점을 짚고, 다음 글에서 시험할 행동 하나를 제안해 주세요.

저장소의 렌더러로 HTML 리포트와 카카오톡 공유용 PNG를 만들어 주세요. 카드에는 계정 인상 한 줄과 공개 반응 사례를 넣어 주세요. 확인하지 못한 수치는 비워 두고, 비공개 수치는 제가 제공한 범위에서 사용해 주세요.
```

압축 파일을 풀고 README.md가 있는 폴더를 Codex 또는 Claude Code에서 여세요. 원하는 기간이나 글 수가 있으면 요청문의 범위를 바꾸세요. 계정 확인에는 에이전트가 사용할 수 있는 Threads 브라우저나 사용자가 제공한 원글 기록이 필요합니다.

[빌리쌤 공개 원글 가이드](skills/threads-analysis/references/billy-field-guide.md) · [계정 운영 판단과 실험 설계](skills/threads-analysis/references/growth-review.md)

## 이미 입력 JSON이 있다면

Python 3.9 이상에서 실행합니다. [글쓰기 원칙](docs/writing-principles.md)에서 체크리스트 항목과 판정 기준을 확인할 수 있어요. 리포트 생성에는 [입력 형식](skills/threads-analysis/references/dashboard.md), [공유 카드 입력](skills/threads-analysis/references/share-card.md), [제작 가이드](skills/threads-analysis/references/production-guide.md)를 참고하세요.

```sh
python3 skills/threads-analysis/scripts/render_dashboard.py data/dashboard.json output/analytics-dashboard.html
python3 skills/threads-analysis/scripts/render_share_card.py data/share.json output/threads-share-card.png
```

PNG 렌더링에는 Chrome, Chromium 또는 Edge가 필요합니다. [CC0 고양이](https://freesvg.org/kawaii-cat)가 기본으로 들어가며, 직접 만든 투명 PNG는 두 번째 명령의 끝에 `--character /path/to/character.png`를 붙여 사용할 수 있어요. 생성한 HTML에는 분석 자료가 함께 들어 있으니 비공개 수치가 포함됐으면 로컬에 보관하세요. 카톡 카드에는 `share`에 입력한 문구만 들어갑니다.

## 데모 재생성

```sh
python3 skills/threads-analysis/scripts/render_dashboard.py examples/demo.json examples/demo.html
```

`demo` 필드는 예시 전용입니다. 실제 계정을 분석할 때는 새 입력을 만드세요. HTML과 인쇄본에는 계정 자료가 담깁니다. 다른 사람에게 도구를 전달할 때는 예시와 스킬만 담은 원본 패키지를 사용하세요.

화면 구성은 [Linear Insights](https://linear.app/docs/insights)의 차트 탐색 방식과 [Buffer Insights](https://buffer.com/resources/meet-insights/)의 글별 비교를 참고했습니다. Threads 심볼은 벡터 선과 입체 곡선으로 그렸습니다. 이 도구는 독립적으로 만든 분석 템플릿입니다.
