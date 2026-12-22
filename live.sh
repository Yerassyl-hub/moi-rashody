# The steps of the trial. Each part is done once; a new push with other parts goes on from where the simulator stands.
todo() { local f; for f in "$@"; do ls -d $P/out/*-"$f" > /dev/null 2>&1 || part "$f" || return; done; }
BANK=kz.yera.bank
bank() { limit 40 env SIMCTL_CHILD_MODE="${1:-open}" xcrun simctl launch --terminate-running-process "$ID" $BANK; }
base() { python3 db.py "$(find "$DATA" -name Shortcuts.sqlite | head -1)" 9000 > "$P/new/$1.txt" 2>&1; }
came() { tail -n +$((${1:-0} + 1)) $P/requests.txt | cut -c1-1500; }
lines() { wc -l < $P/requests.txt; }

begin() {
  sign commands/look.plist 'Проба экрана' look; sign commands/app.plist 'Проба приложения' app
  bank open; T=900 steps <<S
app $BANK
patience 60
see Оплатить
snap a0
tap Оплатить
snap a1
S
  xcrun simctl launch "$ID" com.apple.shortcuts; T=600 steps <<S
app com.apple.shortcuts
patience 40
see Продолжить | Continue
snap a2
tap Продолжить | Continue
wait 3
snap a3
S
}
take() {   # the file from Safari's downloads, as a person does it
  go http://localhost:8899/file/look.shortcut 4; T=900 steps <<S
app com.apple.mobilesafari
patience 40
tap Загрузить | Download
wait 2
snap b0
patience 12
tap Меню страницы
wait 0.8
snap b1
tap Загрузки
wait 1
snap b2
tap look.shortcut | look
wait 5
front
app com.apple.shortcuts
snap b3
S
}
add() {   # the sheet of the opened file
  T=900 steps <<S
app com.apple.shortcuts
patience 30
snap c0
tap Добавить быструю команду | Добавить | Add Shortcut | Add
wait 3
snap c1
app com.apple.springboard
ls
S
}
RUN='shortcuts://run-shortcut?name=Probe'
look() {   # look <mode>: the command runs while the stand-in is in front; whatever iOS asks is answered with yes
  local a; a=$(lines); bank "$1"; go "$RUN" 3; T=900 steps <<S
app com.apple.springboard
snap $1-0
try Открыть | Open
S
  limit 40 xcrun simctl launch "$ID" $BANK; T=900 steps <<S
app kz.yera.bank
patience 8
tap Оплатить
front
wait 4
snap $1-1
app com.apple.springboard
try Разрешить всегда | Всегда разрешать | Разрешить | Always Allow | Allow
app com.apple.shortcuts
try Разрешить всегда | Всегда разрешать | Разрешить | Always Allow | Allow
wait 4
snap $1-2
app com.apple.springboard
try Разрешить всегда | Всегда разрешать | Разрешить | Always Allow | Allow
app com.apple.shortcuts
try Разрешить всегда | Всегда разрешать | Разрешить | Always Allow | Allow
wait 4
snap $1-3
app com.apple.springboard
try Разрешить всегда | Всегда разрешать | Разрешить | Always Allow | Allow
wait 5
snap $1-4
front
S
  came "$a"
}
open() { look open; }
bring() {   # Safari stops the walker, so the file comes by other ways, and simctl takes the pictures
  local f=$P/file/look.shortcut m g q; ls -la "$f"
  for m in "$DATA"/Containers/Shared/AppGroup/*/.com.apple.mobile_container_manager.metadata.plist; do [ "$(plutil -extract MCMMetadataIdentifier raw "$m")" = group.com.apple.FileProvider.LocalStorage ] && g=$(dirname "$m"); done
  echo "storage ${g:-none}"; mkdir -p "$g/File Provider Storage"; cp "$f" "$g/File Provider Storage/Probe.shortcut"; q=$(python3 -c 'import sys, urllib.parse as u; print(u.quote(sys.argv[1]))' "$g/File Provider Storage/Probe.shortcut")
  limit 20 xcrun simctl launch "$ID" com.apple.shortcuts; sleep 2; shot d0
  go 'shortcuts://import-shortcut?url=http%3A%2F%2Flocalhost%3A8899%2Ffile%2Flook.shortcut&name=Probe' 7; shot d1
  limit 20 xcrun simctl openurl "$ID" "file://$q"; sleep 7; shot d2
  limit 20 xcrun simctl openurl "$ID" "shareddocuments://$q"; sleep 7; shot d3
  tail -4 $P/requests.txt | cut -c1-300; base db; grep -c . $P/new/db.txt
}
sheet() {   # sheet <file.shortcut> <name>: the import sheet of a file, opened as «Файлы» would do it
  local g m; for m in "$DATA"/Containers/Shared/AppGroup/*/.com.apple.mobile_container_manager.metadata.plist; do [ "$(plutil -extract MCMMetadataIdentifier raw "$m")" = group.com.apple.FileProvider.LocalStorage ] && g=$(dirname "$m"); done
  cp "$1" "$g/File Provider Storage/$2.shortcut"; limit 20 xcrun simctl openurl "$ID" "file://$(python3 -c 'import sys, urllib.parse as u; print(u.quote(sys.argv[1]))' "$g/File Provider Storage/$2.shortcut")"; sleep 5
}
put() {
  sheet $P/file/look.shortcut Probe; shot e0; T=600 steps <<S
app com.apple.shortcuts
patience 25
tap Добавить | Add Shortcut | Add
wait 3
snap e1
S
  base db; grep -E 'ZSHORTCUT |ZNAME' $P/new/db.txt | head
}
look1() { look open; }
look2() { look inside; }
look3() { look window; }
real() {   # the command as a person gets it: its sheet, the question about the address, its editor
  sign commands/long.plist Long long; sign commands/real.plist Real real
  sheet $P/file/long.shortcut Long; T=500 steps <<S
app com.apple.shortcuts
patience 20
tap Добавить | Add Shortcut | Add
wait 2
snap f0
S
  sheet $P/file/real.shortcut Real; T=900 steps <<S
app com.apple.shortcuts
patience 20
snap f1
tap Настроить быструю команду | Добавить | Add Shortcut | Add
wait 2
snap f2
ls
field
type http://localhost:8899/pay
snap f3
tap Продолжить | Готово | Добавить | Next | Done | Add Shortcut
wait 2
snap f4
ls
S
}
long() { local a; a=$(lines); bank open; go 'shortcuts://run-shortcut?name=Long' 3; limit 40 xcrun simctl launch "$ID" $BANK; sleep 15; shot g0; came "$a" | cut -c1-260 | tail -5; }
long2() {   # the question of Long gets its yes, then the command runs on while other things are done
  local a; a=$(lines); T=300 steps <<S
app com.apple.springboard
try Always Allow | Разрешить всегда
app com.apple.shortcuts
try Always Allow | Разрешить всегда
wait 1
front
S
  limit 40 xcrun simctl launch "$ID" $BANK; sleep 8; shot h0; came "$a" | cut -c1-200 | tail -4
}
real2() {   # the import again up to its end, then the editor
  sheet $P/file/real.shortcut Real; T=900 steps <<S
app com.apple.shortcuts
patience 15
snap h1
tap Настроить быструю команду
wait 1
field
type http://localhost:8899/pay
try Продолжить
wait 1
try Закрыть
wait 1
snap h2
tap Добавить
wait 3
snap h3
S
  base db; grep -E 'ZSHORTCUT |ZNAME|ZTRIGGER' $P/new/db.txt | head -20
  go 'shortcuts://open-shortcut?name=Real' 5; T=600 steps <<S
app com.apple.shortcuts
patience 10
snap h4
ls
S
}
trig() {   # the trigger «Приложение» for the stand-in, put in by hand as a person does it
  T=900 steps <<S
app com.apple.springboard
try Always Allow
app com.apple.shortcuts
try Always Allow
patience 10
tap Поиск
wait 1.5
snap i0
tap Автоматизация
wait 1.5
snap i1
ls
S
}
trig2() {
  T=700 steps <<S
app com.apple.shortcuts
patience 8
tap Приложение
wait 1.5
snap j0
tap Приложение | Выбрать | Приложения
wait 1.5
snap j1
tap Bank
wait 1
snap j2
try Готово | Done
wait 1
snap j3
S
}
trig3() {
  shot k0; T=400 steps <<S
app com.apple.shortcuts
patience 6
snap k1
try Приложение
wait 1.5
snap k2
S
  shot k3
}
auto1() {   # the command with its address and its trigger; then the bank is opened as a person does it
  T=200 steps <<S
app com.apple.shortcuts
patience 4
try отменить
wait 0.5
try отменить
wait 0.5
try отменить
S
  sign commands/real2.plist Real2 real2; sheet $P/file/real2.shortcut Real2; T=300 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
snap l0
S
  go 'shortcuts://open-shortcut?name=Real2' 4; T=600 steps <<S
app com.apple.shortcuts
patience 10
tap Поиск
wait 1
tap Автоматизация
wait 1
tap Приложение
wait 1.5
tap Приложение | Выбрать | Приложения
wait 1.5
tap Bank
wait 1
tap Подробнее | Развернуть
wait 1
snap l1
tap Назад
wait 1
snap l2
home
S
  local a; a=$(lines); bank open; sleep 6; shot l3; T=400 steps <<S
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешить
wait 1
snap l4
app kz.yera.bank
patience 6
tap Оплатить
wait 4
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешить
wait 3
snap l5
S
  sleep 4; shot l6; came "$a" | cut -c1-700
}
auto2() {   # the command with its address and its trigger; then the bank is opened as a person does it
  T=200 steps <<S
app com.apple.shortcuts
patience 4
try отменить
wait 0.5
try отменить
wait 0.5
try отменить
S
  sign commands/real3.plist Real3 real3; sheet $P/file/real3.shortcut Real3; T=300 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
snap m0
S
  go 'shortcuts://open-shortcut?name=Real3' 4; T=600 steps <<S
app com.apple.shortcuts
patience 10
tap Поиск
wait 1
tap Автоматизация
wait 1
tap Приложение
wait 1.5
tap Приложение | Выбрать | Приложения
wait 1.5
tap Bank
wait 1
tap Подробнее | Развернуть
wait 1
snap m1
tap Назад
wait 1
snap m2
home
S
  local a; a=$(lines); bank open; sleep 6; shot m3; T=400 steps <<S
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешить
wait 1
snap m4
app kz.yera.bank
patience 6
tap Оплатить
wait 4
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешить
wait 3
snap m5
S
  sleep 4; shot m6; came "$a" | cut -c1-700
}

count2() { count; }
count() { echo "long: $(grep -c '"/long"' $P/requests.txt)"; grep '"/long"' $P/requests.txt | sed -n '1p;$p' | cut -c1-260; echo "pay: $(grep -c '"/pay"' $P/requests.txt)"; grep '"/pay"' $P/requests.txt | tail -5 | cut -c1-600; cut -c1-60 $P/requests.txt | sed -E 's/"t": "[^"]*", //' | sort | uniq -c; }
hang() {   # hang <file> <name> <trigger>: the command is taken and gets its trigger, as a person does it
  T=200 steps <<S
app com.apple.shortcuts
patience 4
try отменить
wait 0.5
try отменить
S
  sign commands/$1.plist $2 $1; sheet $P/file/$1.shortcut $2; T=330 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
tap Поиск
wait 1
tap Автоматизация
wait 1
tap $3
wait 1.5
snap $1-0
tap Приложение | Выбрать | Приложения
wait 1.5
tap Bank
wait 1
snap $1-1
tap Подробнее | Развернуть
wait 1
snap $1-2
S
}
yes27() { T=60 steps <<S
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешать всегда | Разрешить
wait 1
snap $1
S
}
eye() {   # is a command started when the bank opens?
  local a; hang eye Eye Приложение; a=$(lines); T=60 steps <<S
app com.apple.shortcuts
home
S
  bank open; sleep 5; shot eye-3; yes27 eye-4; sleep 2; yes27 eye-5; came "$a" | cut -c1-700; a=$(lines)
  T=60 steps <<S
home
S
  sleep 2; limit 20 xcrun simctl launch "$ID" $BANK; sleep 6; shot eye-6; yes27 eye-7; came "$a" | cut -c1-700
}
bell() {   # the stand-in learns to send notifications
  rm -rf /tmp/Bank2.app; cp -R "$(ls -d /tmp/dd/Build/Products/*/Bank.app | head -1)" /tmp/Bank2.app; limit 100 xcrun -sdk iphonesimulator swiftc -target "$(uname -m)-apple-ios26.0-simulator" -parse-as-library Bank.swift -o /tmp/Bank2.app/Bank 2>&1 | tail -5
  codesign -f -s - /tmp/Bank2.app; limit 60 xcrun simctl install "$ID" /tmp/Bank2.app; echo "installed $?"; bank notify; sleep 3; T=60 steps <<S
