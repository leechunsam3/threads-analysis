# 대시보드 입력 형식

입력은 UTF-8 JSON 객체 하나다. [사이트 요청문](../../../site/prompt.txt)의 예시대로 account와 posts를 구성한다. URL은 같은 계정의 Threads 프로필·원글 HTTPS 주소를 사용한다. 원글 주소가 확인되지 않으면 해당 글과 사례에서 url 키를 생략한다.

새 분석의 기본값은 오늘을 포함한 한국 시간 최근 15일, 최대 30편이다. 기존 리포트를 열 때는 원래 분석 범위를 따른다. method와 branding은 각 1~3개를 권장한다. 이전 응답을 불러올 때 method, branding, principles.items를 각 1~100개까지 읽는다.

새 분석은 각 원칙에 `"tally": {"clear": 8, "partial": 1, "blocked": 1}` 형태로 충족·일부 충족·전달 어려움 편수를 기록한다. 해당 원칙을 판단할 수 있는 글만 한 번씩 센다. 세 값은 0 이상의 정수이며 합계가 posts 길이를 넘지 않아야 한다. 대시보드는 대상이 없으면 보류하고 1~2편이면 참고로 표시한다. 충족 1점, 일부 충족 0.5점, 전달 어려움 0점으로 계산해 가능 점수의 60% 이상이면서 전달 어려움 25% 이하면 우수, 전달 어려움 40% 이상이면 미흡, 그 외에는 보통으로 status를 다시 계산한다. 잘못된 집계는 해당 원칙만 보류한다.

같은 원칙의 강점과 보완점은 한 항목에 함께 쓴다. 기존 응답에서 같은 rule의 kind가 keep과 gap으로 한 번씩 따로 왔다면 두 근거, 조언과 평가를 보존한다. 편수 없이 두 사례 평가만 있으면 보통과 우수는 우수, 보통과 미흡은 미흡, 우수와 미흡은 보통으로 표시한다. 두 평가가 같으면 유지하고 한쪽만 보류면 확인한 쪽을 사용한다. 편수나 사례별 판정이 없는 이전 응답은 종합 status를 유지한다.

| 필드 | 내용 |
|---|---|
| account | handle, profile, period 게시 범위, observed 관찰 날짜 표기, headline 계정 유형, branding, method 집계 기준 문자열 배열 |
| account.privateReport | 비공개 인사이트를 포함하면 true. 내부용 표시가 붙고 프로필 방문 및 직접 팔로우 지표를 사용할 수 있다. 기본값은 false. |
| account.branding | 권장 항목 1~3개. 각 항목에 label, insight, 선택인 examples 배열. 사례마다 label과 원글 url을 넣는다. |
| account.perception | 선택. headline에 예상되는 독자 인식 한 줄, insight에 본문·반응에 근거한 해석, feedback에 반복해서 보여줄 소재나 글의 형식을 적는다. 선택 필드 example에는 독자 인식을 뒷받침하는 대표 원글의 label과 url을 적는다. |
| account.direction | 선택. verdict, assessment, measure를 적고 plan에는 유형별 label과 다음 실험의 양의 정수 count를 1~4개 넣는다. 현재 발행 분포, 확인된 반응, 목표 독자에 맞춰 의견을 적는다. |
| account.principles | 선택. scope에 전체 원글 범위를, note에 원칙 출처와 상세 근거 범위를 적는다. items는 원칙별로 한 개씩 최대 12개를 권장하며, 각 항목에 명사형 rule, status, advice와 keep·gap을 넣는다. 각 keep·gap에는 evidence와 선택인 example(label, url, context, quote)을 적는다. context는 처음 보는 독자에게 필요한 원글 맥락 한 문장이다. quote는 원문을 정확히 확인했을 때만 넣는다. 기존 입력에서 context와 quote는 생략할 수 있다. status는 excellent(우수), fair(보통), weak(미흡), unverified(평가 보류) 중 하나다. 자료가 부족하면 평가를 보류한다. 기존 met과 improve는 우수와 보통으로 표시하며, 기존 evidence와 example 형식도 지원한다. |
| account.recent | 선택. observed 관찰 시점과 최신 원글 posts 배열(1~10편). 글마다 title, date (YYYY-MM-DD), category, url을 넣는다. excerpt, observation, observedMetrics는 선택이다. observedMetrics는 화면 표시 문자열이다. 기존 데이터 호환용으로 읽으며 기간 집계와 HTML 화면에서 생략한다. |
| account.typeMap | 선택. post.category별 계정 유형을 연결한 객체. 값은 guide(정보형), field(현장형), story(경험형), conversation(대화형). 기존 데이터에 사용할 수 있다. |
| account.references | 선택. 집계 기준에 보여줄 참고 자료. 각 항목의 label과 HTTPS url을 적는다. |
| posts | 날짜 내림차순으로 정리한 원글 배열. 필수는 title, date (YYYY-MM-DD), category. 선택은 url, excerpt, metrics, publicMetrics, analysis. |
| post.metrics | 유형별 비교에 사용할 동일 관찰 범위의 수치. 지원 키는 views, visits, follows, likes, replies, shares, reposts, quotes. |
| post.publicMetrics | 공개 화면에서 직접 확인한 수치. visits, follows를 제외한 같은 키를 사용한다. 공개 분석에서 metrics가 빠지면 이 값으로 비교한다. |
| post.analysis | 확인된 내용에 맞춰 hook, reader, observation, brand 중 쓸 수 있는 항목을 적는다. 대표 사례에 독자가 받아갈 내용, 반응, 다시 써볼 만한 구성을 설명한다. 실제 팔로우 동기는 독자가 밝힌 경우에 한해 확인된 사실로 적는다. |

