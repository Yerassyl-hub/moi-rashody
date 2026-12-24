# The steps of the trial. Each part is done once; a new push with other parts goes on from where the simulator stands.
todo() { local f; for f in "$@"; do ls -d $P/out/*-"$f" > /dev/null 2>&1 || part "$f" || return; done; }
BANK=kz.yera.bank
bank() { limit 40 env SIMCTL_CHILD_MODE="${1:-open}" xcrun simctl launch --terminate-running-process "$ID" $BANK; }
base() { python3 db.py "$(find "$DATA" -name Shortcuts.sqlite | head -1)" 9000 > "$P/new/$1.txt" 2>&1; }
came() { tail -n +$((${1:-0} + 1)) $P/requests.txt | cut -c1-1500; }
lines() { wc -l < $P/requests.txt; }
storage() { local m; for m in "$DATA"/Containers/Shared/AppGroup/*/.com.apple.mobile_container_manager.metadata.plist; do [ "$(plutil -extract MCMMetadataIdentifier raw "$m")" = group.com.apple.FileProvider.LocalStorage ] && echo "$(dirname "$m")/File Provider Storage"; done; }
sheet() {   # sheet <file.shortcut> <name>: the import sheet of a file, opened as «Файлы» would do it
  local g; g=$(storage); mkdir -p "$g"; cp "$1" "$g/$2.shortcut"; limit 20 xcrun simctl openurl "$ID" "file://$(python3 -c 'import sys, urllib.parse as u; print(u.quote(sys.argv[1]))' "$g/$2.shortcut")"; sleep 5
}
fresh() {   # a new simulator: the stand-in, «Файлы» (its folder is used for the import) and the first page of «Команды»
  bank open; T=900 steps <<S
app $BANK
patience 60
see Оплатить
S
  limit 30 xcrun simctl launch "$ID" com.apple.DocumentsApp; sleep 12; shot f0; limit 30 xcrun simctl launch "$ID" com.apple.shortcuts; T=900 steps <<S
app com.apple.shortcuts
patience 40
tap Продолжить | Continue
wait 3
snap f1
home
S
}
signs() { local f; for f in hand trig ghost store; do sign commands/$f.plist $f $f; done; }
kinds() {   # what kind of file does Shortcuts say it takes, and by which MIME type?
  local r; r=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys; print([x["bundlePath"] for x in json.load(sys.stdin)["runtimes"] if x.get("isAvailable") and "iOS-27" in x["identifier"]][-1])')/Contents/Resources/RuntimeRoot
  python3 - "$r/Applications/Shortcuts.app/Info.plist" <<'Q'
import plistlib, sys
d = plistlib.load(open(sys.argv[1], 'rb'))
for k in ('CFBundleDocumentTypes', 'UTExportedTypeDeclarations', 'UTImportedTypeDeclarations', 'CFBundleURLTypes', 'LSApplicationQueriesSchemes'): print(k, d.get(k))
Q
}
take() {   # take <file> <name> <pictures>: the import, step by step as it is
  sheet "$P/file/$1.shortcut" "$2"; T=300 steps <<S
app com.apple.shortcuts
patience 15
wait 2
snap $3-0
ls
S
}
trig1() { take trig Trig t; }
ghost1() { T=100 steps <<S
app com.apple.shortcuts
patience 3
try Закрыть | отменить
wait 1
snap g-9
S
  take ghost Ghost g; }
again() { kill $server 2>/dev/null; sleep 1; python3 server.py $P/requests.txt $P/file $P/new > $P/server.txt 2>&1 & server=$!; cp share.html $P/file/; sleep 1; }
web1() {   # may a page hand the command over without a download? The share sheet, then three MIME types
  again; go 'http://localhost:8899/file/share.html' 6; T=600 steps <<S
app com.apple.mobilesafari
patience 12
try Продолжить | Continue
wait 1
snap w0
tap Give it
wait 3
snap w1
ls
S
}
web2() { T=600 steps <<S
app com.apple.mobilesafari
patience 6
try Закрыть | отменить | Отменить
wait 1
tap Type one
wait 3
snap w2
try отменить | Отменить | Не загружать
wait 1
tap Type two
wait 3
snap w3
try отменить | Отменить | Не загружать
wait 1
tap Type three
wait 3
snap w4
S
}
todo fresh signs kinds trig1 ghost1 web1 web2