app com.apple.springboard
try Allow | Разрешить
wait 1
snap bell-0
S
}
push() { printf '{"Simulator Target Bundle":"%s","aps":{"alert":{"title":"%s","subtitle":"%s","body":"%s"},"sound":"default"}}' $BANK "$1" "$2" "$3" > $P/push.json; limit 20 xcrun simctl push "$ID" $BANK $P/push.json; }
ring() {   # is a command started by a notification, and what does it get?
  local a; hang ring Ring Уведомление; a=$(lines); T=60 steps <<S
app com.apple.shortcuts
home
S
  push 'Kaspi.kz' '' 'Покупка 1 250 ₸ Magnum'; sleep 4; shot ring-3; yes27 ring-4; sleep 2; yes27 ring-5; came "$a" | cut -c1-700; a=$(lines)
  push 'Kaspi.kz' 'Оплата' 'Покупка 3 400 ₸ Аптека'; sleep 6; shot ring-6; came "$a" | cut -c1-700
}

what() {   # what Apple says about the action and the triggers: which phones have them?
  local r; r=$(xcrun simctl getenv "$ID" SIMULATOR_ROOT); echo "$r"; ls "$r/System/Library/PrivateFrameworks/WorkflowKit.framework" | head -60; python3 - "$r" <<'P'
import glob, os, plistlib, sys
for f in glob.glob(sys.argv[1] + '/System/Library/PrivateFrameworks/WorkflowKit.framework/*.plist') + glob.glob(sys.argv[1] + '/System/Library/PrivateFrameworks/*orkflow*/*.plist') + glob.glob(sys.argv[1] + '/System/Library/PrivateFrameworks/*oice*hortcut*/*.plist'):
    try: d = plistlib.load(open(f, 'rb'))
    except Exception as e: continue
    s = str(d)
    if 'getonscreencontext' in s or 'InFocusTrigger' in s:
        print(f, len(s))
        for k in (d if isinstance(d, dict) else {}):
            if 'getonscreencontext' in str(k) or 'InFocusTrigger' in str(k): print(k, str(d[k])[:3000])
P
  for f in "$r"/System/Library/PrivateFrameworks/WorkflowKit.framework/WorkflowKit "$r"/System/Library/PrivateFrameworks/VoiceShortcuts.framework/VoiceShortcuts; do [ -e "$f" ] && strings -a "$f" | grep -iE 'OnScreenCont(ext|ent)|simulator' | sort -u | head -40; done
}
gaze() {   # the watching itself, started by hand
  local a; T=100 steps <<S
app com.apple.shortcuts
patience 4
try отменить
S
  sign commands/watch.plist Watch watch; sheet $P/file/watch.shortcut Watch; T=100 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
home
S
  a=$(lines); go 'shortcuts://run-shortcut?name=Watch' 1; bank open; T=300 steps <<S
app $BANK
patience 8
wait 2
tap Оплатить
wait 3
app com.apple.springboard
snap gaze-0
try Always Allow | Разрешить всегда | Разрешать всегда
wait 1.5
try Always Allow | Разрешить всегда | Разрешать всегда
wait 1
snap gaze-1
app $BANK
tap Назад
wait 3
tap Оплатить
wait 4
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешать всегда
app $BANK
snap gaze-2
tap Назад
wait 3
tap Оплатить
wait 5
tap Назад
wait 3
tap Оплатить
wait 4
snap gaze-3
S
  came "$a" | cut -c1-420
}
stay() {   # how long may a command go on?
  local a; a=$(lines); go 'shortcuts://run-shortcut?name=Long' 4; T=200 steps <<S
app com.apple.springboard
patience 6
try Always Allow | Разрешить всегда | Разрешать всегда
wait 2
try Always Allow | Разрешить всегда | Разрешать всегда
wait 2
try Always Allow | Разрешить всегда | Разрешать всегда
wait 1
snap stay-0
S
  bank open; for i in 1 2 3 4 5 6 7 8 9 10; do sleep 15; echo "$(date +%T) $(tail -n +$((a + 1)) $P/requests.txt | grep -c '"/long"')"; done; shot stay-1; came "$a" | sed -n '1p;$p' | cut -c1-300
}

