# 권한별 UI 화면 정의서

- 작성일: 2026-12-17 · 상태: 일부 구현 (로컬). 프로젝트 소개 홈, 앱 상세의 4개 탭, 심사 리포트, 검토와 결정, 운영 대시보드(O1), 트레이스 목록과 상세(O2, O3)까지 만들었고 나머지는 설계. O1의 AI 사용량 그래프, 에이전트 호출, 기간별 그래프와 느린 단계에서 트레이스 목록으로 가는 링크는 아직 없다
- 함께 볼 문서: [기능 기획서](product-spec.md) · [권한별 파이프라인](role-pipelines.md) · [기능 트리와 IA](feature-tree-ia.md)
- 그림 속 이름과 숫자는 예시다. 실제 화면에는 DB 값만 쓴다

## 1. 원칙

1. **역할마다 첫 화면이 다르다.** 로그인하면 지금 할 일이 가장 위에 보인다.
2. **할 수 없는 일은 보여주지 않는다.** 단, 지금만 안 되는 일은 이유와 함께 비활성으로 보여준다.
3. 화면마다 주 버튼은 하나다.
4. 색은 의미에만 쓴다. 초록은 통과, 주황은 대기, 붉은색은 차단이며 글자를 함께 쓴다.
5. 스텁, 모의 실행, 미리 실행한 결과는 항상 표시한다.
6. 화면 구조는 Vercel, 상태 표현은 원티드 몽타주를 참고만 한다. 로고, 고유 색, 화면을 옮기지 않는다.
7. 기술은 지금의 Next.js, Tailwind를 유지한다. 새 패키지는 `next-intl`(MIT), `lucide-react`(ISC), 한글 글꼴 Pretendard(OFL-1.1)만 쓴다. 차트는 SVG로 직접 그린다.

## 2. 역할별 메뉴

| 메뉴 | 주소 | 개발자 | 보안 담당자 | 운영 관리자 |
|---|---|---|---|---|
| Overview 개요 | `/overview` | 내 앱 | 승인 대기 | 시스템 상태 |
| Apps 앱 | `/apps` | O | O | O |
| Approvals 승인 | `/approvals` | – | O | – |
| Deployments 배포 | `/deployments` | 내 앱만 | 전체 | 전체 |
| Traces 트레이스 | `/traces` | – | – | O |
| Policies 정책 | `/policies` | O | O | O |
| Audit log 감사 로그 | `/audit` | – | O | – |

권한이 없는 주소를 직접 열면 Not found를 보여준다. 일반 직원은 개발자 계정이 남의 앱을 볼 때의 상태라 메뉴가 같다.

## 3. 공통 틀

```
┌──────────────┬───────────────────────────────────────────────┐
│ Vibe Gate    │ Approvals                        [EN | 한국어]│
│              ├───────────────────────────────────────────────┤
│ Overview     │                                               │
│ Apps         │               화면 내용                       │
│ Approvals  3 │                                               │
│ Deployments  │                                               │
│ Policies     │                                               │
│ Audit log    │                                               │
│──────────────│                                               │
│ Riley Park   │                                               │
│ Security     │                                               │
└──────────────┴───────────────────────────────────────────────┘
```

- 768px 미만: 사이드바를 메뉴 버튼으로 바꾸고 표를 카드로 바꾼다.
- 언어 버튼은 로그인 전후 모든 화면의 같은 자리에 둔다. 누르면 보던 화면과 필터를 유지한다.
- 체험 중에는 맨 위에 역할 전환 막대를 둔다: `Demo workspace · Viewing as [Developer | Reviewer | Operator] · 23h left`

## 4. 로그인 전

### S1. 소개 `/`
```
Let people build apps with AI. Ship only the code you approved.
[Try the demo]  Sign in                                [EN | 한국어]

1 Submit   →   2 Review   →   3 Approve   →   4 Deploy
               실제 심사 리포트 화면
Who it is for: Dana (payroll) / Riley (security) / Olin (operations)
How it runs on AWS: 구성도
```
- 행동: 체험 시작, 로그인
- 오류: 체험 공간을 만들지 못하면 이유와 데모 영상 링크를 보여줌

