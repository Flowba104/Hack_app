# Hack_app

폰 브라우저에서 쓰는 개인용 앱입니다. 지금은 메모, 영어 단어 복습, 백업 모듈이 있습니다.

## 실행

Node.js가 필요합니다. Node 24에서 확인했습니다.

```bash
npm install
npm run dev
```

PC에서는 <http://localhost:5173>을 엽니다.

## 폰에서 쓰기 (HTTPS)

설치와 오프라인 사용까지 하려면 Tailscale로 엽니다. 방법과 폰 확인 목록은 [docs/phone.md](docs/phone.md)에 있습니다.

## 같은 Wi-Fi에서 개발 화면 열기

폰과 PC를 같은 Wi-Fi에 연결하고 `npm run dev`를 켜 둡니다.

### WSL2에서 실행할 때 (Windows)

WSL은 기본 설정(NAT)에서 폰이 바로 접속할 수 없어 Windows가 포트를 넘겨줘야 합니다. Windows에서 **PowerShell을 관리자 권한으로** 열고 실행합니다.

```powershell
$wslIp = (wsl hostname -I).Trim().Split(' ')[0]
netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=5173 connectaddress=$wslIp connectport=5173
New-NetFirewallRule -DisplayName "Hack_app dev" -Direction Inbound -Protocol TCP -LocalPort 5173 -Profile Private -Action Allow
```

그다음 PC의 Wi-Fi 주소를 확인합니다. 결과의 `IPv4 주소`입니다. `npm run dev`가 보여주는 `172.x.x.x`는 WSL 내부 주소라 폰에서 열리지 않습니다.

```powershell
ipconfig
```

폰 브라우저에서 `http://<IPv4 주소>:5173`을 엽니다. 예: `http://192.168.0.10:5173`

- PC를 다시 켜면 WSL 주소가 바뀔 수 있습니다. 접속이 안 되면 위의 첫 두 줄을 다시 실행합니다.
- 열리지 않으면 Windows의 Wi-Fi 네트워크 프로필이 "개인"인지, `npm run dev`가 5173 포트를 쓰는지 확인합니다.
- 더 이상 필요 없으면 관리자 PowerShell에서 되돌립니다.

```powershell
netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=5173
Remove-NetFirewallRule -DisplayName "Hack_app dev"
```

### macOS, Linux에서 실행할 때

`npm run dev`가 보여주는 `Network` 주소를 폰에서 엽니다.

## 알아둘 점

- 메모와 단어는 **접속한 브라우저 안에만** 저장됩니다. 폰과 PC가 서로 동기화되지 않고, 브라우저의 사이트 데이터를 지우면 함께 사라집니다. 가끔 홈의 "백업"에서 파일로 저장해 두세요.
- 저장 공간은 주소별로 나뉩니다. PC의 IP가 바뀌어 다른 주소로 열면 이전 메모와 단어가 보이지 않습니다. 원래 주소로 열면 다시 보이고, 백업 파일로 새 주소에 옮길 수도 있습니다. 공유기에서 PC의 IP를 고정해 두는 편이 좋습니다.
- `http://` 주소로 열면 앱 설치와 오프라인 사용이 되지 않습니다. [Tailscale HTTPS 주소](docs/phone.md)로 열면 됩니다.

## 개발

```bash
npm test         # 테스트
npm run build    # 타입 검사와 배포용 빌드
npm run preview  # 빌드 결과 확인
```

- `src/App.tsx`: 홈 화면과 모듈 목록
- `src/db.ts`: 브라우저 저장소(IndexedDB) 구조
- `src/modules/`: 모듈별 화면
- `scripts/serve-local.sh`: 빌드 결과를 127.0.0.1:4173에 띄우기
- `docs/research/`: 조사 문서
- `AGENTS.md`: 작업 규칙, `docs/TOOLS.md`: 에이전트용 도구
