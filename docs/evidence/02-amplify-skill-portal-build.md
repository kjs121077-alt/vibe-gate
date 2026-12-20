# Amplify skill 사용 기록 · 포털 로컬 구축

- 날짜: 2026-12-17 (작업 시간대 10:13~10:29 WIT)
- 사용한 skill: `aws-core:aws-amplify` (AWS Agent Toolkit 플러그인 `aws-core` 1.4.0)
- 사용 방식: Claude Code의 Skill 도구로 **앱 코드를 쓰기 전에** 불러옴
- 결과물: [portal/](../../portal/)
- 범위: 로컬 스택만 사용. **AWS에 만들거나 바꾼 리소스 없음, Bedrock 호출 없음**

## skill을 따라 정한 것

| skill 참고 문서 | 포털에 적용한 내용 |
|---|---|
| `SKILL.md` | 새 앱이므로 Gen 3 선택, Gen 2 명령은 사용하지 않음 |
| `getting-started.md` | Node 22.12 이상 조건 확인, 22.22.0으로 고정 |
| `backend-start.md`, `backend-local-setup.md`, `backend-local-run.md` | Next.js 앱을 먼저 만든 뒤 `local init --type fullstack`, `local run`으로 DB·로그인·개발 서버 실행 |
| `backend-migrations-create.md`, `backend-auth-grants-rls.md`, `backend-auth-policies.md` | 테이블마다 권한 부여와 RLS 정책을 같은 마이그레이션에 작성, 역할 확인 함수는 `private` 스키마에 배치 |
| `backend-sdk-server.md`, `backend-sdk-auth.md` | 서버에서 로그인 처리, `createServerAuth`로 세션 확인 |
| `backend-database-orm.md` | 서버 쓰기 작업을 `@aws-amplifygen3/db-js`로 연결 |
| `backend-auth-signup-email.md` | `disableSignUp`으로 공개 가입 차단 |
| `backend-sdk-admin.md` | 로컬 데모 계정 생성 스크립트 |
| `integration-aws.md` | Bedrock 심사 코드 작성 (실행한 적 없음) |

## 실행한 Amplify 명령

```text
aws amplifygen3 local init --type fullstack --app vibe-gate
aws amplifygen3 local migration create --description "create review workflow"
aws amplifygen3 local run
aws amplifygen3 local gen-types --output-file lib/server/database.types.ts
aws amplifygen3 local db lint --level error
aws amplifygen3 local db query "..."
```

`local run` 출력 일부:

```text
Verified the local backend image 1.2.1 (sha256:760a68b281f797d8b518916d68cfd2ca5e664f8bb1f0aa50ecfbd3a037a15f72)
Applied 1 pending migration
Local backend is running
```

## 확인 결과

| 확인 | 결과 |
|---|---|
| `npm test` | 54개 통과 |
| `npm run typecheck`, `npm run lint`, `npm run build` | 오류 없음 |
| `node scripts/check-access.mjs` (역할별 DB API 직접 호출) | 22개 항목 통과 |
| `local db lint --level error` | 오류 없음 |
| DB에서 감사 로그 수정, 결정 삭제, 본인 앱 승인 시도 | 모두 거부됨 |

브라우저에서 확인한 흐름:
1. 개발자 로그인 (틀린 비밀번호는 거부됨)
2. 취약한 샘플 zip 등록 → 위험 점수 100, 문제 10건
3. 보안 담당자가 위험 수용 없이 승인 시도 → 거부됨, 이후 사유를 적고 반려
4. 같은 소스 재제출 → 거부됨, 수정본 제출 → 위험 점수 0
5. 보안 담당자 승인 → 카탈로그에 Approved 표시, 감사 로그에 기록
6. 공개 GitHub 저장소(`octocat/Hello-World`) URL로 등록

## 스텁이거나 확인하지 않은 것

- AI 심사는 정해진 규칙으로 답하는 스텁. Bedrock 모델을 호출한 적 없음
- Amplify 배포, AgentCore 게이트웨이, ClickHouse 트레이스는 인터페이스만 있는 스텁
- 클라우드에 배포한 포털은 아직 없음
