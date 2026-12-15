# Dessert Run

현재 배포 주소는 https://dessert-run.pages.dev/ 입니다.

Cloudflare Pages의 `dessert-run` 프로젝트에서 **Settings → Bindings**로 이동해 운영 환경에 D1 데이터베이스를 변수 이름 `DB`로 연결한 뒤 다시 배포합니다. 기존 랭킹 데이터베이스가 있으면 해당 데이터베이스를 선택합니다. 랭킹 함수가 기존 테이블을 유지하고 닉네임 테이블을 추가합니다.

배포 후 `GET /api/ranking`이 HTTP 200과 `ranking` 배열을 반환하면 운영 연결을 확인할 수 있습니다. 데이터베이스를 연결하기 전에는 게임과 기기 기록은 사용할 수 있으며, 공유 랭킹은 기기 기록으로 표시됩니다.
