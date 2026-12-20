# 폴더 자동 정리와 빠른 메모 분류 조사

2026-12-21 기준 · [Hack_app 이슈 #1](https://github.com/Flowba104/Hack_app/issues/1)

**다음 모듈은 빠른 메모 분류를 추천한다.** 폰에서 메모를 입력하면 먼저 기기에 저장하고, 명시한 태그나 접두어가 규칙과 일치하면 앱 안의 지정 폴더로 보낸다. 미분류 메모는 `Inbox`에 모으고, 사용자가 분류를 고치거나 되돌릴 수 있게 한다. 본문은 Markdown으로 저장하고 `.md`로 내보내 Obsidian에서 열 수 있게 한다.

다운로드·바탕화면 정리는 별도 단계로 잡는다. 먼저 사용자가 고른 폴더에서 읽기 전용으로 분류 결과를 보여 주고, 앱을 닫아도 Windows에서 감시해야 한다면 로컬 프로그램을 도입한다. 이번 조사는 공식 도움말, 릴리스, 호환성 데이터 및 일부 구현을 검토했다. 구현 제안은 Vite·React·TypeScript·PWA, Dexie·IndexedDB, Vitest를 전제로 한다.

## A. 다운로드·바탕화면 자동 정리

### 규칙 기반 도구

| 도구 | 규칙과 실행 | 미리보기·되돌리기 | Windows·공개 업데이트 |
| --- | --- | --- | --- |
| Hazel | 감시 폴더별로 이름, 날짜, 내용 등 조건과 이동·이름 변경 등의 동작을 지정한다. | 파일별 규칙 미리보기, 매칭 상태와 로그를 제공한다. `Revert`로 일부 변경을 되돌릴 수 있다. 다른 위치에 생긴 복사본이나 다른 앱에 준 영향은 별도로 처리해야 한다. | macOS 전용. 공식 릴리스 노트에서 6.1.2(2026-02-18)를 확인했다. [설치](https://www.noodlesoft.com/manual/hazel/installation-setup/install-hazel/) · [규칙 관리](https://www.noodlesoft.com/manual/hazel/work-with-folders-rules/manage-rules/) · [릴리스 노트](https://www.noodlesoft.com/release_notes) |
| DropIt | 파일명·정규식·크기·날짜 등의 필터와 동작을 연결하고, 규칙을 프로필로 묶는다. 드래그앤드롭과 지정 폴더 감시를 지원한다. | 작업 로그와 휴지통으로 보내는 삭제 옵션을 확인했다. 이동·이름 변경 전체를 미리 보거나 일괄 복구하는 기능은 확인하지 못했다. | Windows 32/64비트 설치판과 포터블판. 공식 배포에서 마지막으로 확인한 버전은 8.5.1(2018-02-10)이다. 최신 Windows에서의 실동작은 미확인이다. [기능](https://www.dropitproject.com/) · [배포 기록](https://sourceforge.net/projects/dropit/files/DropIt/) |
| File Juggler | Windows 폴더 변경 알림을 받아 `조건 → 동작` 규칙을 실행한다. 이름·날짜·내용 같은 조건과 이동·이름 변경을 설정할 수 있다. | 조건 편집 중 매칭할 파일을 미리 보고, 실행 로그에서 처리 내역을 확인한다. 범용 되돌리기는 확인하지 못했다. | Windows용. 공식 공지에서 3.1.10(2026-12-05)을 확인했다. [규칙 소개](https://www.filejuggler.com/documentation/introduction-to-file-juggler/) · [기능](https://www.filejuggler.com/features/) · [릴리스 공지](https://www.filejuggler.com/news/) |
| `organize` | Python CLI에서 YAML로 대상 위치, 필터, 동작을 정한다. 이동·복사·이름 변경 시 대상 충돌 처리를 설정할 수 있다. | `organize sim`으로 파일에 손대기 전 실행 결과를 확인한다. 충돌 시 건너뛰기·이름 변경을 선택할 수 있다. 실행 기록을 기반으로 한 범용 되돌리기는 확인하지 못했다. | Windows·macOS·Linux 지원을 명시한다. v3.4.0(2026-11-15) 릴리스를 확인했다. [README](https://github.com/tfeldmann/organize) · [동작과 충돌 옵션](https://tfeldmann.github.io/organize/actions/) · [v3.4.0](https://github.com/tfeldmann/organize/releases/tag/v3.4.0) |

이 도구들의 기본 분류는 조건을 사람이 정한다. 조건 목록, 실행 순서, 매칭된 이유를 보여 주면 사용자는 결과가 어긋났을 때 어느 규칙을 고칠지 알 수 있다. **미리보기는 실행 전 판단, 로그는 실행 후 확인, 되돌리기는 상태 복구**를 맡는다. 세 기능을 각각 설계할 필요가 있다. [Hazel 규칙 상태](https://www.noodlesoft.com/manual/hazel/work-with-folders-rules/manage-rules/show-rule-status/) · [`organize` 설정](https://tfeldmann.github.io/organize/configuration/)

### AI 기반 도구

- **LlamaFS**는 자연어 지시와 파일 내용을 바탕으로 이름·폴더 트리를 제안한다. README는 일괄 정리에서 변경안 확인, 감시 모드에서 최근 이동·이름 변경을 참고하는 흐름을 설명한다. 기본 처리 경로는 Groq 클라우드다. README는 Ollama 로컬 모드도 소개하지만 설치 부분에는 Groq를 코드에서 바꾸는 작업이 `TODO`라고 적혀 있다. 완전 로컬 실행, 범용 되돌리기, Windows 설치판은 검증하지 못했다. 2025-08-08 기본 브랜치 커밋은 확인했고 공개 릴리스는 확인하지 못했다. [README](https://github.com/iyaja/llama-fs) · [공개 릴리스](https://github.com/iyaja/llama-fs/releases) · [확인한 커밋](https://github.com/iyaja/llama-fs/commit/0a693717ca1845b3ae8c208b2929d987fcdabb81)
- **Local-File-Organizer**는 유형·수정일로 분류하거나, 내용 모드에서 Nexa SDK의 로컬 텍스트·이미지 모델로 새 이름과 분류를 제안한다. 모델을 처음 내려받은 뒤 로컬에서 추론하는 방식이다. 트리를 미리 보고 승인하면 원본을 남긴 채 출력 트리에 하드 링크 또는 심볼릭 링크를 만든다. 하드 링크는 같은 데이터를 가리키므로 별도 백업으로 볼 수 없다. Windows·macOS·Linux 호환을 명시하며 확인한 공개 릴리스는 2024-10-01이다. 현행 Windows에서 모델 설치와 링크 생성까지는 검증하지 못했다. [README](https://github.com/QiuYannnn/Local-File-Organizer) · [릴리스](https://github.com/QiuYannnn/Local-File-Organizer/releases/tag/new_version) · [미리보기와 승인 구현](https://github.com/QiuYannnn/Local-File-Organizer/blob/a19559942a35d98e9d2168fa58f288d9ea294bc6/main.py#L282-L311) · [링크 생성 구현](https://github.com/QiuYannnn/Local-File-Organizer/blob/a19559942a35d98e9d2168fa58f288d9ea294bc6/data_processing_common.py#L164-L191)

우리 앱에서 실제 파일을 다루게 되면 **규칙 또는 모델이 만든 계획을 사람이 확인하고, 별도 실행기가 검증한 계획만 적용**하는 구조가 적합하다. 미리보기에는 `원본 → 대상`, 규칙 또는 제안 근거, 충돌과 제외 사유를 표시한다. 실행 직전에 원본이 바뀌었는지와 대상 이름이 비어 있는지를 다시 확인한다. 충돌은 기본적으로 건너뛰고, 삭제와 덮어쓰기는 제외한다. 이동 결과는 파일별로 기록하고, 되돌릴 때도 대상이 바뀌었거나 원래 위치가 채워졌다면 그대로 두고 사용자에게 알린다. Windows용 감시에서는 다운로드가 끝나기 전의 임시 파일, 잠긴 파일, 같은 이벤트의 반복도 고려한다.

## B. 빠른 메모를 지정 폴더로 보내기

### Obsidian을 처음 쓰는 사람을 위한 용어

**볼트(vault)**는 Obsidian으로 여는 로컬 폴더다. 보통 메모 하나가 UTF-8 **Markdown** 파일 하나에 해당한다. Markdown은 `# 제목`, `- 목록`처럼 일반 텍스트에 기호를 붙여 서식을 표현한다. `[[프로젝트 회의]]` 같은 **내부 링크**로 다른 메모를 연결하고, `#회의` 같은 **태그**로 서로 다른 폴더에 있는 메모를 함께 찾을 수 있다. **Frontmatter**는 파일 맨 위의 `---` 두 줄 사이에 적는 YAML 메타데이터다. 예를 들어 `tags` 아래에 `회의`를 목록으로 적으면 Obsidian의 속성 화면에서 태그로 읽힌다. [파일 저장 방식](https://obsidian.md/help/data-storage) · [Markdown 문법](https://obsidian.md/help/syntax) · [내부 링크](https://obsidian.md/help/links) · [태그](https://obsidian.md/help/tags) · [속성](https://obsidian.md/help/properties)

### Obsidian 플러그인

- **QuickAdd**는 캡처 명령을 만들어 입력을 받는다. 설정한 `.md` 파일에 내용을 덧붙이거나, 파일이 없으면 만들 수 있다. 날짜·입력값을 경로에 넣어 일지에 모으는 등 저장 흐름을 정할 수 있다. [QuickAdd Capture](https://quickadd.obsidian.guide/docs/Choices/CaptureChoice/)
- **Auto Note Mover**는 태그 또는 제목(정규식 포함)을 위에서부터 확인해 처음 맞는 규칙의 폴더로 노트를 이동한다. 첨부파일은 원래 위치에 남고, frontmatter로 특정 노트를 제외할 수 있다. 확인한 마지막 공개 릴리스는 1.2.0(2022-04-16)이다. [사용법](https://github.com/farux/obsidian-auto-note-mover) · [릴리스](https://github.com/farux/obsidian-auto-note-mover/releases/tag/1.2.0)
- **Templater**는 재사용할 본문과 YAML 속성을 채우는 데 적합하다. 새 파일의 폴더나 파일명 정규식에 따라 템플릿을 적용할 수 있다. [Templater 설정](https://github.com/SilentVoid13/Templater/blob/master/docs/src/settings.md)
- **Smart Connections**는 로컬 임베딩으로 관련 메모나 구절을 추천한다. 비슷한 내용의 메모를 찾아 분류 후보를 만드는 참고 사례다. 여기서 검토한 기능의 결과는 관련 메모 추천이다. [Smart Connections 저장소](https://github.com/brianpetro/obsidian-smart-connections)

### 다른 앱의 캡처와 분류

- **Drafts**는 새 편집기를 바로 열어 먼저 입력하게 한다. 메모는 Inbox에 모이고, 태그·Workspaces(저장된 필터)로 찾거나 설정한 Action으로 파일을 내보낼 수 있다. [빠른 입력](https://docs.getdrafts.com/docs/editor/new-drafts-and-pinning) · [정리](https://docs.getdrafts.com/drafts/) · [Workspaces](https://docs.getdrafts.com/docs/drafts/workspaces) · [파일 Action](https://docs.getdrafts.com/docs/actions/steps/services)
- **Google Keep**은 짧은 메모를 바로 만든 뒤 라벨, 색상, 고정으로 찾아보는 흐름을 제공한다. 한 메모에 여러 주제가 있을 때 라벨을 붙이는 방식의 참고 사례다. [메모 작성](https://support.google.com/keep/answer/2888246?hl=en-gb) · [정리](https://support.google.com/keep/answer/6191044?hl=en)
- **Logseq**는 오늘의 Journal에 블록을 쌓고 `[[페이지]]`나 태그로 연결한다. 공식 DB 버전 문서의 Quick Capture도 오늘의 Journal에 블록을 넣는다. 날짜를 기본 수집 위치로 두고 연결과 검색으로 다시 찾는 방식이다. [공식 입문서](https://github.com/logseq/handbooks/blob/master/docs/1.Getting-Started/2.the-only-features-you-need-to-start.md) · [DB 버전 안내](https://github.com/logseq/docs/blob/master/db-version.md)
- **Tana Outliner**는 모바일에서 텍스트·음성을 캡처하고, 선택한 `Supertag`의 필드를 AI로 채울 수 있다. `회의`처럼 정해 둔 분류에 날짜나 참석자 같은 속성을 붙이는 사례다. [모바일 캡처](https://outliner.tana.inc/learn/features/tana-mobile) · [Supertags](https://outliner.tana.inc/learn/features/supertags)
- **Mem**은 노트나 웹 클리핑을 캡처하고, 노트를 컬렉션에 추가한다. 내용에 맞는 컬렉션을 제안하거나, 선택한 노트에 일괄 자동 정리를 요청할 수 있다. [노트 편집기](https://help.mem.ai/features/editor) · [컬렉션 제안](https://get.mem.ai/blog/new-in-mem-suggested-collections) · [일괄 작업](https://help.mem.ai/features/bulk-actions)

### AI를 추가한다면

두 가지 후보가 있다. **LLM 분류**는 메모와 사용자 폴더의 이름·설명을 입력하고 등록된 폴더 ID 또는 `미분류`를 반환하게 한다. **임베딩 분류**는 메모를 수치 벡터로 변환한 뒤 폴더 설명 또는 그 폴더에 확정한 예시 메모와 유사도를 비교한다. 분류 결과를 검토하는 UI는 공통으로 쓸 수 있다. 로컬 추론은 모델 다운로드·기기 성능 비용을, 클라우드 추론은 메모 전송·네트워크·사용량 비용을 수반한다. [LLM 분류 예제](https://github.com/openai/openai-cookbook/blob/main/examples/Multiclass_classification_for_transactions.ipynb) · [임베딩 분류 예제](https://developers.openai.com/cookbook/examples/zero-shot_classification_with_embeddings)

첫 실험에서는 AI를 제안에만 쓴다. 후보가 비슷하거나 예시가 부족하면 `Inbox`에 둔다. 사용자 수정 이력을 모아 한국어 한 줄 메모, 복합 주제, 고유명사로 평가하고 **후보 수락률, 잘못 보낸 비율, 보류 비율**을 함께 본다. 유사도 점수는 그 자체로 분류 확률로 해석하지 않는다. 클라우드 제안을 켜더라도 메모 저장 자체는 오프라인에서 가능하게 유지한다.

## C. Hack_app에서 구현할 범위

### PWA가 다룰 수 있는 로컬 파일

**앱 내부 저장.** IndexedDB는 메모와 폴더를 관리하는 기본 저장소로 쓸 수 있다. 파일 형태의 앱 내부 저장이 필요하면 OPFS도 사용할 수 있다. OPFS는 웹사이트 출처 전용 저장 공간이라 파일 탐색기에서 쓰는 사용자의 다운로드 폴더나 볼트 경로에 해당하지 않는다. 브라우저 저장소는 사용자가 사이트 데이터를 지우면 사라질 수 있으므로, 내보내기는 별도 제공한다. [OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system) · [브라우저 저장량과 데이터 제거](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

**사용자가 직접 고른 외부 폴더.** `showDirectoryPicker()`는 보안 컨텍스트(배포 환경에서는 HTTPS)와 사용자 동작이 필요하다. 데스크톱 Chrome·Edge에서 지원하며, MDN 호환성 데이터에는 Android Chrome 132부터 지원으로 표시된다. Safari(iOS 포함)와 Firefox에는 이 선택기가 없다. Chrome은 사용자가 허용한 접근 권한을 다음 방문에도 유지하는 옵션을 제공한다. 저장해 둔 핸들로 작업할 때는 유효성과 읽기·쓰기 권한을 다시 확인하고, 선택 취소·권한 거부·브라우저가 차단한 경로를 처리해야 한다. Android에서 선택 가능한 저장소 위치와 재실행 후 권한은 실기기 검증이 필요하다. 지원 환경은 실행 시 API 유무로 확인하고, 다른 환경에는 다운로드와 파일 가져오기를 제공한다. `webkitdirectory` 폴더 입력은 읽기용 가져오기에 활용할 수 있다. [MDN 선택기](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) · [브라우저 호환성 원본](https://github.com/mdn/browser-compat-data/blob/main/api/Window.json) · [Chrome 권한 유지](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api) · [폴더 입력](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/webkitdirectory)

**실제 이동과 상시 감시.** 선택한 외부 폴더에서 열거·읽기와 권한이 주어진 파일 쓰기는 가능하다. Chrome 문서에서 `move()`는 OPFS 안의 파일과 달리 외부 파일에서 플래그가 필요하며 디렉터리 이동은 지원하지 않는다고 설명한다. 복사 후 원본을 삭제하는 방법은 두 작업 사이에 실패할 수 있고 원자적 이동을 보장하지 않는다. `FileSystemObserver`는 일부 브라우저의 실험적 API다. PWA 설치나 권한 유지 기능만으로 앱이 종료된 뒤 Windows 폴더를 계속 감시하는 동작을 제공할 수 없다. [Chrome 파일 API와 이동 제약](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) · [MDN FileSystemObserver](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemObserver)

### 데스크톱 전환 기준

메모 입력·분류·내보내기와 사용자가 연 폴더의 읽기 전용 분석은 PWA로 시작할 수 있다. Windows에서 다운로드 감시와 이동이 실제 요구가 되면, 먼저 사용자가 직접 실행하는 **Node 또는 Python CLI**로 작은 폴더의 미리보기·승인·되돌리기를 검증한다. Node는 `fs.watch`를 사용해 기존 TypeScript 규칙 평가 코드를 공유하기 좋다. Python은 `watchdog`와 파일 내용 추출 도구를 쓰는 흐름에 적합하다. 어느 쪽이든 감시 이벤트를 변경 신호로만 사용하고, 다시 열거해 중복 이벤트와 처리 중인 다운로드를 확인한다. [Node 파일 감시 문서](https://nodejs.org/api/fs.html#fswatchfilename-options-listener) · [Python watchdog](https://github.com/gorakhargosh/watchdog)

설치형 GUI가 필요해지면 **Tauri**로 React 화면을 재사용하는 선택이 가능하다. Tauri 파일 플러그인은 이동·이름 변경과 감시 API를 제공하며, 파일 접근 범위와 명령 권한을 설정해야 한다. 창을 닫은 뒤에도 동작하려면 트레이나 백그라운드 프로세스의 생명주기, 자동 시작 설정, 중지 방법을 별도로 마련해야 한다. 이 배포 작업은 메모 MVP와 독립적으로 결정할 수 있다. [Tauri 파일 플러그인](https://v2.tauri.app/plugin/file-system/) · [Tauri API](https://v2.tauri.app/reference/javascript/fs/)

### 메모 모듈 설계에 미치는 영향

**지금 정할 것.** Dexie의 메모 레코드를 원본으로 두고 본문을 UTF-8 Markdown 문자열로 보존한다. 최소 데이터는 `Note(id, title, bodyMarkdown, createdAt, updatedAt, folderId, tags)`와 `Folder(id, name)`이다. 제목·파일명·표시 경로가 바뀌어도 ID는 유지한다. `folderId`가 비어 있으면 `Inbox`로 보여 주고, `tags`는 여러 주제를 찾는 데 사용한다. 폴더 이름과 OS 경로를 독립시키면 분류·이름 변경을 DB에서 처리하면서 내보낼 때만 경로를 계산할 수 있다. 사용자 지정 폴더가 사라진 경우는 `Inbox`로 처리한다.

**분류 구조.** 먼저 메모를 저장한 뒤 로컬 규칙이 입력 태그나 명시적 접두어에 맞는 폴더 ID와 근거를 계산한다. 사용자가 직접 고른 폴더가 있으면 우선한다. 규칙에는 조건, 순서, 대상 폴더 ID를 둔다. 여러 조건이 맞으면 우선순위를 따르고, 같은 우선순위로 다른 폴더가 나오면 `Inbox`에서 선택하게 한다. 자동 분류와 사용자의 수동 수정 상태를 기록해 재실행이 수동 결정을 덮지 않게 한다. 자동 분류와 이전 폴더 기록은 하나의 DB 트랜잭션에서 갱신하고, 분류 실행 중 메모가 편집됐으면 이전 결과를 폐기한다. Vitest로 오프라인 저장, 충돌, 사라진 폴더, 수동 수정 보호와 되돌리기를 확인할 수 있다. [Dexie 트랜잭션](https://dexie.org/docs/Dexie/Dexie.transaction())

**Obsidian 호환 범위.** 한 메모당 UTF-8 `.md` 하나를 내보내고, YAML frontmatter로 `id`, `created`, `updated`, `tags`를 보존한다. 브라우저 기본 경로는 개별 다운로드다. 폴더 구조가 필요한 묶음은 ZIP에 상대 경로를 넣을 수 있다. 이름은 Windows 예약 이름과 금지 문자를 처리하고 충돌 시 안정적인 ID를 붙인다. 일반 Markdown 편집기에서 열리고 Obsidian 볼트 폴더에도 넣을 수 있다. YAML 직렬화, 파일명 충돌, 내보낸 파일의 버전 관리 비용이 생긴다. 저장소를 처음부터 양방향 파일 동기화로 잡으면 외부에서 바꾼 이름과 본문, 중복 가져오기, 첨부와 링크 갱신, 오프라인 충돌 처리까지 범위가 넓어진다. 따라서 첫 버전은 내보내기로 호환성을 확보한다. [Obsidian Markdown 가져오기](https://obsidian.md/help/import/markdown) · [속성 규칙](https://obsidian.md/help/properties) · [Windows 파일명 규칙](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file)

**나중에 정할 것.** 규칙 편집 UI의 세부 형태, 임베딩과 LLM 중 선택, 볼트에 직접 쓰기, 양방향 동기화, 첨부파일과 `[[링크]]`의 편집 지원은 나중에 정할 수 있다. 후속 구현 전에 폰에서 메모를 네트워크 없이 쓰고 다시 열었을 때 본문이 남는지, 규칙이 맞지 않아도 메모가 `Inbox`에 있는지, 분류를 되돌릴 수 있는지, 내보낸 파일이 Obsidian에서 열리고 태그가 읽히는지를 확인한다.

## 확인하지 못한 항목

도구와 플러그인을 직접 설치하지 않았다. DropIt의 최신 Windows 실동작, LlamaFS의 완전 로컬 실행·Windows 배포판, Local-File-Organizer의 현행 Windows 모델 설치와 링크 생성, 규칙 도구의 미확인 복구 기능, 사용자 기기별 폴더 선택 범위와 접근 권한 유지 여부는 문서 근거 이상으로 검증하지 못했다. 제품의 릴리스와 커밋 날짜는 확인 시점의 공개 활동을 나타낸다. 한국어 실사용 메모에서의 분류 성능도 별도 평가가 필요하다.
