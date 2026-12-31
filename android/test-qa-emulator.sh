#!/usr/bin/env bash
# QA-only offline emulator smoke: never signs a release or accesses the live site.
set -euo pipefail
apk="$1"
test -s "$apk"
test -n "$ANDROID_HOME"
adb="$ANDROID_HOME/platform-tools/adb"
emu="$ANDROID_HOME/emulator/emulator"
sdk="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
avd="$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager"
image='system-images;android-35;google_apis_playstore;x86_64'
name='jconnect-offline-qa'
serial='emulator-5554'
pkg='com.jconnectglobal.germany.qa'
component="$pkg/com.jconnectglobal.germany.MainActivity"
test -e /dev/kvm
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then
  sudo chown "$(id -u):$(id -g)" /dev/kvm
fi
# The hosted runner may omit the emulator binary. Install only with existing SDK authorization.
# Never pipe yes or automatically accept licenses; fail closed if installation cannot proceed.
test -x "$sdk"
test -x "$avd"
"$sdk" --install "emulator" "$image" </dev/null
test -x "$emu"
"$emu" -accel-check
printf 'no\n' | "$avd" create avd --name "$name" --package "$image" --force
"$emu" -avd "$name" -port 5554 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -accel on >"$RUNNER_TEMP/jconnect-emulator.log" 2>&1 &
pid=$!
cleanup() {
  "$adb" -s "$serial" emu kill >/dev/null 2>&1 || true
  kill "$pid" >/dev/null 2>&1 || true
}
trap cleanup EXIT
a() { timeout 40 "$adb" -s "$serial" "$@"; }
timeout 300 "$adb" -s "$serial" wait-for-device
booted=false
for attempt in $(seq 1 60); do
  if [[ "$(a shell getprop sys.boot_completed | tr -d '\r')" == 1 ]]; then
    booted=true
    break
  fi
  sleep 5
done
[[ "$booted" == true ]]
# Do not launch the URL unless the guest has no active default network.
a shell cmd connectivity airplane-mode enable
a shell svc wifi disable
a shell svc data disable
offline=false
for attempt in $(seq 1 15); do
  connectivity="$(a shell dumpsys connectivity | tr -d '\r')"
  if grep -Eq '^[[:space:]]*Active default network: (none|null)[[:space:]]*$' <<<"$connectivity"; then
    offline=true
    break
  fi
  sleep 2
done
[[ "$offline" == true ]]
[[ "$(a shell settings get global airplane_mode_on | tr -d '\r')" == 1 ]]
a shell input keyevent 82
a install "$apk" | grep -F Success
a shell pm path "$pkg" | grep -F 'package:'
a shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$pkg" | grep -F "$component"
a logcat -b crash -c
a shell am start -W -n "$component" | tee "$RUNNER_TEMP/jconnect-qa-launch.txt"
grep -E '^Status: ok[[:space:]]*$' "$RUNNER_TEMP/jconnect-qa-launch.txt"
sleep 5
a logcat -b crash -d >"$RUNNER_TEMP/jconnect-qa-crash.txt"
if grep -F "Process: $pkg," "$RUNNER_TEMP/jconnect-qa-crash.txt"; then
  echo 'QA app crashed after launch.' >&2
  exit 1
fi
a install -r "$apk" | grep -F Success
a uninstall "$pkg" | grep -F Success
printf '%s\n' 'QA offline emulator: install, launcher resolution, activity start, no app crash, same-APK reinstall, uninstall passed.' 'Not a physical device, not verified TWA, not a signed production/update-compatibility test.' >> "$GITHUB_STEP_SUMMARY"
