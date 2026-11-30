# Installer V2 — main-flow candidate (not yet public)
 
**Production currently uses V1.** Its website now uses the Apple-documented simple run-shortcut URL. The V2 candidate is isolated from public installation until a matching iCloud share is created and validated on another iPhone.

## Create the shortcut
1. Keep the existing V1 shortcut and its signed backup unchanged. Create a NEW shortcut with the exact ASCII name `andyveloper-install-v2`. Do not use the old name or keep multiple shortcuts with the V2 name.
2. Configure Shortcut Input as text. If no input is supplied, open `https://andyveloper97.github.io/sticky-note-widget/` and stop. Otherwise continue with the input.
3. Add Scriptable **Run Inline Script** (not Run Script). Paste the complete [installer-v2-inline.js](installer-v2-inline.js). Parameter = original Shortcut Input magic variable. For the initial test, Run In App off if available. Ensure Scriptable has been opened at least once.
4. Add **Stop and Output** using the actual Run Inline Script output (text), and Do Nothing if no output destination is supplied. Do not add Open App, notifications, another text conversion, or debug actions after it.

## Acceptance
Use the isolated [V2 test page](https://andyveloper97.github.io/sticky-note-widget/installer-v2-test.html). First confirm name lookup opens the correct shortcut; then run installation, check that the page receives a matching `ANDY_V2_OK:sticky-note-test-3`, and open Scriptable to confirm the file is visible. Test reinstall and a clean import on a second iPhone. Test iCloud disabled separately; local-directory fallback is not yet device-validated.

Only after the actual V2 shortcut is shared: replace SHARE with the NEW iCloud URL and set SHARE_VERSION=2 in docs/index.html in the same commit. Export and separately verify a new signed backup before replacing the V1 backup; do not describe the old backup as V2. Keep V1 downloadable or documented during migration.

Engine validates manifest and filename, downloads only allowed GitHub raw script URLs, writes to Scriptable's own document directory, verifies bytes as text, and never executes the downloaded script. Matching receipt confirms readback, not Home Screen widget creation. No physical iOS test has been performed by the developer tools.

Official references:
- https://support.apple.com/en-us/guide/shortcuts/apd624386f42/ios
- https://support.apple.com/en-us/guide/shortcuts/apdcd7f20a6f/ios
- https://docs.scriptable.app/filemanager/
- https://docs.scriptable.app/script/
