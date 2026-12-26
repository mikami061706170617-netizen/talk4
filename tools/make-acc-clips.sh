#!/usr/bin/env bash
# Makes the 14 recordings the accuracy test (group.html?acctest) plays, once, into test/acc/NN-P.wav.
# It asks the relay's "speak" task WITHOUT a plan code or trial flag, so it uses the free key and never
# touches the shared free trial that visitors use. Run it only when told to; afterwards the test page asks
# the AI for nothing when it opens.
set -euo pipefail
cd "$(dirname "$0")/.."
RELAY="https://talk4-ai.ancient-pine-270e.workers.dev"
python3 - "$RELAY" <<'PY'
import base64, json, struct, sys, urllib.request, re
relay = sys.argv[1]
S = [("チェックインは午後3時からです。", "f"),
     ("お荷物は、チェックアウトの後も|夕方6時までお預かりできます。", "f"),
     ("田中様、ご予約は2泊、朝食付きで、お一人様12,800円です。", "m"),
     ("Wi-Fiのパスワードは、お部屋のカードに書いてあります。", "f"),
     ("大浴場は1階で、夜は11時まで、朝は6時から使えます。", "m"),
     ("タクシーをお呼びしましょうか？駅までは10分ほどです。", "f"),
     ("Hi, I have a reservation under the name Johnson, for two nights.", "m"),
     ("Can we check out at noon instead of eleven?", "f"),
     ("Is breakfast included? And what time does it start?", "m"),
     ("My flight leaves at 7:45 tomorrow morning,|can you call a taxi for 5:30?", "f"),
     ("Do you have a room with two beds? We are three people.", "m"),
     ("Where is the nearest ATM or convenience store?", "f")]
for k, (text, g) in enumerate(S, 1):
    for j, part in enumerate(text.split("|"), 1):
        out = f"test/acc/{k:02d}-{j}.wav"
        req = urllib.request.Request(relay, data=json.dumps({"task": "speak", "text": part, "g": g}).encode(), headers={"Content-Type": "text/plain;charset=utf-8"})
        r = json.load(urllib.request.urlopen(req, timeout=60))
        if "audio" not in r: sys.exit(f"{out}: {r}")
        raw = base64.b64decode(r["audio"])
        if raw[:4] != b"RIFF":   # raw 16-bit PCM: add a WAV header
            rate = int((re.search(r"rate=(\d+)", r.get("mime", "")) or [0, 24000])[1])
            raw = b"RIFF" + struct.pack("<I", 36 + len(raw)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16) + b"data" + struct.pack("<I", len(raw)) + raw
        open(out, "wb").write(raw); print(out, r.get("t4"))
PY
