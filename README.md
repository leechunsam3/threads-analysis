# Threads 분석

팔로워 1천 명 이상인 Threads 운영자가 자신의 글을 빌리쌤의 공개 원칙으로 돌아보는 에이전트 스킬입니다. 어떤 글로 기억되는지, 가장 잘된 한 편을 빼도 강점이 남는지, 다음 글에서 무엇을 바꿀지 보여줍니다. 로컬에서 열 수 있는 Spotify 스타일 HTML 리포트와 캐릭터가 들어간 카카오톡 공유용 PNG를 생성합니다.

## Codex·Claude에 바로 요청하기

아래 요청문에서 Threads 주소만 본인 계정으로 바꿔 붙여넣으세요.

```text
https://github.com/leechunsam3/threads-analysis 를 작업 폴더에 받아서 skills/threads-analysis/SKILL.md에 따라 내 Threads 계정을 분석해줘.

계정: https://www.threads.com/@내계정
범위: 확인 가능한 전체 원글. 최근 10편은 변화 확인용으로 따로 봐줘.

어떤 사람으로 기억될지 대표 글로 설명해줘. 글 유형별 발행 비중과 편당 성과를 비교하고 가장 반응이 큰 한 편을 뺀 뒤에도 남는 강점을 찾아줘. 내 글과 빌리쌤 원글을 연결해 유지·보완·검증할 점을 짚어줘. 원글별 수치는 해석에 필요한 사례의 근거로 써줘. 글쓰기 원칙마다 유지할 점과 보완할 점을 실제 사례로 보여주고 다음 글 실험 하나를 제안해줘. 저장소의 렌더러로 로컬 HTML 리포트와 카카오톡 공유용 PNG를 만들어줘. 카드에는 브랜딩을 나타내는 캐릭터, 한 줄 소개와 공개 반응 사례를 넣어줘. 확인하지 못한 수치는 비워두고, 비공개 인사이트는 내가 열람을 승인한 범위에서만 사용해줘.
```

저장소가 이미 작업 폴더에 있으면 URL 대신 로컬의 `skills/threads-analysis/SKILL.md`를 지정해도 됩니다. 원하는 기간이나 글 수가 있으면 요청문의 범위를 바꾸세요. 계정 확인에는 에이전트가 사용할 수 있는 Threads 브라우저나 사용자가 제공한 원글 기록이 필요합니다.

[빌리쌤 공개 원글 가이드](skills/threads-analysis/references/billy-field-guide.md) · [계정 운영 판단과 실험 설계](skills/threads-analysis/references/growth-review.md)

## 이미 입력 JSON이 있다면

Python 3.9 이상에서 실행합니다. [글쓰기 원칙](docs/writing-principles.md)에서 체크리스트 10개와 판정 기준을 확인할 수 있어요. 리포트 생성에는 [입력 형식](skills/threads-analysis/references/dashboard.md), [공유 카드 입력](skills/threads-analysis/references/share-card.md), [제작 가이드](skills/threads-analysis/references/production-guide.md)를 참고하세요.

```sh
python3 skills/threads-analysis/scripts/render_dashboard.py data/dashboard.json output/analytics-dashboard.html
python3 skills/threads-analysis/scripts/render_share_card.py data/share.json output/threads-share-card.png
```

PNG 렌더링에는 Chrome, Chromium 또는 Edge가 필요합니다. [CC0 고양이](https://freesvg.org/kawaii-cat)가 기본으로 들어가며, 직접 만든 투명 PNG는 두 번째 명령의 끝에 `--character /path/to/character.png`를 붙여 사용할 수 있어요. 생성한 HTML에는 분석 자료가 함께 들어 있으니 비공개 수치가 포함됐으면 로컬에 보관하세요. 카톡 카드에는 `share`에 입력한 문구만 들어갑니다.

화면 스타일은 [Spotify 디자인 분석](https://getdesign.md/spotify/design-md)을 참고했습니다. Threads 아이콘은 Meta의 [브랜드 자료](https://www.meta.com/brand/resources/threads/)를 바탕으로 넣었습니다.
