# Threads 분석

팔로워 1천 명 이상인 Threads 운영자가 자신의 글을 빌리쌤의 공개 원칙으로 돌아보는 에이전트 스킬입니다. 어떤 글로 기억되는지, 가장 잘된 한 편을 빼도 강점이 남는지, 다음 글에서 무엇을 바꿀지 보여줍니다. 로컬에서 열 수 있는 인터랙티브 HTML 리포트와 캐릭터가 들어간 카카오톡 공유용 PNG를 생성합니다.

[가상 계정 데모](examples/demo.html) 파일을 내려받아 브라우저에서 열어보세요. 퇴근 후 요리를 주제로 쓴 원글 120편과 수치는 모두 예시입니다. 빌리쌤의 글쓰기 원칙에는 실제 공개 원문을 연결했습니다.

![가상 계정 리포트 미리보기](examples/preview.png)

## 리포트 살펴보기

- **브랜딩 분석**에서 독자가 떠올릴 인상과 대표 글을 확인하세요.
- **체크리스트**에서 우수·보통·미흡·보류를 선택하면 해당 사례와 다음 글 제안이 나옵니다. ‘판단이 바뀐 과정’과 ‘근거와 적용 범위’를 포함해 12개 기준을 살펴봅니다.
- **글 유형 분포**의 조각을 고르면 유형별 성과, 두 글 비교, 반응 상위 글을 같은 유형으로 좁혀 볼 수 있어요.
- **운영 방향**과 **발행 계획**을 확인한 뒤 다음 실험의 조건과 판단 기준을 복사하세요.

## Codex·Claude에 바로 요청하기

아래 요청문에서 Threads 주소만 본인 계정으로 바꿔 붙여넣으세요.

```text
이 폴더의 skills/threads-analysis/SKILL.md에 따라 내 Threads 계정을 분석해줘.

계정: https://www.threads.com/@내계정
범위: 확인 가능한 전체 원글. 최근 10편은 변화 확인용으로 따로 봐줘.

어떤 사람으로 기억될지 대표 글로 설명해줘. 글 유형별 발행 비중과 편당 성과를 비교하고 가장 반응이 큰 한 편을 뺀 뒤에도 남는 강점을 찾아줘. 내 글과 빌리쌤 원글을 연결해 유지·보완·검증할 점을 짚어줘. 원글별 수치는 해석에 필요한 사례의 근거로 써줘. 글쓰기 원칙마다 유지할 점과 보완할 점을 실제 사례로 보여주고 다음 글 실험 하나를 제안해줘. 저장소의 렌더러로 로컬 HTML 리포트와 카카오톡 공유용 PNG를 만들어줘. 카드에는 브랜딩을 나타내는 캐릭터, 한 줄 소개와 공개 반응 사례를 넣어줘. 확인하지 못한 수치는 비워두고, 비공개 인사이트는 내가 열람을 승인한 범위에서만 사용해줘.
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
