# 카카오톡 공유 카드 입력

카드는 유형, 브랜드 한 줄, 오른쪽 캐릭터, 최대 두 개의 공개 반응 사례를 1080×1200 PNG로 보여준다. HTML 리포트의 요약을 출발점으로 삼고 공개 범위를 확인한 문구만 적는다.

`share` 객체만 담은 JSON을 권장한다. 대시보드 입력과 같은 파일을 사용하는 경우에도 렌더러는 `share`에서 지정된 필드만 읽고 계정 분석과 비공개 지표는 사용하지 않는다.

| 필드 | 용도 |
|---|---|
| `share.title` | 짧은 계정 유형명, 1~18자 |
| `share.tagline` | 가장 크게 보이는 브랜딩 한 줄, 1~42자 |
| `share.promise` | 선택, 독자가 얻는 구체적인 도움 한 문장, 1~68자 |
| `share.handle` | 선택, 공개해도 되는 사용자 이름. `@`를 붙인다. |
| `share.scope` | 선택, 공개 관찰 범위를 나타내는 짧은 문구, 1~38자 |
| `share.points` | 선택, 공개 반응 사례 0~2개. 각각 짧은 원글 제목 `label`(1~32자), 단위를 포함한 공개 수치 `value`(1~18자), 출처가 되는 공개 Threads 원글 `url`을 넣는다. URL은 입력에만 남긴다. |

확인할 수 있는 공개 반응이 없다면 사례를 생략한다. 계정 내부 인사이트, 개인 정보, 근거가 없는 수치는 공유 파일에 넣지 않는다.

## 공유 카드 고양이

기본 고양이는 amaziing.ai가 FreeSVG에 공개한 *kawaii cat*이다. 배포처에서 CC0로 제공하는 투명 PNG를 스킬에 포함했다. 오프라인에서 같은 그림으로 렌더링되며, 출처 표시 없이 수정·공유하거나 상업적으로 사용할 수 있다. [그림 원본](https://freesvg.org/kawaii-cat) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

다른 그림을 직접 지정할 때는 배포 권한이 있는 투명 PNG 경로를 넘긴다.

```sh
python3 scripts/render_share_card.py /path/to/share.json /path/to/threads-share-card.png --character /path/to/character.png
```

`--character`를 생략하면 스킬의 기본 캐릭터를 사용한다. Chrome이나 Chromium 계열의 실행 파일을 직접 지정하려면 `--browser /path/to/chrome`을 붙인다. 개인 맞춤 캐릭터와 결과 파일은 로컬에 저장한다.