ring2() {   # the same with the right application: its row is looked for by typing, because the list moves under the finger
  local a; T=100 steps <<S
app com.apple.shortcuts
patience 4
try отменить
wait 0.5
try отменить
S
  sign commands/ring.plist Ring2 ring2; sheet $P/file/ring2.shortcut Ring2; T=400 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
tap Поиск
wait 1
tap Автоматизация
wait 1
tap Уведомление
wait 1.5
tap Приложение | Выбрать | Приложения
wait 2.5
snap rr-0
tap Поиск
wait 1
type Bank
wait 2
snap rr-1
tap Bank
wait 1.5
snap rr-2
home
S
  a=$(lines); push 'Kaspi.kz' '' 'Покупка 1 250 ₸ Magnum'; sleep 5; shot rr-3; yes27 rr-4; sleep 2; yes27 rr-5; came "$a" | cut -c1-700; a=$(lines)
  push 'Kaspi.kz' 'Оплата' 'Покупка 3 400 ₸ Аптека'; sleep 6; shot rr-6; came "$a" | cut -c1-700
  xcrun simctl spawn "$ID" log show --last 1m --style compact --predicate 'process CONTAINS[c] "siri" OR process CONTAINS[c] "hortcut" OR process CONTAINS[c] "workflow"' 2>/dev/null | grep -iE 'trigger|automation|notification' | tail -40 | cut -c1-400
}

