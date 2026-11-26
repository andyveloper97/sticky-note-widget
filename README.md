# Sticky Note

A free, customizable Home Screen note widget for iPhone, built with Scriptable by **andyveloper**.

Three themes. Adjustable paper transparency. Separate notes with custom titles.

## Get started

Download **Sticky-Note.scriptable** from this repository's Releases section. The [Quick Start Guide (PDF)](Quick-Start-Guide.pdf) walks you through installation.

| File | Purpose |
| --- | --- |
| [Sticky-Note.scriptable](Sticky-Note.scriptable) | Importable Scriptable package |
| [Sticky-Note.js](Sticky-Note.js) | Complete JavaScript source; manual installation alternative |
| [Quick-Start-Guide.pdf](Quick-Start-Guide.pdf) | One-page illustrated-style setup guide |
| [SHA256SUMS.txt](SHA256SUMS.txt) | File integrity checks |

### Install on iPhone

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) from the App Store.
2. In Safari, download `Sticky-Note.scriptable` from the release assets. Find it in Files, open the Share menu, and choose Scriptable. Confirm the import if prompted.
3. Touch and hold the Home Screen. Add a Scriptable **Run Script** widget in your preferred size (start with Small or Medium).
4. Touch and hold that widget, select **Edit Widget**, then select **Sticky Note** under Script. Leave Parameter blank for the default note, or type a custom name.
5. Tap the widget to open the editor. Write your note and tap the disk icon to save. Close with the system X if it does not close automatically.

If the share option is unavailable, open `Sticky-Note.js` as raw text, copy the entire script, create a new script in Scriptable, paste it, and name it `Sticky Note`. Select that script in the widget settings. You do not need to edit the code.

### Make it yours

- Tap the palette icon to choose Yellow, White or Dark, and adjust transparency from 0% (solid paper) to 100% (clear paper).
- Tap **Done** in Appearance, then tap **Save** (disk icon) in the main editor to commit text and appearance together. Wait for the Saved message.
- Tap the bin to clear the draft, then Save and confirm if prompted. The X closes the editor; swiping down outside the writing area is a best-effort shortcut, not a guaranteed iOS gesture.

### Separate notes

Add more Scriptable widgets using the same script. Give each a different Parameter to keep notes and appearance separate. Example values:

| Parameter | Result |
| --- | --- |
| *(blank)* | Default Memo |
| `Groceries` | Separate note titled Groceries |
| `Travel Plans` | Separate note titled Travel Plans |
| `Work&Life` | Separate note titled Work&Life |
| `Work&Life,dark,50` | Same Work&Life note, with initial Dark theme and 50% transparency |

Names are case-insensitive for storage, up to 48 characters, and cannot contain commas. Changing a name selects a different stored note rather than renaming/migrating the old data. Reuse a name to display the same note in multiple widgets. For a note literally named `yellow`, `white`, `dark` or a number, use `note:yellow` or `note:50`. The reserved name `default` refers to the original Memo. Saved appearance for named notes takes precedence over initial parameters.

## Compatibility

For native transparency, use **Scriptable 1.8.1 or later and iOS 27.2 or later**. The script checks for the native transparency API and uses opaque paper on unsupported configurations. iOS may apply its own outlines, tint, or glass effect. The widget uses separate background and text layers; it does not implement Apple's glass renderer or require wallpaper screenshots.

The Home Screen preview shows a limited number of note lines; tap to read or edit the full note (up to 4,000 characters). iOS determines when the widget refreshes. A saved change may not appear on the Home Screen immediately. If a tap opens the Scriptable library instead of the editor, verify the selected script and try tapping again. The system X is the reliable manual close control. This release package has not yet been independently tested on a clean iPhone installation.

## Privacy and source review

The script stores note text and appearance through Scriptable's encrypted Keychain API. The package contains code and script metadata, not exported Keychain records. Named parameters are lookup identifiers, not passwords or encryption keys. Sharing the installation file does not itself share the author's saved notes.

The reviewed source does not contain an external note-upload endpoint, HTTP request code, or embedded external WebView assets. Its internal editor uses an in-app URL bridge to save notes and validates the incoming payload. It also reads back the saved record. Other scripts with access to the same Scriptable Keychain may be able to read or overwrite known entries. Visible widget text is not hidden from people who can view your Home Screen. No claim is made about Keychain backup/sync behavior, absolute security, or resistance to a compromised device. Avoid storing passwords or other highly sensitive information in a visible note.

Technical references: [Scriptable ListWidget](https://scriptable.app/docs/reference/listwidget/), [Scriptable Keychain](https://docs.scriptable.app/keychain/), [Scriptable arguments](https://scriptable.app/docs/reference/args/).

## Version 1.0.0

Initial public release package. Includes three themes, transparency, separate named notes and a note editor. JavaScript is unchanged from the reviewed Custom Title build; only the installation package's display name is standardized.

Free to use on your own device. Built by andyveloper. Scriptable is a separate app; this widget is not an official Apple or Scriptable product.