### S2. 로그인 `/login`
- 이메일, 비밀번호, 체험 링크. 실패하면 이메일은 남기고 비밀번호만 지운다.

## 5. 개발자

### D1. 개요
```
Your apps                                        [Register app]
┌ Next step ─────────────────────────────────────────────────┐
│ Payroll lookup · 10 findings to fix        [See findings]  │
│ Hello board · Approved, ready to deploy    [Deploy]        │
└────────────────────────────────────────────────────────────┘
In review 1   Waiting for approval 0   Live 1
Recent activity: 내 앱의 제출, 심사, 결정, 배포
```
- 비어 있을 때: "첫 앱을 등록하세요"와 등록 버튼, 샘플 설명

### D2. 앱 등록 `/apps/new`
- 순서: 기본 정보 → 데이터 등급(등급마다 예시 한 줄) → 소스(zip, GitHub)
- 제출 후 앱 상세로 이동해 심사 단계를 실시간으로 본다
- 오류: 입력을 유지하고 해당 칸 아래에 이유를 보여줌. 배포할 수 없는 구조면 심사는 진행하되 미리 알림

### D3. 앱 상세 `/apps/[id]`
```
Payroll lookup   [Rejected]   Confidential   v1
Submitted ✓ ── Reviewed ✓ ── Rejected ✕ ── Deployed
[Overview] [Review] [Deployments] [History]

Riley Park rejected version 1
"Remove the key from the source and check who is calling."
                                     [Submit new version]
```

| 앱 상태 | 주 버튼 | 함께 보이는 것 |
|---|---|---|
| Reviewing 심사 중 | 없음 | 심사 단계와 걸린 시간 |
| Review failed 심사 실패 | Run again 다시 실행 | 이유 |
| Awaiting approval 승인 대기 | 없음 | 기다린 시간, 새 버전 제출 |
| Rejected 반려 | Submit new version 새 버전 제출 | 반려 사유 |
| Approved 승인 | Deploy 배포 | 승인자와 사유 |
| 배포됨 | Open app 앱 열기 | 배포된 버전, 업데이트 여부 |

### D4. 심사 리포트 `/apps/[id]/review`
```
100  Critical   2 findings block approval       Version [v1 ▾]
[All 10] [Critical 2] [High 5] ...  Source [All|Rules|AI]
                                          [Copy fix prompt]
app/api/salary/route.ts ────────────────────────── 3 findings
 ▸ Critical  Secret in source              line 4    Rules
 ▾ High      Endpoint without sign-in      line 12   AI
     Why        누구나 이 주소로 급여를 조회할 수 있음
     Code       12 │ export async function GET() {
     Fix        before / after   AI suggestion, not tested
     Rule       auth/missing →
```
- v2부터 `Resolved 10 · Remaining 0 · New 0`을 맨 위에 보여준다
- 문제 0건: "찾은 문제가 없음"과 검사한 규칙 수, 읽지 못한 파일 수

### D5. 배포 탭 `/apps/[id]/deployments`
- 진행 중: 6단계(준비, 접근 제어, 업로드, 빌드, 차단 확인, 완료)와 현재 단계
- 실패: 멈춘 단계, 이유, 다음 행동. 멈춘 배포는 이어 하기
- 배포할 수 없을 때: 버튼을 비활성으로 두고 이유를 옆에 표시

## 6. 보안 담당자

### R1. 개요
```
Waiting for you 3      Critical 1      Oldest 2h 14m
┌ Review next ───────────────────────────────────────────────┐
│ 100  Payroll lookup   Confidential   Dana   2h   [Review]  │
│  35  Lunch poll       Internal       Min    20m  [Review]  │
└────────────────────────────────────────────────────────────┘
Recent decisions              Audit log: chain intact ✓
```

