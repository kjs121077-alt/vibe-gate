# 배포 기능 개발 기록 (로컬)

- 날짜: 2026-12-17
- 상태: 코드와 로컬 확인까지 완료. **AWS에서는 아직 실행하지 않음**
- 사용한 skill: `aws-core:aws-amplify`의 `access-control.md`, `identity-provider.md`, `integration-custom.md`, `backend-database-connect.md`

## 만든 것

- 배포 로직 (`portal/lib/deploy/`), 배포 Lambda (`portal/infra/deployer/`), 설정 스크립트와 IAM 정책 (`portal/infra/`)
- `deployments` 테이블과 승인 확인 트리거 (`20261217014403_create_deployments.sql`)
- 포털 화면의 배포 버튼, 단계 표시, 감사 로그 기록

## 확인 결과

| 확인 | 결과 |
|---|---|
| 테스트 | 77개 통과 |
| `check-access.mjs` (배포 관련 항목 포함) | 27개 통과 |
| 반려된 버전, 다른 해시, 다른 앱의 승인으로 배포 요청 | DB가 모두 거부 |
| lockfile 없는 승인본 배포 | 화면에서 이유를 표시하고 막음 |
| 모의 배포 (`Simulated` 표시) | 끝까지 진행, 감사 로그 기록, 해시 체인 정상 |
| 수정된 샘플을 Amplify 어댑터로 빌드 | 로컬에서 성공 |

모의 배포는 AWS를 호출하지 않는다. 접근 제어, 업로드, 실제 빌드는 AWS에서 따로 확인해야 한다.

## 추가로 확인한 문제 (2026-12-17)

Basic 플랜은 OIDC 접근 제어를 지원하지 않는다 ([요금과 한도](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md)). 이 코드는 Cognito(OIDC)를 쓰므로 Basic 계정에서는 접근 제어 단계에서 실패할 것으로 본다. 팀 방식(IAM Identity Center)으로 바꾼 뒤 시험한다.

같은 날 인프라 검수에서 더 확인한 내용은 [인프라 검수](../infra-review.md)에 있다. 팀 방식도 이 계정에서 되는지는 아직 확인하지 못했다.
