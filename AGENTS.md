# Hack_app

폰 브라우저에서 쓰는 개인용 PWA입니다. 메모, 영어 단어 복습, 백업 모듈이 있고 데이터는 브라우저의 IndexedDB에만 저장됩니다.
Vite, React, TypeScript, Dexie, vite-plugin-pwa, Vitest를 씁니다.

## 명령

```bash
npm install
npm run dev                            # 개발 서버
npm test                               # 테스트
npm run build                          # 타입 검사와 빌드 (dist/)
bash scripts/serve-local.sh            # 폰용 서버 켜기 (127.0.0.1:4173)
bash scripts/serve-local.sh --build    # 폰에 새 버전 내보내기 (.serve/)
```

변경 뒤에는 `npm test`와 `npm run build`를 통과시킵니다. 화면이 바뀌면 브라우저로도 확인합니다.

## 구조

- `src/App.tsx`: 홈과 모듈 목록. `src/db.ts`: DB 구조. `src/modules/`: 모듈별 화면과 로직
- `docs/phone.md`: 폰 접속과 확인 목록. `docs/TOOLS.md`: 에이전트용 도구

## 커밋과 push

- 작업마다 GitHub 이슈를 두고 작게 커밋합니다. 예: `feat: 메모 내보내기 (#12)`
- 커밋 메시지에 `Co-Authored-By`나 AI 도구, 회사 이름을 넣지 않습니다.
- 내 작업 파일만 골라 add합니다. `git add -A`는 쓰지 않습니다.
- 이슈 하나가 끝나면 main에 push합니다. 먼저 `git log origin/main..HEAD`로 작성자와 커미터가 저장소 주인 본인인지, 메시지가 위 규칙에 맞는지 확인합니다.
- 이슈는 테스트, 빌드, 화면 확인 같은 근거가 있을 때만 닫습니다.
- 팀으로 일할 때 누가 커밋하고 push하는지는 각자의 역할 문서를 따릅니다.

## 금지

- `git push --force`
- 공개 저장소입니다. 비밀값, 개인 데이터, tailnet 주소를 파일, 커밋, 이슈에 적지 않습니다.
- `tailscale funnel`로 공개하거나 앱 서버를 `0.0.0.0`에 열지 않습니다.
- 사용자의 메모와 단어를 잃을 수 있는 DB 변경을 이전 절차 없이 하지 않습니다. DB 구조를 바꾸면 백업과 복원도 같이 맞춥니다.
- 새 의존성, 제3자 스킬, MCP, 플러그인을 승인 없이 넣지 않습니다. 후보는 `docs/TOOLS.md`의 "승인 대기"에 적습니다.
