# 13. preview 배포: 데모, 구성도 애니메이션, 배포 경로 변경

- 일시: 2026-12-20
- 계정과 리전: `aart` 프로필, `ap-northeast-1`
- 명령: `aws amplifygen3 deploy -e preview --profile aart --region ap-northeast-1` (`portal/`에서, Node 22.22.0)
- 배포 ID: `2s71in6izw` (성공, 1분 1초, 새 마이그레이션 없음)
- 기준 커밋: 로컬 `main` `6cacd42`
- 주소: https://preview-mpjz--vibe-gate.amplify.app

## 담긴 변경

- 로그인 없이 보는 급여 앱 심사 데모 (`/demo`)
- 구성도: 단계마다 선이 순서대로 그려지고 진행 방향으로 점이 흐름
- 좁은 화면에서 단계 패널 내용이 테두리 밖으로 넘치던 문제 수정
- 배포 경로 코드 변경 (`lib/deploy`, `infra`). preview는 여전히 모의 배포.

## 확인한 것

- `/`, `/demo`, `/login` 200. `/apps`, `/audit`은 로그인으로 이동(307).
- 719px 폭에서 단계 패널 내용이 테두리 안에 들어옴. 구성도 애니메이션 동작.
- 배포 후 10분 서버 로그에 error, fatal 없음.
- 로컬 테스트 144개 통과.

## 확인하지 않은 것

- 로그인 후 흐름(제출, 심사, 승인, 모의 배포)은 이번 배포에서 다시 해 보지 않음.

## GitHub

- 공개 저장소 `main`: `af3ad31` (기존 `c9fae55` 위에 한 커밋 추가). `portal/`, `README.md`, `LICENSE`, `.gitignore`만 올림.
- 로컬 `main`은 전체 기록(문서 포함)이고 올리지 않음. 공개용은 로컬 `public` 브랜치.
