# 에이전트용 도구

2026-12-28 기준입니다. 이 저장소에만 적용되는 설정은 `.mcp.json`과 `.claude/settings.json`에 있습니다.

## 설치한 것

| 이름 | 하는 일 | 범위 | 써 본 결과 |
| --- | --- | --- | --- |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) 0.0.88 | 에이전트가 브라우저로 앱을 열고 누르고 확인 | `.mcp.json` | **동작함.** MCP로 `127.0.0.1:4173`을 열어 홈 화면 구조를 읽었다. |
| [frontend-design](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design) 1.1.1 | 화면 디자인 지침 (Anthropic 공식 스킬) | `.claude/settings.json` | **동작함.** Claude Code에서 스킬을 불러 지침이 뜨는 것을 확인했다. 화면 작업에는 아직 쓰지 않았다. |

- Playwright MCP는 Claude Code를 새로 켤 때 한 번 승인해야 합니다. 새 PC에서는 전용 브라우저도 받습니다.
  `npx @playwright/mcp@0.0.88 install-browser chrome-for-testing`
- 플러그인 파일 자체는 `~/.claude/plugins`에 받아지고, 켜는 설정만 이 저장소에 있습니다.

## 설치 없이 쓰는 것

| 이름 | 하는 일 | 써 본 결과 |
| --- | --- | --- |
| [Lighthouse](https://github.com/GoogleChrome/lighthouse) 13.9.1 | 성능과 접근성 점검 | **동작함.** 성능 95, 접근성 100, 권장사항 96, SEO 82. 콘솔 오류 1건은 `favicon.ico`가 없어서 난다. |
| GitHub CLI (`gh`) | 이슈 관리 | **동작함.** 이미 설치돼 있다. |

```bash
CHROME_PATH=<chrome 경로> npx -y lighthouse@13.9.1 http://127.0.0.1:4173/ --chrome-flags="--headless=new --no-sandbox"
```

## 설치하지 않은 것

- **typescript-lsp** (Anthropic 공식): 안 됨. TypeScript 7에는 `tsserver.js`가 없어 `typescript-language-server` 6.1.0이 초기화에서 실패한다. 타입 검사는 `npm run build`로 한다.
- **codegraph** (설치 스크립트 대상): 소스가 약 2,500줄이라 검색으로 충분하다.
- **webapp-testing** (Anthropic 공식): Playwright MCP와 겹치고 Python Playwright가 따로 필요하다.
- **commit-commands, code-review, security-guidance** (Anthropic 공식): 이미 있는 커밋 규칙, 리뷰 기능과 겹친다.

## 승인 대기

아래는 설치하지 않았습니다. 셋 다 없어도 지금 작업에는 지장이 없습니다.

| 이름과 출처 | 하는 일 | 권한 | 마지막 업데이트 | 대안 |
| --- | --- | --- | --- | --- |
| [chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) (Google) | 성능 기록, 네트워크, 콘솔 분석 | **셸:** Chrome 실행. **네트워크:** 연 페이지, Google에 사용 통계 전송(기본 켜짐, `--no-usage-statistics`로 끔). **파일:** 스크린샷과 기록 저장 | 2026-12-27 | Playwright MCP와 Lighthouse |
| [context7](https://github.com/upstash/context7) (Upstash) | 라이브러리 최신 문서 검색 | **네트워크:** 검색어를 Upstash 서버로 전송. 무료 API 키 권장. **파일, 셸:** 원격 MCP로 쓰면 필요 없음 | 2026-12-25 | 공식 문서를 웹에서 검색 |
| [react-best-practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) (Vercel) | React 성능 지침 스킬 | 지침 문서라 자체 권한은 없음. 에이전트가 세션 권한으로 따른다. 설치 전 내용 검토 필요 | 2026-12-11 | 이미 있는 code-review-skill의 React 지침 |