표시된 정수만 차트에 입력한다. 비공개 화면에서만 확인한 값은 publicMetrics에 복사하지 않는다. 빈 항목이나 ‘1.2천’처럼 정확한 값이 없는 표시는 문구로 남기되, 차트 수치에서 생략한다. 유형별 발행 비중은 해당 유형의 편수를 분석 대상 원글 수로 나눈다. 지표는 확인한 글만 집계하고 표에 확인 편수를 표시한다. 조회수는 중앙값, 다른 횟수 지표는 편당 평균을 쓴다. 조회 1천회당 팔로우는 조회가 1 이상이고 팔로우를 확인한 글의 팔로우 합계를 조회 합계로 나눈 뒤 1,000을 곱한다.


유형은 분석 범위의 원글에 붙인 편집 분류다. 확인 편수가 적은 지표는 다음에 확인할 가설을 세우는 데 활용한다.

## 운영 방향과 실험

`account.growthReview`는 선택 객체다. 기존 입력은 이 필드 없이 렌더링할 수 있다. 각 부분은 근거가 있을 때만 넣는다.

| 필드 | 내용 |
|---|---|
| decisions | 판단 배열. 각 항목은 kind(keep 유지 / change 보완 / test 검증), 제목 title, 근거가 된 관찰 observation, 다음 글에서 할 일 action, 확인할 지표와 시점 metric, evidence 배열. evidence의 각 {title, url}은 이 리포트의 posts에 포함된 본인 계정 원글이다. |
| experiment | question(가설을 질문으로), hold(같게 둘 조건), change(한 가지 바꿀 요소), measure(측정 시점·분모), decision(어떤 결과면 유지·재실험·보류할지). 각 값은 한두 문장이다. |
| sources | 이 계정에 적용한 빌리쌤 공개 원글. 각 {title, url, principle}에 원문을 설명하는 짧은 제목, @billy___ssam 원글 주소, 본문에 근거한 요지를 적는다. |
| sourceUrls | 체크리스트 개별 항목 및 decisions 개별 항목에 선택으로 넣는 배열. sources에 등록한 주소를 그대로 사용한다. 한 항목에 직접 맞는 원문만 연결한다. |

성과 표의 **상위 한 편을 빼면**은 렌더러가 수치가 확인된 글로 계산한다. 유형과 지표를 바꾸면 함께 갱신된다. 조회는 중앙값, 횟수는 편당 평균, 조회 1천 회당 팔로우는 합계 비율을 다시 계산한다. 비율에서는 직접 팔로우 기여 건수가 가장 큰 한 편을 제외한다. 공동 1위는 입력 순서상 첫 편을 제외하고 동률임을 표시한다. 한 편뿐이거나 지표가 없는 경우 추정하지 않는다.

‘빌리쌤 원문과 글쓰기 고민’은 스킬의 [고민별 예시](field-guide.json)를 HTML에 내장한다. 계정 진단으로 채점하지 않으며 개인 입력 JSON에서 반복 작성할 필요가 없다.

`post.role`은 본문을 읽은 글의 주된 역할을 표시하는 선택값이다. info(정보), empathy(공감), invite(참여), identity(소개·관점), humor(재미) 중 하나를 고른다. category에는 소재·형식을, role에는 독자가 얻게 될 경험을 적는다. 판단하기 어려운 글은 role을 생략한다. 화면에 분류한 글 수와 전체 글 수가 함께 나온다. [빌리쌤의 콘텐츠 믹스 원문](https://www.threads.com/@billy___ssam/post/DSv0qjCk4dy)

## 두 글 비교와 배포

- 가로축은 조회수의 로그 눈금, 세로축은 선택한 반응 지표의 선형 눈금이다. 조회 0이 있으면 가로축은 1을 더한 뒤 변환한다. 두 값이 모두 있는 글만 표시한다. 1천 조회당 팔로우는 조회 0을 제외한다.
- 조회수의 큰 값이 작은 양수의 1.25배 이하인 조합을 우선한다. 지표 차이가 있고 같은 유형이거나 분석 메모가 있는 두 글을 우선 추천한다. 노출 기간, 독자 구성, 소재가 통제된 실험으로 해석하지 않는다. 비교한 글을 바꾸려면 점 또는 제목 목록을 사용한다.
- 테마 전환과 필터는 열린 문서에만 적용된다. 인쇄 시 열어 놓은 근거와 필터 상태가 반영된다.
- 그래픽, 스타일, 분석 자료는 결과 HTML에 포함한다. HTML을 공유하면 화면에 접혀 있는 글과 지표도 전부 공유된다. 가상 계정 예시는 `account.demo=true`를 쓰고 프로필·게시물 경로로 example.com을 사용한다. 실사용 리포트에는 가상 데이터를 섞지 않는다.
