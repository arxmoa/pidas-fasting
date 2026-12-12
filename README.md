# Fasting Log — P-IDAS Zero-Build Spoke

단식 타이머, 식단·수분·영양제 로그, 그리고 `<DataRoot>/Inbox/`로 환류할 순수 마크다운(`YYYY-MM-DD_fasting-log.md`)을 생성하는 Zero-Build 스포크 앱입니다.

## 계약 요약

- **저장소 키:** `pidas_micro_fasting-log_v1` (`localStorage` 네임스페이스 격리)
- **환류 형식:** YAML frontmatter 없는 순수 마크다운 (`DUPLICATE_ITEM_ID` 충돌 방지)
- **운영 경계:** P-IDAS 코어(`NEW_pidas`) 무수정, 종료 시 `<DataRoot>/Inbox/` 이동 후 스포크 정리
