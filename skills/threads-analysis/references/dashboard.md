# 대시보드 입력 형식

입력은 UTF-8 JSON이다. URL은 같은 계정의 Threads 프로필·원글 HTTPS 주소를 사용한다.

| 필드 | 내용 |
|---|---|
| account | handle, profile, period 게시 범위, observed 관찰 날짜 표기, headline 계정 유형, branding, method 집계 기준 문자열 배열 |
| account.privateReport | 비공개 인사이트를 포함하면 true. 내부용 표시가 붙고 프로필 방문 및 직접 팔로우 지표를 사용할 수 있다. 기본값은 false. |
| account.branding | 분석 항목 1~3개. 각 항목에 label, insight, 선택인 examples 배열. 사례마다 label과 원글 url을 넣는다. |
| account.perception | 선택. headline에 예상되는 독자 인식 한 줄, insight에 본문·반응에 근거한 해석, feedback에 반복해서 보여줄 소재나 글의 형식을 적는다. 선택 필드 example에는 독자 인식을 뒷받침하는 대표 원글의 label과 url을 적는다. |
| account.direction | 선택. verdict, assessment, measure를 적고 plan에는 유형별 label과 다음 실험의 양의 정수 count를 1~4개 넣는다. 현재 발행 분포, 확인된 반응, 목표 독자에 맞춰 의견을 적는다. |
| account.principles | 선택. scope에 전체 원글 범위를, note에 원칙 출처와 상세 근거 범위를 적는다. items는 1~12개이며, 각 항목에 명사형 rule, status, advice와 keep·gap을 넣는다. 각 keep·gap에는 evidence와 선택인 example(label, url, context, quote)을 적는다. context는 처음 보는 독자에게 필요한 원글 맥락 한 문장이다. quote는 원문을 정확히 확인했을 때만 넣는다. 기존 입력에서 context와 quote는 생략할 수 있다. status는 excellent(우수), fair(보통), weak(미흡), unverified(평가 보류) 중 하나다. 자료가 부족하면 평가를 보류한다. 기존 met과 improve는 우수와 보통으로 표시하며, 기존 evidence와 example 형식도 지원한다. |
| account.recent | 선택. observed 관찰 시점과 최신 원글 posts 배열(1~10편). 글마다 title, date (YYYY-MM-DD), category, url을 넣는다. excerpt, observation, observedMetrics는 선택이다. observedMetrics는 화면 표시 문자열이다. 기존 데이터 호환용으로 읽으며 기간 집계와 HTML 화면에서 생략한다. |
| account.typeMap | 선택. post.category별 계정 유형을 연결한 객체. 값은 guide(정보형), field(현장형), story(경험형), conversation(대화형). 기존 데이터에 사용할 수 있다. |
| account.references | 선택. 집계 기준에 보여줄 참고 자료. 각 항목의 label과 HTTPS url을 적는다. |
| posts | 날짜 내림차순으로 정리한 원글 배열. 필수는 title, date (YYYY-MM-DD), category, url. 선택은 excerpt, metrics, publicMetrics, analysis. |
| post.metrics | 유형별 비교에 사용할 동일 관찰 범위의 수치. 지원 키는 views, visits, follows, likes, replies, shares, reposts, quotes. |
| post.publicMetrics | 공개 화면에서 직접 확인한 수치. visits, follows를 제외한 같은 키를 사용한다. 공개 분석에서 metrics가 빠지면 이 값으로 비교한다. |
| post.analysis | 확인된 내용에 맞춰 hook, reader, observation, brand 중 쓸 수 있는 항목을 적는다. 대표 사례에 독자가 받아갈 내용, 반응, 다시 써볼 만한 구성을 설명한다. 실제 팔로우 동기는 독자가 밝힌 경우에 한해 확인된 사실로 적는다. |

표시된 정수만 차트에 입력한다. 비공개 화면에서만 확인한 값은 publicMetrics에 복사하지 않는다. 빈 항목이나 ‘1.2천’처럼 정확한 값이 없는 표시는 문구로 남기되, 차트 수치에서 생략한다. 유형별 발행 비중은 해당 유형의 편수를 분석 대상 원글 수로 나눈다. 지표는 확인한 글만 집계하고 표에 확인 편수를 표시한다. 조회수는 중앙값, 다른 횟수 지표는 편당 평균을 쓴다. 조회 1천회당 팔로우는 조회가 1 이상이고 팔로우를 확인한 글의 팔로우 합계를 조회 합계로 나눈 뒤 1,000을 곱한다.


유형은 분석 범위의 원글에 붙인 편집 분류다. 확인 편수가 적은 지표는 다음에 확인할 가설을 세우는 데 활용한다.
