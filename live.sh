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
ADD='Добавить быструю команду | Добавить команду | Добавить | Add Shortcut | Add'
trig2() {   # adds it, and looks at what Apple keeps
  T=400 steps <<S
app com.apple.shortcuts
patience 4
tap $ADD | Настроить быструю команду | Set Up Shortcut
wait 3
snap t-1
ls
try $ADD
wait 3
snap t-2
ls
S
  base trig; grep -iE 'trigger' $P/new/trig.txt | cut -c1-1500 | head -40
}
ADDR='http%3A%2F%2Flocalhost%3A8899%2Fpay%3Fto%3D'$(printf 'Ab_-9%.0s' 1 2 3 4 5 6 7 8 9 10 11 12)
YES='Always Allow | Разрешить всегда | Разрешать всегда | Всегда разрешать | Allow | Разрешить | Разрешать'
whole1() {   # the command as it goes out: its sheet and its editor
  sign commands/whole.plist Whole whole; T=100 steps <<S
app com.apple.shortcuts
patience 3
try Закрыть | отменить | Отменить
wait 1
snap h-9
S
  take whole Whole h; T=400 steps <<S
app com.apple.shortcuts
patience 4
tap $ADD | Настроить быструю команду | Set Up Shortcut
wait 3
snap h-1
ls
S
}
connect() {   # connect <pictures>: what «Подключить» does; every question is answered with yes, and each is in a picture
  local a i; a=$(lines); go "shortcuts://run-shortcut?name=Both&input=text&text=$ADDR" 5
  for i in 1 2 3 4 5 6; do
    T=100 steps <<S
app com.apple.springboard
snap $1-$i
try $YES
app com.apple.shortcuts
try $YES
wait 2
front
S
  done
  came "$a"
}
whole2() { bank open; connect k; }
use() { cp commands/*.shortcut $P/file/; ls -la $P/file | cut -c20-; }      # signed in a browser, the triggers are still inside
clean() {   # clean <picture>: no alert and no sheet left
  T=150 steps <<S
app com.apple.shortcuts
patience 2
try ОК | OK
try Отменить
wait 1
snap $1
S
}
out() { T=600 steps <<S
app com.apple.shortcuts
xy 0.094 0.096
wait 2
snap $1
S
}   # out of the editor: with two hundred blocks behind it every search takes a minute
take() {   # take <file> <name> <pictures>: the import, step by step as it is
  sheet "$P/file/$1.shortcut" "$2"; T=600 steps <<S
app com.apple.shortcuts
patience 15
see Добавить | Настроить быструю команду | ОК
snap $3-0
S
}
put() {   # put <pictures>: adds what the sheet shows; the editor comes a moment later
  T=600 steps <<S
app com.apple.shortcuts
patience 5
tap Добавить | Настроить быструю команду | Set Up Shortcut | Add Shortcut
wait 5
snap $1-1
S
}
one1() { out o-8; clean o-9; take trig Trig o; put o; }
one2() { T=600 steps <<S
app com.apple.shortcuts
ls
switch
S
  base trig; grep -iE 'trigger' $P/new/trig.txt | cut -c1-1500 | head -40; }
two1() { out g-8; take ghost Ghost g; put g; }
both1() { out b-8; take whole Both b; put b; }
both2() { bank open; connect k; }
flip1() {   # is the grey line «Автоматизация выключена» itself a button?
  T=600 steps <<S
app com.apple.shortcuts
patience 6
tap Автоматизация выключена
wait 1.5
snap p-0
ls
switch
S
}
flip2() {   # the round arrow of the first trigger
  go 'shortcuts://open-shortcut?name=Trig' 4; T=600 steps <<S
app com.apple.shortcuts
snap q-0
xy 0.761 0.546
wait 1.5
snap q-1
switch
ls
S
}
lib1() {   # «Медиатека», «Автоматизация»: one switch for a command with two triggers, or two?
  out l-0; out l-1; T=600 steps <<S
app com.apple.shortcuts
ls
patience 5
tap Автоматизация | Автоматизации
wait 1.5
snap l-2
switch
ls
S
}
flip3() {   # switches both on
  go 'shortcuts://open-shortcut?name=Trig' 4; T=600 steps <<S
app com.apple.shortcuts
snap r-0
switch
xy 0.761 0.546
wait 1.2
switch 0
wait 1.2
snap r-1
switch
ls
S
  base trig; grep -iE 'trigger' $P/new/trig.txt | grep -v ZDATA | head -20; }
flip4() {   # the switch sits at the right end of the row
  go 'shortcuts://open-shortcut?name=Trig' 4; T=600 steps <<S
app com.apple.shortcuts
xy 0.761 0.546
wait 1.2
xy 0.876 0.654
wait 1.5
snap s-0
switch
ls
xy 0.761 0.546
wait 1.2
snap s-1
ls
S
  base trig; grep -iE 'trigger' $P/new/trig.txt | grep -v ZDATA | head -30; }
stand() {   # the stand-in did not start in this session: is it there at all?
  xcrun simctl listapps "$ID" | plutil -convert json -o - - 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin); print([k for k in d if "yera" in k])'
  ls -d /tmp/dd/Build/Products/*/Bank.app; tail -5 $P/build.txt | cut -c1-300
  limit 170 xcrun simctl install "$ID" "$(ls -d /tmp/dd/Build/Products/*/Bank.app | head -1)"; echo "install $?"
  bank open; sleep 3; shot n-0; xcrun simctl spawn "$ID" launchctl list | grep -i yera
  T=150 steps <<S
app $BANK
patience 10
see Оплатить
front
S
}
hub() {   # hub <file> <name>: HubSign, good enough for a command without triggers
  local r; python3 -c "import json, sys; print(json.dumps({'shortcutName': sys.argv[2], 'shortcut': open(sys.argv[1]).read()}))" commands/$1.plist "$2" > $P/ask.json
  for _ in 1 2 3; do r=$(curl -sS -m 60 -o "$P/file/$1.shortcut" -w '%{http_code} %{size_download}' -H 'Content-Type: application/json' --data-binary "@$P/ask.json" https://hubsign.routinehub.services/sign); [ "${r%% *}" = 200 ] && break; sleep 5; done; echo "hub $1 $r"
}
rounds() {   # rounds <pictures> <n>: looks at the screen and says yes to whatever is asked
  local i; for i in $(seq $2); do T=100 steps <<S
app com.apple.springboard
snap $1-$i
try $YES
wait 1
front
S
  done
}
con2() { local a; a=$(lines); go "shortcuts://run-shortcut?name=Both&input=text&text=$ADDR" 4; rounds c 6; came "$a"; }
raw1() { hub raw Raw; out r-8; take raw Raw r; put r; }
raw2() { local a; a=$(lines); go "shortcuts://run-shortcut?name=Raw" 3; rounds v 2; bank open; sleep 3; rounds w 3; home; came "$a" | cut -c1-900; }
home() { T=50 steps <<S
app com.apple.springboard
home
S
}
raw3() {   # the command itself opens the bank: does it go on, and does it run twice at once? The second start comes while the first is still busy
  local a; a=$(lines); go "shortcuts://run-shortcut?name=Raw&input=text&text=open" 3; rounds x 3; go "shortcuts://run-shortcut?name=Raw&input=text&text=open" 2; rounds y 4; came "$a" | sed 's/BackgroundShortcutRunner[^"]*/B/' | cut -c1-420; base raw; }
times() { grep '"/raw' $P/requests.txt | python3 -c 'import json,sys
for l in sys.stdin:
    d=json.loads(l); b=json.loads(d["b"]); print(d["t"], b.get("n"), repr(b.get("text",""))[:60])' | tail -n ${1:-60}; }
raw4() {   # the same without a walker in the way: one start, 25 s, then a second start while the first is still looking, 25 s
  date +%T; times 40; echo; limit 20 xcrun simctl terminate "$ID" $BANK; sleep 20; date +%T
  go "shortcuts://run-shortcut?name=Raw&input=text&text=open" 25; shot z-1; date +%T; go "shortcuts://run-shortcut?name=Raw&input=text&text=open" 25; shot z-2; date +%T; times 60; }
new1() { hub two Two; out n-8; take two Two n; put n; }      # the command that sends from one single place
new2() {   # «Подключить», as a person does it: the only question should come over the bank
  local a; a=$(lines); limit 20 xcrun simctl terminate "$ID" $BANK; date +%T; go "shortcuts://run-shortcut?name=Two&input=text&text=$ADDR" 12; shot m-0; date +%T; rounds m 4; date +%T; came "$a"; base two; }
words1() { local r; r=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys; print([x["bundlePath"] for x in json.load(sys.stdin)["runtimes"] if x.get("isAvailable") and "iOS-27" in x["identifier"]][-1])')/Contents/Resources/RuntimeRoot
  python3 ru.py "$r" "always allow" "allow once" "to send" "to connect" "potentially other" "previously this" "automation is off" "turn on" "confirm before" "run immediately" "add shortcut" "already" "replace" "want to open" "running your automation" "automation toggle" "when locked" "could not be opened" "couldn’t find shortcut" "enable" ; }
texts1() { grep '"/raw' $P/requests.txt | python3 -c 'import json,sys
for l in sys.stdin:
    d=json.loads(l); b=json.loads(d["b"]); print(d["t"], b.get("n"), repr(b.get("text","")))' | tail -n 12; }
build1() {   # the stand-in with many labels
  xcodebuild build -quiet -project Probe.xcodeproj -target Bank -configuration Debug -sdk iphonesimulator CODE_SIGNING_ALLOWED=YES SYMROOT=/tmp/dd2 2>&1 | tail -15
  limit 120 xcrun simctl install "$ID" /tmp/dd2/Debug-iphonesimulator/Bank.app; echo "install $?"; bank rows80; sleep 4; shot i-0
}
sums() { python3 - "$1" $P/requests.txt <<'Q'
import json, sys
for l in open(sys.argv[2], encoding='utf8').read().split('\n')[int(sys.argv[1]):]:
    if not l: continue
    d = json.loads(l); b = json.loads(d['b']) if d['b'].startswith('{') else {}; t = b.get('text', '')
    print(d['t'], d['p'][:12], b.get('n', ''), len(t.split('\n')), 'lines', repr(t[:50]), '…', repr(t[-30:]))
Q
}
ask() {   # ask <pictures> <n>: a picture, and yes to Apple's question if there is one
  local i; for i in $(seq $2); do T=60 steps <<S
app com.apple.springboard
snap $1-$i
try $YES
wait 1
S
  done
}
many1() {   # many items on one screen: a limit, a second question?
  local a; a=$(lines); go "shortcuts://run-shortcut?name=Raw" 2; limit 20 xcrun simctl launch "$ID" $BANK; date +%T; ask i 9; date +%T; sums "$a"; base many; }

many2() {   # the same without a walker in the way
  local a i; a=$(lines); shot j-0; for i in 1 2 3; do sleep 9; shot j-$i; done; sums "$a"; ask k 2; for i in 4 5 6; do sleep 8; shot j-$i; done; sums "$a"; base many; grep -o "'count': [0-9]*" $P/new/many.txt | tr '\n' ' '; }
eye1() { use; out e-8; take eye Eye e; put e; out e-9; }
eye2() {   # «Подключить» with a cold bank: one question, over the bank
  local a; a=$(lines); limit 20 xcrun simctl terminate "$ID" $BANK; date +%T; go "shortcuts://run-shortcut?name=Eye&input=text&text=$ADDR" 6; shot d-0; sleep 8; shot d-1; date +%T; ask d2 3; date +%T; came "$a"; base eye; grep -A3 -B12 "'ActionUUID'" $P/new/eye.txt | grep -o "'Name': '[^']*'\|'count': [0-9]*\|ActionUUID.*" | tr '\n' ' '; }

allowed() { base $1; grep -A3 -B12 "'ActionUUID'" $P/new/$1.txt | grep -o "'Name': '[^']*'\|'count': [0-9]*\|ActionUUID.*" | tr '\n' ' '; echo; }
eye3() { local a; a=0; sleep 14; shot x-0; ask x 3; date +%T; came "$a" | tail -3 | cut -c1-600; allowed eye; }
eye4() {   # the bank is open already, and its opening starts the watcher: «#каспи да» without a question
  local a; a=$(lines); go "shortcuts://run-shortcut?name=Eye&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK; date +%T; sleep 12; shot y-0; sleep 12; shot y-1; date +%T; came "$a" | cut -c1-600; }
eye5() {   # a payment while it looks on
  local a; a=$(lines); T=200 steps <<S
app $BANK
patience 5
tap Оплатить
S
  date +%T; sleep 9; shot z-0; sleep 9; shot z-1; came "$a" | cut -c1-900; }
eye6() {   # two more of them, one after another
  local a i; a=$(lines); for i in 1 2; do T=200 steps <<S
app $BANK
patience 5
tap Назад
wait 14
tap Оплатить
wait 14
S
  shot w-$i; date +%T; done; came "$a" | cut -c1-900; allowed eye; }
eye7() { home; sleep 30; shot h-0; allowed end; grep "ZOUTCOME\|ZDATE =" $P/new/end.txt | tail -4; }

pics() {   # pics <pictures> <n> <seconds>: pictures only, nobody else asks the simulator for its screen
  local i; for i in $(seq $2); do sleep $3; shot $1-$i; done; }
one3() {   # the new edition under a name of its own, «Подключить» with a cold bank
  local a; use > /dev/null; out e-8; take eye Third e; put e; out e-9; a=$(lines); limit 20 xcrun simctl terminate "$ID" $BANK; date +%T; go "shortcuts://run-shortcut?name=Third&input=text&text=$ADDR" 2; pics c 5 9; ask d 2; date +%T; came "$a"; allowed one; }
watch3() {   # the bank is open already: the watcher tells about it; then a payment, then two more in the same run
  local a; a=$(lines); go "shortcuts://run-shortcut?name=Third&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK; date +%T; pics f 3 8; came "$a" | cut -c1-500; }
pay3() { local a; a=$(lines); T=200 steps <<S
app $BANK
patience 5
tap Оплатить
S
  date +%T; pics g 2 10; came "$a" | cut -c1-900; }
more3() { local a i; a=$(lines); for i in 1 2; do T=60 steps <<S
app $BANK
patience 5
tap Назад
S
  sleep 14; T=60 steps <<S
app $BANK
patience 5
tap Оплатить
S
  sleep 14; shot k-$i; date +%T; done; came "$a" | cut -c1-900; allowed more; }

rest() { limit 20 xcrun simctl terminate "$ID" com.apple.shortcuts; pkill -9 -f 'RuntimeRoot.*(siriactionsd|BackgroundShortcutRunner|WorkflowKit)'; sleep 1; }
swap() { rest; python3 swap.py "$(find "$DATA" -name Shortcuts.sqlite | head -1)" "$1" "$2"; rest; sleep 3; }   # swap <command> <file.plist>
swap1() { ps ax -o command | grep -i "RuntimeRoot.*\(siriaction\|shortcut\|workflow\)" | cut -c1-220; clean s-0; swap Eye commands/eye.plist; base swapped; grep -c "" $P/new/swapped.txt; }
meet() {   # meet <command> <pictures>: «Подключить» with a cold bank
  local a; a=$(lines); limit 20 xcrun simctl terminate "$ID" $BANK; date +%T; go "shortcuts://run-shortcut?name=$1&input=text&text=$ADDR" 2; pics $2 5 9; came "$a"; ask $2-q 2; pics $2-r 3 9; date +%T; came "$a"; allowed $2; }
look() {   # look <command> <pictures>: the bank is open already, its opening starts the watcher
  local a; a=$(lines); go "shortcuts://run-shortcut?name=$1&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK; date +%T; pics $2 3 8; came "$a" | cut -c1-500; }
pays() {   # pays <pictures> <n>: so many payments one after another, nobody answers any question
  local a i; a=$(lines); for i in $(seq $2); do T=60 steps <<S
app $BANK
patience 5
tap Оплатить
S
  date +%T; sleep 14; shot $1-$i; [ $i = $2 ] && continue; T=60 steps <<S
app $BANK
patience 5
tap Назад
S
  sleep 12; done; came "$a" | cut -c1-900; allowed $1; }
one4() { meet Eye c; }
watch4() { look Eye f; }
pay4() { pays g 1; }
more4() { T=60 steps <<S
app $BANK
patience 5
tap Назад
S
  sleep 10; pays k 2; }

swap2() { limit 20 xcrun simctl terminate "$ID" $BANK; clean s-0; swap Eye commands/eye.plist; }
hello() {   # hello <command> <pictures> <seconds>: «Подключить», and the question answered once it is there
  local a; a=$(lines); date +%T; go "shortcuts://run-shortcut?name=$1&input=text&text=$ADDR" 2; sleep $3; shot $2-0; ask $2 3; date +%T; came "$a"; sleep 5; came "$a"; allowed $2; }
one5() { hello Eye c 105; }      # nine looks of nine lines take about a hundred seconds here
watch5() { look Eye f; }
pay5() { pays g 1; }
more5() { T=60 steps <<S
app $BANK
patience 5
tap Назад
S
  sleep 10; pays k 2; }
big1() {   # a screen of 89 items at each of five looks, 445 in one message: does Apple let so much through?
  swap2; bank rows80; sleep 4; hello Eye b 150; }
big2() { look Eye e; pays m 1; }

own1() {   # does Apple's own tool sign here, without anybody's account?
  local m; sw_vers; for m in anyone people-who-know-me; do limit 50 shortcuts sign --mode $m --input commands/eye.plist --output "$P/file/own-$m.shortcut" 2>&1 | grep -v "^$" | head -5; ls -la "$P/file/own-$m.shortcut"; done
  python3 unpack.py "$P/file/own-anyone.shortcut" | cut -c1-600; }

eyes1() { use > /dev/null; take eye Eye e; put e; out e-9; }
# The first session (24 Dec, 14:17 to 15:30) did: one1 one2 flip1 flip2 lib1 two1 flip3 both1 both2 flip4 stand con2 raw1 raw2 raw3 raw4 texts1 new1 new2 words1 build1 many1 many2 eye1 eye2 eye3 eye4 eye5 eye6 eye7 swap1 one4 watch4
own2() {   # the same with a file as Shortcuts itself writes it: binary, .shortcut
  local m f=$P/own; mkdir -p $f; plutil -convert binary1 -o $f/eye.shortcut commands/eye.plist; ls -la $f; head -c 8 $f/eye.shortcut; echo
  for m in anyone people-who-know-me; do echo "-- $m"; limit 80 shortcuts sign --mode $m --input $f/eye.shortcut --output $f/$m.shortcut 2>&1 | grep -v "^$" | head -8; ls -la $f/$m.shortcut; done
  for m in anyone people-who-know-me; do [ -s $f/$m.shortcut ] && { head -c 4 $f/$m.shortcut; echo; python3 unpack.py $f/$m.shortcut $f/$m.plist | cut -c1-300; grep -c WFWorkflowTriggers $f/$m.plist; }; done
  log show --last 3m --predicate 'process == "shortcuts" OR process CONTAINS "siriactionsd"' --style compact 2>/dev/null | grep -i "sign\|account\|icloud\|error" | cut -c1-260 | tail -25; }

blue() {   # is Apple's question on the screen? Its lowest button is blue there. No walker, it slows the simulator down
  limit 15 xcrun simctl io "$ID" screenshot --type=bmp "$P/now.bmp" > /dev/null 2>&1; python3 - "$P/now.bmp" <<'Q'
import struct, sys
b = open(sys.argv[1], 'rb').read(); at, = struct.unpack('<I', b[10:14]); w, h = struct.unpack('<ii', b[18:26]); n = struct.unpack('<H', b[28:30])[0] // 8
k = w / 402; x, y = int(60 * k), int(642 * k); row = (w * n + 3) // 4 * 4; y = abs(h) - 1 - y if h > 0 else y; p = b[at + row * y + x * n:][:3]
sys.exit(not (p[0] > 200 and p[2] < 90))
Q
}
await() {   # await <lines before> <seconds> <picture>: until a message has come or Apple asks; says which and when, and says yes to the question
  local t=$SECONDS; while [ $((SECONDS - t)) -lt $2 ]; do
    [ "$(lines)" -gt "$1" ] && { echo "$(date +%T) came after $((SECONDS - t)) s, no question"; return; }
    blue && { echo "$(date +%T) QUESTION after $((SECONDS - t)) s"; shot $3; ask $3-a 1; t=$SECONDS; while [ $((SECONDS - t)) -lt 30 ]; do [ "$(lines)" -gt "$1" ] && { echo "$(date +%T) came after the yes"; return; }; sleep 1; done; echo "nothing came after the yes"; return; }
    sleep 3; done; echo "$(date +%T) nothing in $2 s"; shot $3; }
greet() {   # greet <command> <picture>: «Подключить»
  local a; a=$(lines); echo "$(date +%T) connect"; go "shortcuts://run-shortcut?name=$1&input=text&text=$ADDR" 2; await "$a" 420 $2; came "$a"; allowed $2; }
notice() {   # notice <command> <picture>: the opening of the bank starts the watcher
  local a; a=$(lines); echo "$(date +%T) opened"; go "shortcuts://run-shortcut?name=$1&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null; await "$a" 150 $2; came "$a" | cut -c1-300; }
press() { T=100 steps <<S
app $BANK
patience 8
tap $1
S
}
spend() {   # spend <pictures> <n>: payments one after another in one run of the watcher
  local a i; for i in $(seq $2); do a=$(lines); press Оплатить | cut -c1-60; echo "$(date +%T) paid $i"; await "$a" 90 $1-$i; came "$a" | cut -c1-420; press Назад > /dev/null; sleep 22; done; allowed $1; }
one6() { limit 20 xcrun simctl terminate "$ID" com.apple.shortcuts; swap2; greet Eye c; }
watch6() { sleep 5; notice Eye f; }
pay6() { sleep 12; spend g 4; }
again6() { home; sleep 60; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null; sleep 6; notice Eye h; sleep 12; spend i 2; }      # the next day: a new run, the bank stands where it was left
big3() { swap2; bank rows80; sleep 4; greet Eye b; }
big4() { sleep 5; notice Eye e; sleep 30; spend m 1; }

kept() {   # what Shortcuts holds of each command: its switches, permissions and stored values. kept [on <command>] turns its triggers on first
  python3 - "$(find "$DATA" -name Shortcuts.sqlite | head -1)" "$@" <<'Q'
import sqlite3, sys
db = sqlite3.connect(sys.argv[1], timeout=20)
names = lambda t: [c[1] for c in db.execute('pragma table_info(%s)' % t)]
def show(t):
    c = names(t); print('--', t)
    for r in db.execute('select * from %s' % t): print('  ', {k: v for k, v in zip(c, r) if v is not None and not isinstance(v, bytes) and k not in ('Z_ENT', 'Z_OPT')})
if len(sys.argv) > 3:
    on = [c for c in names('ZUNIFIEDTRIGGER') if 'ENABLEMENT' in c]; own = db.execute('select Z_PK, ZWORKFLOWID from ZSHORTCUT where ZNAME = ?', [sys.argv[3]]).fetchone(); print('switch', on, own)
    link = [c for c in names('ZUNIFIEDTRIGGER') if c in ('ZSHORTCUT', 'ZWORKFLOW', 'ZWORKFLOWID')]; print('link', link)
    for c in on: print(db.execute('update ZUNIFIEDTRIGGER set %s = 1 where %s in (?, ?)' % (c, link[0]), own).rowcount)
    db.commit()
for r in db.execute('select Z_PK, ZNAME, ZWORKFLOWID from ZSHORTCUT'): print('command', r)
show('ZUNIFIEDTRIGGER'); show('ZSTOREDVALUE'); show('ZSMARTPROMPTPERMISSION')
Q
}
twice1() {   # the same command once more under the same name: does Apple offer to replace it, and what is left of the switches, the permission and the address?
  kept | cut -c1-420; rest; kept on Eye | cut -c1-420; rest; sleep 3; take eye Eye t; put t; sleep 4; shot t-2; T=100 steps <<S
app com.apple.shortcuts
patience 6
ls
S
}

runs() {   # how the last runs have ended: 0 is still running
  python3 - "$(find "$DATA" -name Shortcuts.sqlite | head -1)" <<'Q'
import datetime, sqlite3, sys
db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True); c = [x[1] for x in db.execute('pragma table_info(ZSHORTCUTRUNEVENT)')]
for r in db.execute('select * from ZSHORTCUTRUNEVENT order by ZDATE desc limit 5'):
    d = {k: v for k, v in zip(c, r) if v is not None and not isinstance(v, bytes) and k not in ('Z_ENT', 'Z_OPT', 'ZIDENTIFIER')}
    d['ZDATE'] = (datetime.datetime(2001, 1, 1) + datetime.timedelta(seconds=d['ZDATE'])).strftime('%T'); print('  run', d)
Q
}
lock1() {   # does a run end when the bank is left, and what happens to it when the phone is locked while it looks on?
  home; echo "$(date +%T) left the bank"; runs; sleep 45; echo "$(date +%T)"; runs; bank open > /dev/null; sleep 5
  go "shortcuts://run-shortcut?name=Eye&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null; sleep 20; echo "$(date +%T) looks on"; runs
  T=60 steps <<S
lock
S
  shot u-0; echo "$(date +%T) locked"; sleep 40; shot u-1; runs
  T=60 steps <<S
lock
wait 2
app com.apple.springboard
swipe up
wait 2
S
  shot u-2; T=60 steps <<S
home
wait 1
S
  shot u-3; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null; sleep 5; shot u-4; echo "$(date +%T) unlocked"; runs; spend v 1; runs; }

twice2() {   # both switches on, then the same file once more and «Заменить»: are they still on, are the address and the permission still there?
  clean t-1; clean t-2; rest 2> /dev/null; kept on Eye | grep -A3 "^switch" | cut -c1-260; rest 2> /dev/null; sleep 3; go 'shortcuts://open-shortcut?name=Eye' 12; shot t-3; kept | grep -A2 TRIGGER | cut -c1-260; out t-4
  take eye Eye t5; put t5; T=100 steps <<S
app com.apple.shortcuts
patience 6
tap Заменить
S
  sleep 8; shot t-6; sleep 6; shot t-7; kept | cut -c1-260; }
end1() {   # does the watcher end when another app is opened, and on the home screen, where the name of the bank stands under its icon?
  local i; bank open > /dev/null; sleep 4; go "shortcuts://run-shortcut?name=Eye&input=text&text=$ADDR" 2; await "$(lines)" 200 z-0
  for i in com.apple.Preferences com.apple.springboard; do
    limit 20 xcrun simctl launch "$ID" $BANK > /dev/null; sleep 3; go "shortcuts://run-shortcut?name=Eye&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null; sleep 25
    if [ $i = com.apple.springboard ]; then home > /dev/null; else limit 20 xcrun simctl launch "$ID" $i > /dev/null; fi; echo "$(date +%T) now $i"; for _ in 1 2 3 4 5 6 7 8; do sleep 10; echo "$(date +%T) $(runs | head -1)"; runs | head -1 | grep -q "'ZOUTCOME': 0" || break; done; shot z-$i; done; }

kill7() {   # the start by Kaspi ends «Подключить» before it has answered: does the watcher answer for it, and are the payments after it not asked about?
  local a i; swap2; bank open > /dev/null; sleep 4; a=$(lines); echo "$(date +%T) connect"; go "shortcuts://run-shortcut?name=Eye&input=text&text=$ADDR" 2
  for i in $(seq 40); do kept | grep -q "Проба" && break; sleep 1; done; echo "$(date +%T) waiting for its start"; sleep 3; go "shortcuts://run-shortcut?name=Eye&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null
  echo "$(date +%T) opened"; runs | head -3; await "$a" 420 k7; came "$a" | cut -c1-300; allowed k7; sleep 8; spend p 3; }

last8() {   # the whole way with the signed file of the last edition: the import, «Подключить», the start by the bank, two payments
  use > /dev/null; take eye Last l8; put l8; out l8-9; limit 20 xcrun simctl terminate "$ID" $BANK; greet Last l8; sleep 5; notice Last l8n; sleep 8; spend l8p 2; runs | head -3; }

names() {   # every command Shortcuts knows, the deleted ones too
  python3 - "$(find "$DATA" -name Shortcuts.sqlite | head -1)" <<'Q'
import sqlite3, sys
db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True); c = [x[1] for x in db.execute('pragma table_info(ZSHORTCUT)')]
for r in db.execute('select * from ZSHORTCUT order by Z_PK'):
    d = dict(zip(c, r)); print('  name', {k: v for k, v in d.items() if v is not None and not isinstance(v, bytes) and (k in ('Z_PK', 'ZNAME', 'ZWORKFLOWID') or any(w in k for w in ('TOMB', 'DELET', 'HIDDEN', 'NORMAL', 'SOURCE', 'CONFLICT')))})
Q
}
found() {   # found <command> <picture>: does the link find a command by its name? A start adds a run
  local n; n=$(runs | head -1); go "shortcuts://run-shortcut?name=$1&input=text&text=$ADDR" 8; shot $2; if [ "$(runs | head -1)" = "$n" ]; then echo "$(date +%T) $2: NOT started"; return 1; else echo "$(date +%T) $2: started"; runs | head -1; fi; }
twice3() {   # the same file once more over a command that works, and «Заменить»: does the link find it, at once, later, after the app was closed, after a restart?
  names; out u-0; take eye Last u1; put u1; T=100 steps <<S
app com.apple.shortcuts
patience 6
tap Заменить
S
  sleep 8; shot u-2; names; found Last u-3 && return; clean u-4; sleep 25; found Last u-5 && return; clean u-6; limit 20 xcrun simctl terminate "$ID" com.apple.shortcuts; sleep 3; found Last u-7 && return; clean u-8; rest; found Last u-9; names; }
del1() {   # the other way: the old one is deleted by hand first, then the file is added again
  limit 20 xcrun simctl terminate "$ID" $BANK; clean d-0; limit 20 xcrun simctl terminate "$ID" com.apple.shortcuts; sleep 2; limit 20 xcrun simctl launch "$ID" com.apple.shortcuts > /dev/null; sleep 5; T=200 steps <<S
app com.apple.shortcuts
patience 8
snap d-1
long Last
wait 1
snap d-2
tap Удалить
wait 2
snap d-3
try Удалить быструю команду | Удалить
wait 3
snap d-4
S
  names; take eye Last d5; put d5; sleep 5; shot d-6; names; found Last d-7; }
twice4() {   # «Оставить обе»: what is the second one called, and which of the two does the link start?
  limit 20 xcrun simctl terminate "$ID" $BANK; clean w-0; out w-1; take eye Last w2; put w2; T=100 steps <<S
app com.apple.shortcuts
patience 6
tap Оставить обе
S
  sleep 8; shot w-3; names; found Last w-4; }
kill8() {   # as kill7, with a command of its own: the start by the bank ends «Подключить» before it has answered
  local a i; limit 20 xcrun simctl terminate "$ID" $BANK; clean k8-0; out k8-1; take eye Kill k8; put k8; out k8-9; bank open > /dev/null; sleep 4; a=$(lines); echo "$(date +%T) connect"; go "shortcuts://run-shortcut?name=Kill&input=text&text=$ADDR" 2
  for i in $(seq 40); do kept | grep -q "Проба" && break; sleep 1; done; echo "$(date +%T) waiting for its start"; sleep 3; go "shortcuts://run-shortcut?name=Kill&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null
  echo "$(date +%T) opened"; runs | head -3; await "$a" 420 k8q; came "$a" | cut -c1-300; allowed k8q; sleep 8; spend q 3; }

deny1() {   # «Не разрешать» by mistake: what does the person see, and does the next «Подключить» ask again?
  local i; limit 20 xcrun simctl terminate "$ID" $BANK; clean y-0; out y-1; take eye Deny y; put y; out y-9; go "shortcuts://run-shortcut?name=Deny&input=text&text=$ADDR" 5
  for i in $(seq 70); do blue && break; sleep 3; done; T=100 steps <<S
app com.apple.springboard
patience 5
tap Don’t Allow | Don't Allow | Не разрешать
wait 2
snap y-2
wait 4
snap y-3
S
  runs | head -2; kept | grep -A9 SMARTPROMPT | cut -c1-300; limit 20 xcrun simctl terminate "$ID" $BANK; sleep 2; go "shortcuts://run-shortcut?name=Deny&input=text&text=$ADDR" 5; await "$(lines)" 240 y-4; runs | head -2; }
wipe() {   # wipe <command> <pictures>: deletes a command by hand, as a person does it
  T=900 steps <<S
app com.apple.shortcuts
patience 12
long $1
wait 1
tap Удалить
wait 3
snap $2-1
try Удалить быструю команду | Удалить
wait 4
snap $2-2
S
}
library() { limit 20 xcrun simctl terminate "$ID" $BANK; clean $1; limit 20 xcrun simctl terminate "$ID" com.apple.shortcuts; sleep 3; limit 20 xcrun simctl launch "$ID" com.apple.shortcuts > /dev/null; sleep 8; }
del2() {   # two of one name: one is deleted by hand, does the link find the other? Then that one too, and the file is added once more
  library x-0; wipe Last x1; names; found Last x-3; library x-4; wipe Last x5; names; take eye Last x6; put x6; sleep 5; shot x-7; names; found Last x-8; }
waits() {   # has this very command written down that «Подключить» is waiting? The values of other commands don't count
  python3 - "$(find "$DATA" -name Shortcuts.sqlite | head -1)" "$1" <<'Q'
import sqlite3, sys
db = sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True)
own = db.execute('select ZWORKFLOWID from ZSHORTCUT where ZNAME = ? order by Z_PK desc', [sys.argv[2]]).fetchone()
sys.exit(not (own and db.execute("select count(*) from ZSTOREDVALUE where ZWORKFLOWID = ? and ZDISPLAYNAME = 'Проба'", own).fetchone()[0]))
Q
}
kill9() {   # as kill8, but its start comes only after «Подключить» has written down the address, as on a real phone: the bank is opened after that
  grep -q "came after the yes" $P/out/*-kill8/log.txt && { echo "kill8 was enough"; return; }
  local a i; limit 20 xcrun simctl terminate "$ID" $BANK; clean k9-0; swap Kill commands/eye.plist; bank open > /dev/null; sleep 4; a=$(lines); echo "$(date +%T) connect"; go "shortcuts://run-shortcut?name=Kill&input=text&text=$ADDR" 2
  for i in $(seq 90); do waits Kill && break; sleep 1; done; echo "$(date +%T) it waits after $i s"; sleep 2; go "shortcuts://run-shortcut?name=Kill&input=text&text=Kaspi" 1; limit 20 xcrun simctl launch "$ID" $BANK > /dev/null
  echo "$(date +%T) opened"; runs | head -3; await "$a" 420 k9q; came "$a" | cut -c1-300; allowed k9q; sleep 8; spend q 3; }
said1() { python3 - $P/requests.txt <<'Q'
import json, sys
for l in open(sys.argv[1], encoding='utf-8'):
    d = json.loads(l); b = d.get('b') or ''
    if d['m'] == 'POST' and d['t'] > '17:12': print(d['t'], b[:90])
Q
}
idle() {   # until the walker has nothing old left to do: steps that took too long run on, and the next ones would be mixed up with them
  local i t n=0; for i in $(seq 60); do t=$SECONDS; T=100 steps <<< "wait 0" > /dev/null; if [ -e $P/done ] && [ $((SECONDS - t)) -le 2 ]; then n=$((n + 1)); [ $n -ge 2 ] && return; else n=0; fi; done; echo "the walker is still busy"; }
drop() {   # drop <command> <pictures>: deletes one command by hand, by «Выбрать» and the bin
  idle; library $2-0; idle; T=900 steps <<S
app com.apple.shortcuts
patience 20
tap Выбрать
wait 1
tap $1
wait 1
snap $2-1
tap Удалить
wait 2
snap $2-2
try Удалить быструю команду | Удалить
wait 4
snap $2-3
S
  idle; names; }
del3() {   # two of one name: one is deleted, does the link find the other? Then that one too, and the file is added once more
  drop Last x; found Last x-4; drop Last y; take eye Last y4; idle; put y4; idle; sleep 5; shot y-5; names; found Last y-6; }
todo own1 own2 fresh eyes1 swap2 one5 watch5 pay5 more5 one6 watch6 pay6 again6 big3 big4 lock1 twice1 twice2 end1 last8 twice3 del1 kill8 kill9 del2 said1 twice4 deny1 del3
newer || touch $P/quit