### R2. 승인 대기 `/approvals`
- 열: 점수, 앱, 소유자, 데이터 등급, 버전, 막는 문제 수, 기다린 시간
- 정렬: 점수 높은 순, 같으면 오래 기다린 순
- 본인 앱은 목록에 남기고 "다른 담당자가 결정해야 함"으로 표시

### R3. 검토와 결정 (앱 상세 + 리포트)
```
┌ 리포트 (D4와 같음) ───────────────┬ Decision ──────────────┐
│                                   │ Reason (10자 이상)     │
│                                   │ [                    ] │
│                                   │ ☐ I accept 2 critical  │
│                                   │   findings             │
│                                   │ [Approve]   [Reject]   │
└───────────────────────────────────┴────────────────────────┘
```
- 치명적 문제가 있으면 위험 수용을 체크해야 승인 버튼이 켜진다. 버튼 이름은 `Approve with exception`으로 바뀐다
- 검토 중 새 버전이 올라오면 결정을 막고 새 결과를 열게 한다
- 모바일에서는 결정 영역이 리포트 아래로 간다

### R4. 감사 로그 `/audit`
- 열: 시각, 사람, 행동, 앱, 버전, 해시 앞 12자. 필터: 앱, 행동, 기간. CSV 내려받기
- 맨 위에 변조 검사 결과. 깨졌으면 처음 깨진 번호를 빨간색으로 표시

## 7. 운영 관리자

시스템이 제대로 도는지 보는 역할이다. **승인, 소스 코드, 심사 문제 내용은 볼 수 없다.**

### O1. 운영 대시보드 `/overview`
```
Operations                    [24h | 7d | 30d]  [All apps ▾]
┌ Needs attention ───────────────────────────────────────────┐
│ ● Payroll lookup deployment stopped at "building" [Open]   │
└────────────────────────────────────────────────────────────┘
Runs 42      Success 95%     p95 duration 48s    AI cost $1.20
                                                 (estimated)
┌ Runs over time ───────────────┬ Duration p50 / p95 ────────┐
│  성공·실패 누적 막대          │  심사, 배포별 선           │
├ Where runs fail ──────────────┼ AI usage ──────────────────┤
│  단계별 실패 수 가로 막대     │  모델별 토큰, 일일 상한 %  │
├ Slowest steps ────────────────┼ Agent calls (P1) ──────────┤
│  단계, 평균, p95              │  허용 / 차단               │
└───────────────────────────────┴────────────────────────────┘
Capacity: Database hours · Storage · Deployments today 1 of 3
```
- 모든 숫자와 그래프를 누르면 같은 조건의 트레이스 목록으로 간다
- 실행이 20건보다 적으면 p95 대신 최댓값을 보여준다
- 데이터가 없으면 그래프 자리에 "이 기간에 실행이 없음"을 표시한다. 0%나 100%로 쓰지 않는다
- 측정할 수 없는 값은 "확인할 수 없음"으로 표시한다

### O2. 트레이스 목록 `/traces`
```
[All|Review|Deployment|Agent]  [Any status ▾]  [Slower than ▾]  App, trace ID
Status    Type         App              Started     Duration   Steps
Failed    Deployment   Payroll lookup   2m ago      1m 12s     5 of 6
OK        Review       Lunch poll       8m ago      21s        5 of 5
Blocked   Agent        HR assistant     12m ago     340ms      2 of 3
```
- 필터는 주소에 남는다. 50건씩 이어서 불러온다

