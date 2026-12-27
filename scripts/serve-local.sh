#!/usr/bin/env bash
# 빌드 결과를 .serve/에 두고 127.0.0.1:4173으로 띄운다. --build면 다시 빌드한다.
cd "$(dirname "$(readlink -f "$0")")/.." || exit 1
command -v node >/dev/null || . "$HOME/.nvm/nvm.sh"
set -e

url=http://127.0.0.1:4173/
log=.serve.log
vite=node_modules/vite/bin/vite.js

case "${1-}" in
  '' | --build) ;;
  *) echo "사용법: $0 [--build]" >&2; exit 2 ;;
esac

is_ours() {
  [[ $(curl -s --noproxy '*' --max-time 2 "$url") == *'<title>Hack_app</title>'* ]]
}

# 임시 폴더에 빌드한 뒤 바꿔치기해서, 실패해도 기존 .serve/가 남는다.
build() {
  node node_modules/typescript/bin/tsc --noEmit
  rm -rf .serve.tmp .serve.old
  node "$vite" build --outDir .serve.tmp
  if [[ -d .serve ]]; then mv .serve .serve.old; fi
  mv .serve.tmp .serve
  rm -rf .serve.old
}

if [[ ${1-} == --build || (! -f .serve/index.html && ! $(ss -Hltn 'sport = :4173') ) ]]; then
  build
fi

if is_ours; then
  echo "이미 떠 있습니다: $url"
  exit 0
fi
if [[ $(ss -Hltn 'sport = :4173') ]]; then
  echo "4173 포트를 다른 프로그램이 쓰고 있습니다. 끄지 않고 종료합니다." >&2
  exit 1
fi

setsid nohup node "$vite" preview --outDir .serve --host 127.0.0.1 --port 4173 --strictPort \
  </dev/null >"$log" 2>&1 &
pid=$!

for _ in {1..20}; do
  if is_ours; then
    echo "서버를 띄웠습니다: $url (로그: $PWD/$log)"
    exit 0
  fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 0.5
done

kill "$pid" 2>/dev/null || true
echo "서버가 응답하지 않습니다. 로그: $PWD/$log" >&2
tail -n 20 "$log" >&2
exit 1
