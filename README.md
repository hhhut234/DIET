# 다이어트 메뉴판

내 몸에 맞춘 하루 열량과 단백질을 계산하고, 그에 맞는 식단·조리법·장보기 목록을 보여주는 개인용 웹앱입니다.

- 사이트: https://hhhut234.github.io/DIET/ (브라우저 메뉴의 "앱 설치" 또는 "홈 화면에 추가"로 설치)
- PC에서 바로 쓰기: `실행.bat` 더블클릭 (가격을 새로 받고 브라우저로 엽니다. Node와 Python 필요)

## 파일
- `index.html` 앱 본체 (계산 로직, 메뉴 137가지, 운동 루틴 포함)
- `prices.json` 품목별 가격. GitHub Actions가 매일 06시·18시에 갱신합니다.
- `tools/collect-prices.js` 가격 수집기 (다나와 가격비교, 마켓컬리, 롯데온)
- `tests/check.js` 계산 검증 (`node tests/check.js`)
- `manifest.json`, `sw.js`, `icon.svg` 설치형 앱(PWA) 파일
