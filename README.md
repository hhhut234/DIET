# 다이어트 메뉴판

내 몸에 맞춘 하루 열량과 단백질을 계산하고, 그에 맞는 식단·조리법·장보기 목록을 보여주는 개인용 웹앱입니다.

- `index.html` 앱 본체 (계산 로직 포함)
- `prices.json` 품목별 가격. GitHub Actions가 매일 06시·18시에 `tools/collect-prices.js`로 갱신합니다.
- `tests/check.js` 계산 검증 (`node tests/check.js`)
