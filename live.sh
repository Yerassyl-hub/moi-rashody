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
todo begin take
