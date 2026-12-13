---
name: threads-analysis
description: Analyze a Threads profile or locally supplied post dataset and render an interactive offline HTML report and a character-led share card. Use for creator positioning, post-type mix and performance, writing principles, and a concrete writing experiment.
---

# Threads 계정 분석

Threads 계정 URL이나 기존 게시물 기록을 받아 브랜딩, 글 구성, 성과, 글쓰기 원칙을 분석한다. 스킬에 포함된 템플릿으로 로컬 HTML과 카톡 공유용 PNG를 생성한다.

1. 요청한 기간을 따르고, 기간 지정이 없으면 접근 가능한 전체 원글을 모으고 최근 10편은 변화 확인용으로 따로 본다. 요청자가 열 편을 지정하면 그 범위를 따른다. 사용자가 제공한 입력 JSON을 재현할 때는 기록된 범위와 관찰 시점을 따른다. 수집은 이미 연결된 브라우저나 사용자가 제공한 기록을 활용한다. 비공개 인사이트는 계정 소유자와 승인 범위가 확인된 경우에만 읽는다.
2. 프로필과 원글을 보고 예상 독자, 계정이 기억될 모습, 글 유형별 편성과 성과를 정리한다. 목차는 링크된 [제작 가이드](references/production-guide.md)의 질문을 따른다. 원글과 같은 계정의 URL을 확인하고, 이어쓰기나 답글을 별개의 원글로 세지 않는다.
3. 관찰로 확인된 숫자와 해석을 구분한다. 지표마다 관찰한 글 수를 기록한다. 각 원글에 주된 유형 하나를 붙인다. 유형별 발행 비중과 편당 성과가 엇갈리는 곳을 확인한다. 대표 글의 훅, 예상 독자, 관찰된 반응, 남는 인상 중 다음 발행에 참고할 해석을 적는다.
4. 독자가 기억할 인상을 한 줄로 적고, 그 가설을 보여주는 원글 한 편을 붙인다. 다음 발행 편성과 확인할 지표를 정리한다. 글쓰기 원칙은 독자, 메시지, 읽은 뒤 행동, 실제 반응, 다음 실험을 점검한다. 전체 요청 기간에서 서로 다른 사례를 골라 유지할 점과 보완할 점을 함께 기록한다. 원글 사례는 독자가 글을 처음 본다고 가정한다. 글의 주제와 독자가 당면한 상황을 먼저 적고, 정확히 확인한 인용과 평가를 이어 붙인다. 판정은 우수·보통·미흡으로 표시한다. 확인되지 않은 습관이나 발행 의도는 평가 보류로 둔다.
5. [입력 형식](references/dashboard.md)에 맞춰 JSON을 저장한다. 근거가 있는 범위에서 `account.perception`, `account.direction`, `account.principles`를 채운다. 스킬 폴더를 기준으로 아래 렌더러를 실행해 공통 템플릿과 스타일을 적용한다. 공개 원글과 개인 인사이트의 자료 범위를 섞지 않는다.

```sh
python3 scripts/render_dashboard.py /path/to/dashboard.json /path/to/analytics-dashboard.html
```

6. [공유 카드 입력](references/share-card.md)에 맞춰 공개 가능한 브랜드 한 줄과 검증한 반응 사례를 따로 적는다. 기본 그림은 내장 CC0 고양이 PNG를 쓴다. 이용자가 직접 지정한 그림이 있으면 공유 가능한 PNG를 사용한다. 렌더링이나 미리보기 단계에서는 데이터를 게시하거나 전송할 필요가 없다.

```sh
python3 scripts/render_share_card.py /path/to/share.json /path/to/threads-share-card.png
```

브라우저에서 브랜딩 사례 링크, 유형별 발행 비중과 성과, 지표 선택, 대표 글과 원칙의 펼침을 확인한다. PNG는 가로 360px로 줄여서 읽어보고, 최종 답변에 분석 범위와 두 로컬 결과 경로를 남긴다.


## 꾸준히 발행한 계정의 운영 진단

팔로워 1천 명 이상이거나 비교할 원글이 쌓인 계정은 [빌리쌤 공개 글에서 찾은 운영 원칙](references/billy-field-guide.md)과 [운영 판단 가이드](references/growth-review.md)를 사용한다. 질문에 맞는 원칙을 고르고, 본인의 원글과 반례를 연결해 `account.growthReview`를 채운다. 실제로 받은 반응, 운영자의 해석, 다음 실험을 구분한다. 본문을 읽은 글에는 소재 분류와 별도로 글의 주된 역할(post.role)을 붙여 정보·공감·참여·소개·재미 중 무엇을 자주 제공하는지도 점검한다. 팔로워 수를 알 수 없어도 확보한 글 범위에서 진행할 수 있다.

## 비교 화면 검증

공개 패키지의 가상 계정 데이터는 입력 구조를 확인할 때만 쓴다. 실계정 결과는 새 JSON에서 생성하고 `account.demo`를 넣지 않는다. 조회와 같은 반응 지표를 함께 확인한 글 두 편 이상이 있으면 ‘두 글 비교’가 표시된다. 지표 전환, 유형 선택 해제, 두 제목 변경, 근거와 원문 연결을 확인한다. 자동으로 고른 두 글에서 인과나 독자 의도를 단정하지 않는다. 실제로 확인한 기간과 공개 가능한 파일을 구분해서 전달한다.

## 체크리스트 보강

브랜딩 아래에 원칙 체크리스트와 글 유형 분포를 함께 배치한다. 기존 10개 항목에 **판단이 바뀐 과정**과 **근거와 적용 범위**를 더한다. 경험을 통해 판단이 달라진 글과 숫자·주장을 제시한 글에서 해당 기준을 살핀다. 자료가 부족하면 평가를 보류한다. 두 항목 모두 원글의 상황, 강점과 보완점, 다음 시도, 빌리쌤 원문을 연결한다. [원문 가이드](references/billy-field-guide.md)
