# 11. IAM Identity Center 연결 시험 (2026-12-17)

배포된 사내 앱을 직원만 열게 하려고, Amplify 접근 제어의 `team` 방식이 우리 계정에서 되는지 시험했다. **연결되고, 로그인하지 않은 사람은 막히고, 그룹에 든 사용자는 들어가고, 그룹에서 뺀 사용자의 새 로그인은 막힌다.** 이미 열린 로그인이 언제 끊기는지는 확인 중이다.

## 만든 것

- `aart` 계정(조직의 멤버 계정), 도쿄 리전에 Identity Center 계정 인스턴스 `vibe-gate` 1개. 조직 정책에 막히지 않고 `ACTIVE`가 됐다.
- 그룹 `vibe-gate-employees` 1개.
- Amplify를 연결하자 Identity Center에 Amplify용 앱 1개가 자동으로 생겼다.

## 그룹 없이 시도: 실패

- 명령: `aws amplifygen3 access-control edit --type team --app vibe-gate`
- 다섯 번 모두 실패(종료 코드 251). 한 번은 인스턴스 ARN을 직접 줬고, 나머지는 자동 찾기였다. 마지막 시도는 인스턴스를 만들고 약 8분 뒤였다.
- 오류 문구는 "Identity Center 인스턴스를 찾지 못했다"이다.
- CloudTrail에는 다른 원인이 보인다. Amplify가 인스턴스의 사용자 저장소에서 그룹을 이름으로 조회했고(`GetGroupId`), `GROUP not found`로 실패했다. 찾는 그룹 이름은 로그에서 가려져 있다.
- 따라서 인스턴스는 찾았고, 그룹이 없어서 실패한 것으로 본다.

## 그룹을 만들고 시도: 성공

- 명령: `aws amplifygen3 access-control edit --type team --instance-arn <인스턴스 ARN> --group-id <그룹 ID> --app vibe-gate`
- 첫 시도에 `Status: ACTIVE`(종료 코드 0).
- 자동으로 생긴 앱은 배정된 사람만 들어올 수 있고(`AssignmentRequired: true`), `vibe-gate-employees` 그룹이 배정돼 있다.
- 계정 단위 인스턴스로도 연결된다. 그룹이 먼저 있어야 한다는 점은 공식 문서에서 찾지 못했다.

## 시험용 앱에서 접근 제어 켜기

- 앱 `vibe-gate-login-test`(도쿄)를 만들었다. 서버 코드와 실제 정보가 없는 한 쪽짜리 정적 페이지이다. CLI가 preview와 production 역할을 하나씩 만들었다.
- **한 번도 배포하지 않은 앱에는 접근 제어를 켤 수 없다.** `ENABLE_FAILED: The Amplify app must be deployed before enabling access control`로 실패했다.
- 그래서 빈 페이지를 먼저 배포하고(`fdb7kcwyit`), 접근 제어를 켠 뒤(약 10초), 안내 페이지를 배포했다(`r8kiedk58i`). 빈 페이지는 10여 초 동안 공개 상태였다.
- 로그인하지 않고 요청한 결과, 모두 302로 Identity Center 로그인 화면에 보냈고 내용은 나오지 않았다.
  - preview 주소의 `/`, `/index.html`, 없는 주소
  - GET, HEAD, POST, OPTIONS, 봇 이름으로 보낸 요청
  - 배포마다 따로 생기는 주소 2개. 접근 제어를 켜기 전에 만든 배포도 막힌다.

## 포털 배포 코드에 주는 영향

- 새 사내 앱은 "빈 페이지 배포 → 접근 제어 켜기 → 켜진 것 확인 → 승인된 버전 배포" 순서로 올려야 한다. 바로 올리면 잠깐 공개된다.

## 지금 상태

- 시험 사용자 `login-test`를 만들어 그룹에 넣었다. 사용자가 콘솔에서 일회용 암호를 만들어 직접 로그인했고, "로그인 성공" 페이지를 봤다(화면 캡처로 확인).
- 이메일이 없는 사용자는 로그인 화면의 "암호 찾기"가 오류로 끝났다. 첫 암호는 관리자가 콘솔에서 만들어야 했다.
- 첫 로그인 때 인증 앱(MFA)을 등록했다(CloudTrail `CompleteVirtualMfaDeviceRegistration`).
- 22:09:23(KST)에 `login-test`를 그룹에서 뺐다. 1분쯤 뒤 새로고침해도 이미 로그인한 브라우저에서는 페이지가 계속 열렸다.
- 그룹에서 뺀 뒤 시크릿 창에서 새로 로그인하면 HTTP 403과 `error=access_denied`로 막혔다(화면 캡처로 확인).
- AWS 문서는 그룹에서 빼면 새 로그인은 바로 막히고, 이미 열린 앱 로그인은 [약 30분 안에 끝난다](https://docs.aws.amazon.com/singlesignon/latest/userguide/authconcept.html)고 한다. Amplify 앱에서도 그런지는 확인 중이다.
- `vibe-gate` 앱에 로그인 방식이 설정됐지만, 접근 제어를 켠 환경은 없다. preview 주소는 200으로 열린다.

## 다음 확인

1. 그룹에서 빼기 전에 열린 로그인이 약 30분 뒤 끊기는지
2. 포털의 배포 코드 변경은 `12-deploy-identity-center-local.md`에 적었다