witness() {   # witness <file> <name>: a command that tells what it does while the bank is in front
  local a; T=100 steps <<S
app com.apple.shortcuts
patience 4
try отменить
wait 0.4
try отменить
S
  sign commands/$1.plist $2 $1; sheet $P/file/$1.shortcut $2; T=100 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
home
S
  a=$(lines); go "shortcuts://run-shortcut?name=$2" 3; T=80 steps <<S
app com.apple.springboard
patience 5
try Always Allow | Разрешить всегда | Разрешать всегда
wait 1.5
try Always Allow | Разрешить всегда | Разрешать всегда
wait 1
try Always Allow | Разрешить всегда | Разрешать всегда
snap $1-0
S
  bank open; T=150 steps <<S
app $BANK
patience 8
wait 4
tap Оплатить
wait 5
tap Назад
wait 5
tap Оплатить
wait 4
app com.apple.springboard
try Always Allow | Разрешить всегда | Разрешать всегда
snap $1-1
S
  sleep 3; came "$a" | cut -c1-520
}
words() { witness words Words; }
trace() { witness trace Trace; }
YES='Always Allow | Разрешить всегда | Разрешать всегда | Allow | Разрешить | Разрешать'
yes() { T=${T:-300} steps <<S
app com.apple.springboard
patience 3
try $YES
wait 1.5
try $YES
wait 1
snap $1
S
}
hello3() {   # the real command by hand: does it say hello, and does it read a receipt that is given to it?
  local a; T=700 steps <<S
app com.apple.shortcuts
patience 4
try отменить
try Готово
home
S
  a=$(lines); go 'shortcuts://run-shortcut?name=Real3' 5; shot h3-0; yes h3-1; sleep 2; came "$a" | cut -c1-600
  a=$(lines); go 'shortcuts://run-shortcut?name=Real3&input=text&text=%D0%9F%D0%BB%D0%B0%D1%82%D0%B5%D0%B6%20%D1%83%D1%81%D0%BF%D0%B5%D1%88%D0%BD%D0%BE%20%D1%81%D0%BE%D0%B2%D0%B5%D1%80%D1%88%D0%B5%D0%BD%0A1%20250%20%E2%82%B8%0AMagnum' 5; shot h3-2; yes h3-3; sleep 2; came "$a" | cut -c1-600
}
trace2() {   # the watching with its witness again, now with the right answer to «may it connect»
  local a; a=$(lines); go 'shortcuts://run-shortcut?name=Trace' 4; shot t2-0; yes t2-1; came "$a" | cut -c1-300; bank open; sleep 7; shot t2-2; yes t2-3; came "$a" | cut -c1-300; T=700 steps <<S
app $BANK
patience 8
tap Оплатить
wait 8
snap t2-4
S
  yes t2-5; sleep 5; yes t2-6; T=700 steps <<S
app $BANK
patience 8
tap Назад
wait 8
tap Оплатить
wait 8
S
  yes t2-7; sleep 3; echo ==; came "$a" | cut -c1-420
}
words2() {   # what every pattern finds, reading by reading
  local a; T=700 steps <<S
app com.apple.shortcuts
patience 4
try отменить
try Готово
S
  sign commands/words.plist Words words; sheet $P/file/words.shortcut Words; T=700 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
home
S
  a=$(lines); go 'shortcuts://run-shortcut?name=Words' 4; yes w2-0; bank open; sleep 6; yes w2-1; T=700 steps <<S
app $BANK
patience 8
tap Оплатить
wait 8
tap Назад
wait 6
S
  yes w2-2; sleep 6; came "$a" | cut -c1-520
}
by_hand() {   # by_hand <name> <picture>: twice, with nothing and with a text
  local a; a=$(lines); go "shortcuts://run-shortcut?name=$1" 5; yes $2-0; yes $2-1; sleep 2; came "$a" | cut -c1-420; echo "-- with a text"
  T=300 steps <<S
app com.apple.shortcuts
patience 2
try OK
S
  a=$(lines); go "shortcuts://run-shortcut?name=$1&input=text&text=hello%20there" 5; yes $2-2; yes $2-3; sleep 2; came "$a" | cut -c1-420
}
kinds() {
  T=700 steps <<S
app com.apple.shortcuts
patience 3
try OK
try отменить
try Готово
S
  sign commands/kinds.plist Kinds kinds; sheet $P/file/kinds.shortcut Kinds; T=700 steps <<S
app com.apple.shortcuts
patience 15
tap Добавить
wait 2
home
S
  by_hand Kinds k
}
kinds2() { hang kinds Kinds2 Приложение; by_hand Kinds2 kk; }
install() {   # install <file> <name>
  T=700 steps <<S
app com.apple.shortcuts
patience 2
try OK
try отменить
try Готово
S
  sign commands/$1.plist $2 $1; sheet $P/file/$1.shortcut $2; T=700 steps <<S
app com.apple.shortcuts
patience 60
tap Добавить
wait 4
home
S
}
hello4() {   # by hand in «Команды», with the word of the app, with a receipt as a text
  install real4 Real4; by_hand Real4 r4; local a; a=$(lines)
  go 'shortcuts://run-shortcut?name=Real4&input=text&text=%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D1%80%D0%BA%D0%B0' 5; yes r4-4; yes r4-5; sleep 2; came "$a" | cut -c1-600; a=$(lines)
  go 'shortcuts://run-shortcut?name=Real4&input=text&text=%D0%9F%D0%BB%D0%B0%D1%82%D0%B5%D0%B6%20%D1%83%D1%81%D0%BF%D0%B5%D1%88%D0%BD%D0%BE%20%D1%81%D0%BE%D0%B2%D0%B5%D1%80%D1%88%D0%B5%D0%BD%0A1%20250%20%E2%82%B8%0AMagnum' 5; yes r4-6; yes r4-7; sleep 2; came "$a" | cut -c1-600
}
watch4() {   # the bank is in front when the command begins to look, as with a trigger
  local a n=${1:-Late}; install late $n; a=$(lines); go "shortcuts://run-shortcut?name=$n" 3; bank open; sleep 20; shot w4-0; T=300 steps <<S
app $BANK
patience 8
tap Оплатить
S
  sleep 12; shot w4-1; yes w4-2; sleep 3; yes w4-3; came "$a" | cut -c1-600; echo "-- once more"
  T=300 steps <<S
app $BANK
patience 8
tap Назад
S
  sleep 8; T=300 steps <<S
app $BANK
patience 8
tap Оплатить
S
  sleep 9; shot w4-4; yes w4-5; sleep 6; came "$a" | cut -c1-600; shot w4-6
}
share4() {   # a receipt out of the bank's own share sheet: a text, a picture, a file
  local a k; for k in текстом картинкой файлом; do a=$(lines); bank open; sleep 3; T=700 steps <<S
app $BANK
patience 8
tap Чек $k
wait 4
snap s4-$k-0
try Real4
wait 1
S
    if ! grep -q 'Real4.*->' $P/log.txt 2>/dev/null; then T=500 steps <<S
app $BANK
swipe up
wait 1.5
snap s4-$k-1
try Real4
S
    fi
    sleep 4; yes s4-$k-2; yes s4-$k-3; sleep 2; came "$a" | cut -c1-700
  done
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
hello5() { hello4; }   # the first time the import sheet came later than the driver waited
share5() { share4; }
watch5() { watch4; }
watch6() { watch4; }      # «Оплатить» without a sum on it counts now too
watch7() { watch4 Late7; }      # under a name of its own: «Late» may still be the command of the first try
suspects() {   # what of it does the share sheet not know? Five small commands, a text, a picture and a file
  local n k a; for n in sa sb sc sd se; do install $n S-$n; done
  for k in текстом файлом картинкой; do for n in sa sb sc sd se; do [ $k = текстом ] || [ $n = se ] || [ $n = sa ] || continue; a=$(lines); echo "== $k $n"; bank open; sleep 2; T=500 steps <<S
app $BANK
patience 8
tap Чек $k
wait 3
swipe up
wait 1.5
snap su-$k-$n-0
try S-$n
wait 3
S
    yes su-$k-$n-1; yes su-$k-$n-2; sleep 2; came "$a" | cut -c1-500
  done; done
}
watch8() {   # which way does the whole command take, what does every look read, how long does it last?
  local a n=Trace8; install trace8 $n; a=$(lines); go "shortcuts://run-shortcut?name=$n" 3; yes t8-0; bank open; sleep 25; shot t8-1; yes t8-2; T=300 steps <<S
app $BANK
patience 8
tap Назад
S
  sleep 10; shot t8-3; T=300 steps <<S
app $BANK
patience 8
tap Оплатить
S
  sleep 15; shot t8-4; yes t8-5; sleep 10; came "$a" | cut -d'"' -f4,24- | cut -c1-300
}
share9() {   # the whole command from the share sheet, with the witness
  local k a n=Trace9; install trace9 $n; for k in текстом файлом; do a=$(lines); echo "== $k"; bank open; sleep 2; T=500 steps <<S
app $BANK
patience 8
tap Чек $k
wait 3
swipe up
wait 1.5
snap t9-$k-0
try $n
wait 3
S
    yes t9-$k-1; yes t9-$k-2; yes t9-$k-3; sleep 4; yes t9-$k-4; sleep 3; came "$a" | cut -d'"' -f4,24- | cut -c1-420
  done
}
defs() {   # what Apple's own list of actions says about the three that the command cannot do without: which phones, which conditions
  local r f; r=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys; print([x["bundlePath"] for x in json.load(sys.stdin)["runtimes"] if x.get("isAvailable") and "iOS-27" in x["identifier"]][-1])')/Contents/Resources/RuntimeRoot
  echo "$r" | sed 's/.*Runtimes/…/'; for f in $(find "$r/System/Library/PrivateFrameworks" -maxdepth 3 -name 'WFActions*.plist' 2>/dev/null); do echo "== ${f##*/PrivateFrameworks/}"; python3 - "$f" <<'Q'
import plistlib, sys
d = plistlib.load(open(sys.argv[1], 'rb'))
for k in ('is.workflow.actions.extracttextfromimage', 'is.workflow.actions.getonscreencontext', 'is.workflow.actions.gettextfrompdf', 'is.workflow.actions.getitemtype'):
    v = d.get(k); print(k, '—' if v is None else {a: b for a, b in v.items() if a not in ('Parameters', 'Description', 'ActionKeywords', 'IconColor', 'IconSymbol', 'Name', 'ShortName', 'ParameterSummary')})
print(len(d), [k for k in d if 'text' in k and 'image' in k or 'screen' in k or 'recogni' in k])
Q
  done
  for f in $(find "$DATA" -name 'Tools*.sqlite' 2>/dev/null | head -3); do echo "== ${f##*/}"; sqlite3 "$f" "select id, visibilityFlags, flags, authenticationPolicy, quote(requirements) from Tools where id like '%textfrom%' or id like '%onscreen%' or id like '%recogni%' or id like '%ocr%' or id like '%extract%'" 2>&1 | cut -c1-700 | head -14 || true; done
}
defs2() { defs; }
old9() {   # the command for iOS 17–26: by hand, with the word, a receipt as a text and as a file
  local k a n=Old9; install old9 $n; a=$(lines); go "shortcuts://run-shortcut?name=$n" 5; yes o9-0; yes o9-1; go "shortcuts://run-shortcut?name=$n&input=text&text=%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D1%80%D0%BA%D0%B0" 5; yes o9-2; yes o9-3; sleep 2; came "$a" | cut -d'"' -f4,24- | cut -c1-300
  for k in текстом файлом; do a=$(lines); echo "== $k"; bank open; sleep 2; T=500 steps <<S
app $BANK
patience 8
tap Чек $k
wait 3
swipe up
wait 1.5
snap o9-$k-0
try $n
wait 3
S
    yes o9-$k-1; yes o9-$k-2; yes o9-$k-3; sleep 3; came "$a" | cut -d'"' -f4,24- | cut -c1-420
  done
}
todo fresh hello4 watch4 share4 hello5 share5 watch6 suspects watch7 watch8 share9 defs defs2 old9

touch $P/quit   # everything has been tried