### O3. 트레이스 상세 `/traces/[id]`
```
Review · Lunch poll v2 · OK · 21.4s            [Copy trace ID]
0s          5s          10s         15s         20s
Read source    ▌ 0.2s
Mask secrets   ▌ 0.1s
Static rules    █ 0.6s
AI review        ████████████████████████████████ 19.8s
Save result                                       ▌ 0.3s
┌ AI review ─────────────────────────────────────────────────┐
│ Model, input/output tokens, estimated cost, retries, error │
│ Source and prompts are not recorded.                       │
└────────────────────────────────────────────────────────────┘
```
- 행동: 멈춘 심사 다시 실행, 멈춘 배포 이어 하기. 감사 로그에 남는다
- 모바일: 막대 대신 단계 목록과 시간

## 8. 함께 쓰는 화면

| 화면 | 내용 | 역할별 차이 |
|---|---|---|
| Apps `/apps` | 검색, 상태·등급·소유자 필터, 배포된 앱 열기 | 점수 열은 소유자와 보안 담당자에게만 |
| 앱 상세 | D3 | 남의 앱이면 이름, 설명, 소유자, 등급, 상태, 주소만. 탭 없음. 운영 관리자에게는 배포 탭 추가 |
| Deployments `/deployments` | 앱, 버전, 상태, 단계, 시작, 걸린 시간 | 개발자는 내 앱만. 운영 관리자에게는 트레이스 링크 |
| Policies `/policies` | 규칙, 심각도, 점수, 막는 조건 | 같음 |

## 9. 상태 화면

| 상태 | 표시 |
|---|---|
| 불러오는 중 | 내용과 같은 크기의 빈 틀 |
| 비어 있음 | 이유 한 줄과 다음 행동 하나. 필터 때문이면 필터 지우기 |
| 실패 | 저장된 것과 안 된 것, 다시 시도 |
| 권한 없음 | Not found |
| 스텁·모의·미리 실행 | 회색 표시와 설명 |

## 10. 언어

- 영어와 한국어. 처음에는 영어로 열리고, 고른 언어는 쿠키에 1년 저장한다. 주소는 바뀌지 않는다
- 날짜, 숫자, 걸린 시간도 언어에 맞춘다
- 사용자가 쓴 글(앱 이름, 설명, 승인 사유)과 코드, 파일 경로, 규칙 ID는 번역하지 않는다
- 버튼은 한국어와 영어 중 긴 쪽에 맞춰 줄바꿈 없이 들어가야 한다

| English | 한국어 |
|---|---|
| Review / Finding | 심사 / 문제 |
| Approve / Reject | 승인 / 반려 |
| Approve with exception | 예외 승인 |
| Deployment | 배포 |
| Trace / Step | 트레이스 / 단계 |
| Public, Internal, Confidential, Restricted | 공개, 사내, 기밀, 제한 |
| Critical, High, Medium, Low | 치명적, 높음, 보통, 낮음 |

## 11. 만드는 순서

| 단계 | 화면 | 끝났다는 기준 |
|---|---|---|
| 1 | 공통 틀, 언어 전환, 공용 부품 | 기존 화면이 새 틀에서 두 언어로 동작 |
| 2 | D3, D4, D5, R3 | 취약한 샘플의 반려부터 수정본 승인까지 |
| 3 | D1, R1, R2, Apps | 화면의 숫자가 DB와 일치 |
| 4 | O1, O2, O3, Deployments | 트레이스의 단계 합과 실제 기록이 일치 |
| 5 | S1, S2, Policies, R4 필터 | 새 브라우저에서 체험 완주 |
| 6 | 마무리 | 아래 확인 항목 통과 |

확인 항목:
- 375, 768, 1280px에서 두 언어 모두 잘리는 글자가 없음
- 역할마다 허용된 화면만 열리고, 막힌 데이터는 DB 조회로도 나오지 않음
- 키보드만으로 등록, 승인, 트레이스 조회 가능. 글자 명암비 4.5:1 이상
- 그래프는 색 없이도 구분되고 같은 값을 표로 볼 수 있음
- 기존 테스트, 타입 검사, 린트, 빌드 통과

다크 모드와 ⌘K 검색은 이번에 넣지 않는다.
