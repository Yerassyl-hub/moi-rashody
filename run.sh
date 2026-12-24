#!/bin/bash
# Prepares an iPhone simulator, the stand-in and a walker, then runs live.sh of this branch each time it changes. What a part has seen
# goes to out/<number>-<name>. Ends when live.sh makes $P/quit, when nothing new comes for IDLE seconds or after LIMIT seconds.
set -u
cd "$(dirname "$0")"; P=/tmp/probe; LIMIT=${LIMIT:-3000}; rm -rf $P; mkdir -p $P/file $P/new; touch $P/log.txt $P/requests.txt
sudo mdutil -a -i off > /dev/null 2>&1
log() { echo "== $(date +%T) $*"; }
xcodebuild -version | tr '\n' ' '; echo
IFS=$'\t' read -r RT VER TYPE <<<"$(xcrun simctl list runtimes -j | python3 -c "
import json, re, sys
r = [x for x in json.load(sys.stdin)['runtimes'] if re.search(r'iOS-\d+-\d+\$', x['identifier']) and x.get('isAvailable')]
r.sort(key=lambda x: [int(v) for v in x['version'].split('.')]); r = r[-1]
t = sorted((int(m[1]), d['identifier']) for d in r['supportedDeviceTypes'] for m in [re.fullmatch(r'iPhone (\d+)', d['name'])] if m)
print(r['identifier'], r['version'], t[-1][1], sep='\t')")"
log "iOS $VER, $TYPE"
ID=$(xcrun simctl create probe "$TYPE" "$RT"); DATA=~/Library/Developer/CoreSimulator/Devices/$ID/data; pref=$DATA/Library/Preferences; mkdir -p "$pref"
plutil -create xml1 "$pref/.GlobalPreferences.plist"; plutil -replace AppleLanguages -json '["ru-KZ","ru"]' "$pref/.GlobalPreferences.plist"; plutil -replace AppleLocale -string ru_KZ "$pref/.GlobalPreferences.plist"
xcrun simctl bootstatus "$ID" -b > $P/boot.txt 2>&1 & boot=$!
(ruby project.rb && xcodebuild build-for-testing -quiet -project Probe.xcodeproj -scheme Probe -destination "id=$ID" -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=YES) > $P/build.txt 2>&1 & build=$!
git clone -q --depth 1 -b check "https://x-access-token:$GITHUB_TOKEN@github.com/$GITHUB_REPOSITORY.git" $P/repo
python3 server.py $P/requests.txt $P/file $P/new > $P/server.txt 2>&1 & server=$!

limit() { local s=$1; shift; { "$@" <&3 3<&- & } 3<&0; local p=$!; (sleep "$s"; kill -9 $p) > /dev/null 2>&1 & local k=$!; wait $p 2> /dev/null; local r=$?; kill $k 2> /dev/null; return $r; }
steps() { rm -f $P/done; cat > $P/steps.new; mv $P/steps.new $P/steps.txt; for _ in $(seq ${T:-300}); do [ -e $P/done ] && break; sleep 0.2; done; [ -e $P/done ] || { echo "STEPS DID NOT END"; grep -E 'error|crash|Restarting' $P/test.txt | tail -3; }; cat $P/log.txt; : > $P/log.txt; }
go() { (xcrun simctl openurl "$ID" "$1" > /dev/null 2>&1 &); sleep "${2:-3}"; }
shot() { limit 15 xcrun simctl io "$ID" screenshot "$P/new/$1.png" >/dev/null 2>&1; }
sign() {   # sign <file.plist> <name of the command> <name of the file>: Shortcuty runs macOS 27, so the triggers stay in
  local r; plutil -convert binary1 -o "$P/$3.sign" "$1"
  for _ in 1 2 3 4; do r=$(curl -sSm 90 -o "$P/file/$3.shortcut" -w '%{http_code} %{size_download}' -F "file=@$P/$3.sign;filename=$3.shortcut" https://sign.shortcuty.app/api/v1/sign); [ "${r%% *}" = 200 ] && break; sleep 6; done
  echo "signed $3 $r"; python3 unpack.py "$P/file/$3.shortcut" | cut -c1-1800
}
newer() { git fetch -q --depth 1 origin check 2>/dev/null; now=$(git rev-parse -q --verify FETCH_HEAD:live.sh); [ -n "$now" ] && [ "$now" != "$seen" ]; }
give() (   # give <folder> <name>
  while ! mkdir $P/lock 2>/dev/null; do sleep 0.3; done
  mkdir -p $P/repo/out; rm -rf "$P/repo/out/$2"; cp -R "$1" "$P/repo/out/$2"; cd $P/repo; git config user.name check; git config user.email check@users.noreply.github.com
  git add -A out; git commit -qm "out: $2 [skip ci]"; for _ in 1 2 3 4 5 6; do git pull -q --no-rebase --no-edit origin check && git push -q origin HEAD:check && break; sleep 1; done; rmdir $P/lock
) > $P/give.txt 2>&1
part() {
  newer && return 1
  local d; n=$((n + 1)); d=$P/out/$(printf %02d $n)-$1; mkdir -p $P/out; log "$1"
  "$1" > $P/new/log.txt 2>&1; tail -3 $P/new/log.txt; mv $P/new "$d"; mkdir $P/new
  (cd "$d" && for f in *.png *.heic; do [ -e "$f" ] && sips -s format jpeg -s formatOptions 75 -Z 1100 "$f" --out "${f%.*}.jpg" > /dev/null && rm "$f"; done; find . -name '*.txt' -size +600k -delete; give "$d" "$(basename "$d")") > /dev/null 2>&1 &
}

wait $boot; tail -2 $P/boot.txt; wait $build; log "build $?"; tail -15 $P/build.txt
run=$(ls /tmp/dd/Build/Products/*.xctestrun | head -1)
limit 90 xcrun simctl install "$ID" "$(ls -d /tmp/dd/Build/Products/*/Bank.app | head -1)"; log "stand-in $?"
(while [ ! -e $P/quit ]; do xcodebuild test-without-building -xctestrun "$run" -destination "id=$ID" -derivedDataPath /tmp/dd >> $P/test.txt 2>&1; done) & walker=$!
log live; seen=; n=$(ls $P/repo/out 2>/dev/null | wc -l); last=$SECONDS
while [ $SECONDS -lt "$LIMIT" ] && [ ! -e $P/quit ]; do
  if ! newer; then [ $((SECONDS - last)) -lt "${IDLE:-420}" ] || break; sleep 2; continue; fi
  seen=$now; git checkout -q FETCH_HEAD -- .; . ./live.sh; last=$SECONDS
done
touch $P/quit; kill $server; wait $(jobs -p | grep -v "$walker") 2>/dev/null; log end
