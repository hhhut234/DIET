@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [1/2] 쇼핑몰 가격 받는 중... (2~4분 걸립니다)
node tools\collect-prices.js
echo.
echo [2/2] 다이어트 메뉴판을 엽니다. 이 창을 닫으면 종료됩니다.
start "" http://localhost:8791/
python -m http.server 8791 --bind 127.0.0.1
