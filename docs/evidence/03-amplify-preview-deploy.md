# Amplify 배포 기록 · 포털 preview

- 날짜: 2026-12-17 (10:30~10:37 WIT)
- 앱: `vibe-gate`, 도쿄 리전(`ap-northeast-1`), preview 환경
- 배포 ID: `5216yikvo0`
- 주소: https://preview-mpjz--vibe-gate.amplify.app
- 사용한 skill: `aws-core:aws-amplify`의 `backend-deploy.md`, `deployment-deploy.md`, `integration-custom.md`, `backend-auth-users.md`

## 실행한 순서

1. 최소 권한 IAM 역할 생성 ([정책 템플릿](../../portal/infra/)): 로그 기록, 캐시 갱신, 이 앱의 백엔드 접속만 허용
2. `aws amplifygen3 create --name vibe-gate`
3. `aws amplifygen3 env edit --env preview --role-arn ...` (CLI가 만든 `PowerUserAccess` 역할 대신 사용)
4. `aws amplifygen3 deploy`
5. `portal/scripts/seed-demo-preview.sh`로 데모 계정 2개 생성

```text
✓ Migrations applied in 24s (1 applied)
✓ Built in 22s
✓ Deployed in 12s
✓ Deployment succeeded! (1m 02s)
✓ Backend READY on branch source-upload: 1 migration applied
```

## 확인 결과 (로그아웃 상태)

| 확인 | 결과 |
|---|---|
| 로그인 화면 | 200 |
| 카탈로그, 등록, 승인, 감사 로그 주소 | 모두 로그인 화면으로 이동 |
| DB API로 테이블 6개 읽기 | 모두 거부됨 (`42501`) |
| 공개 가입 시도 | 거부됨 (`EMAIL_PASSWORD_SIGN_UP_DISABLED`) |
| `db lint --env preview --level error` | 오류 없음 |

## 확인 결과 (배포된 주소, 데모 계정으로 로그인)

1. 개발자 로그인, 취약한 샘플 zip 등록 → 위험 점수 100, 문제 10건
2. 보안 담당자가 위험 수용 없이 승인 시도 → 거부됨, 이후 반려
3. 개발자가 수정본 제출 → 위험 점수 0
4. 보안 담당자 승인 → 카탈로그에 Approved 표시
5. 감사 로그 7건 기록, 해시 체인 정상
6. 서버 로그에 ERROR·WARN 기록 없음

## 아직 확인하지 않은 것

- 배포된 주소에서 GitHub URL로 등록하기 (로컬에서는 확인)
- production 환경에는 배포하지 않음
- AI 심사, 앱 배포, AgentCore, ClickHouse는 계속 스텁
