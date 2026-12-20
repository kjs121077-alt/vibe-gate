# AWS Agent Toolkit · Amplify skill 설치 기록

- 확인 시각: 2026-12-17 10:12:23 WIT
- 설치 명령: `claude plugin install aws-core@claude-plugins-official --scope project`
- 설치 범위: 이 프로젝트 ([.claude/settings.json](../../.claude/settings.json))
- `aws-core`는 AWS Agent Toolkit의 Claude Code용 플러그인이며 `aws-amplify` skill과 AWS MCP 서버를 포함

아래는 실제 명령 출력이다.

```text
$ claude --version
2.1.142 (Claude Code)

$ claude plugin list
  ❯ aws-core@claude-plugins-official
    Version: 1.4.0
    Scope: project
    Status: ✔ enabled

$ claude mcp list
plugin:aws-core:aws-mcp: uvx --from git+https://github.com/aws/mcp-proxy-for-aws@3f655f0f5421b35fd3c2f0959996170d10286587 mcp-proxy-for-aws https://aws-mcp.us-east-1.api.aws/mcp --skip-auth --metadata INSTALL_SOURCE=agent-toolkit-core - ✓ Connected

$ ls skills/aws-amplify  (플러그인 설치 폴더)
SKILL.md
references

$ shasum -a 256 skills/aws-amplify/SKILL.md
38837c007b7da897c8f87b6e5fddc9a0ae2149aeace2c375c3843be6e60ed1cd  skills/aws-amplify/SKILL.md
```
