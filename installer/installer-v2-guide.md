# Installer V2 candidate

The website now expects a matching V2 output receipt. The current iCloud share is still V1. Do not advertise V2 verification as working until the new shortcut has been shared and tested.

1. Keep a backup of the current shortcut. Create a shortcut named exactly `andyveloper Installer` (rename the old copy first). Accept text as Shortcut Input.
2. If Shortcut Input has no value, Open URL: https://andyveloper97.github.io/sticky-note-widget/ and Stop Shortcut.
3. Otherwise use Scriptable **Run Inline Script**. Paste the full code in [installer-v2-inline.js](installer-v2-inline.js). Set Parameter to the original **Shortcut Input** magic variable; Run In App off for the first test.
4. Add **Stop and Output**, using the result of Run Inline Script, with Do Nothing if no output destination is supplied. Do not add Open App, notifications or debug displays.
5. Test from Safari. The site only records a confirmed installation after receiving `ANDY_V2_OK:<product-id>` for a matching request.
6. Verify the script in Scriptable, then share the tested shortcut and export a signed .shortcut backup if available.

The engine writes into Scriptable's iCloud documents directory, reads back the exact text, and never executes downloaded code. iCloud permission and clean-device tests are still required. No signed .shortcut is included.

References: https://support.apple.com/en-ca/guide/shortcuts/apdcd7f20a6f/ios ; https://docs.scriptable.app/filemanager/
