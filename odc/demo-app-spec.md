# BioStar Air demo app (ODC): one-screen spec

21 December 2026. Purpose: prove the `BioStarAir` library and the Capacitor plugin open a real door from an ODC mobile app built by MABS, on iPhone and on Android. It is a test app, not a product. The MVP demo calls `IssueActivateToken` for the signed-in test person. A pasted tester token is a first-test shortcut only, and is never committed.

## App

| Property | Value |
|---|---|
| Type | ODC **Mobile app** |
| Name | `BioStarAirDemo` |
| App identifier (Android package / iOS bundle id) | `au.com.ark360.biostardemo` |
| Dependencies | The `BioStarAir` library: every client action, the `NearbyReader` structure and the `BioStarAirEvents` block |
| Version text passed to `Initialise` | `0.1.2` |
| Screens | `Home` only (anonymous access) |
| Distribution | MABS 12 or later, Capacitor, Android and iOS |

## Client variables (remembered between launches)

| Name | Type | Why |
|---|---|---|
| `ApiHost` | Text | Saves retyping. Not a secret |
| `SiteId` | Integer | Saves retyping. Not a secret |

The API key and the activation token are **never** stored: they live in screen local variables only and are cleared
when the screen closes.

## Home screen

### Local variables

`ApiKey` (Text), `ActivateToken` (Text), `IsAvailable` (Boolean), `KeyText` (Text, default `Unknown`),
`ReaderText` (Text, default `No readers yet`), `DoorText` (Text), `Log` (Text), `ListenerId` is inside the block.

### Layout, top to bottom

1. Title "BioStar Air demo" and a line: "Test app. Paste values for a test user only."
2. **Plugin banner**: when `IsAvailable` is False, a warning "Phone key needs the installed app. It does not work in the
   browser or preview." and every button below is disabled.
3. **Inputs** (each with a visible label):
   - BioStar Air host → client variable `ApiHost`
   - Phone API key → `ApiKey` (input type Password)
   - Activation token → `ActivateToken` (input type Password)
   - BioStar Air site ID → client variable `SiteId` (input type Number)
4. **Status**: "Key: " + `KeyText`; "Readers: " + `ReaderText`; "Door: " + `DoorText`.
5. **Buttons** in a two-column grid, each at least 48 dp high:
   1. Initialise
   2. Permissions
   3. Activate key
   4. Start scan
   5. Readers
   6. Stop scan
   7. **Open door** (full width, primary colour, largest)
   8. Copy log, Clear log
6. **Log**: an expression showing `Log`, newest line first, monospace, selectable.
7. Footer: "Door access by Suprema Airfob Space SDK, proprietary." (ODC asks apps to credit their plugins.)
8. One `BioStarAirEvents` block instance anywhere on the screen.

### Screen actions

Every action ends with `AddLog(Step, Detail)`: prepend `HH:MM:SS  Step  Detail` to `Log`, keep the last 50 lines.
Never put `ApiKey` or `ActivateToken` in `Detail`. Failures log `ErrorCode` and `ErrorMessage` only.

| Action | Steps |
|---|---|
| `OnReady` (screen) | `CheckPlugin` → `IsAvailable`. Log `plugin available` or `plugin missing` |
| `Initialise` | Require host, key and site id (feedback message if blank). `Initialise(ApiHost, ApiKey, "BioStar Air demo", "0.1.2", "Door access active", True)`. Then `GetKeyStatus` → `KeyText` = `On this phone` when `HasKey`, else `Not added` |
| `Permissions` | Loop at most 4 times: `CheckScanAccess`; if `Blocker` = `none` stop; else log the blocker, `RequestScanAccess(Blocker)`. Finish with one more `CheckScanAccess` and log its blocker. Do not ask for `backgroundLocation` (the demo does not use hands-free) |
| `ActivateKey` | `GetKeyStatus`; if `HasKey`, log `already on this phone` and stop. Else require a token, `ActivateKey(ActivateToken)`. On success set `KeyText` = `On this phone` and clear `ActivateToken`. On `TOKEN_CONSUMED` show "That token was already used. Get a new one." |
| `StartScan` | `StartScan(Background False, HandsFree False, Sensitivity 3)` |
| `Readers` | `GetNearbyReaders` → `ReaderText` = `Count` + " nearby, strongest " + `StrongestRssi` + " dBm (" + `NearestSerial` + ")", or `None in range` when `Count` = 0 |
| `StopScan` | `StopScan` |
| `OpenDoor` | Require site id. `DoorText` = `Opening...`. `OpenNearest(SiteId)`. When `Success` and `Outcome` = `accepted`: `DoorText` = `Opened`, success feedback "Door opened". When `Outcome` = `failed`: `DoorText` = the wording for `ErrorName` from developer guide section 6, error feedback. When not `Success`: `DoorText` = `ErrorCode` |
| `CopyLog` | Copy `Log` to the clipboard (a one-line JavaScript node: `navigator.clipboard.writeText($parameters.Text)`) and show "Log copied" |
| `ClearLog` | `Log` = "" |
| Block `OnAuthResult` handler | Log `authResult` with `Outcome` and `ErrorName`. When `accepted`, `DoorText` = `Opened (tap)` |
| Block `OnUserStatusChanged` handler | Log `userStatus` with `Status` |
| Block `OnSdkError` handler | Log `sdkError` with `Code` |

Disable each button while its action runs, so a double tap cannot start two calls.

## Accessibility

Visible labels on every input, buttons with text (no icon-only buttons), colour never the only signal (the door
result is text), log container announced politely (`aria-live="polite"` attribute on the log container), minimum
touch target 48 dp, works at 200% text size.

## Pass mark (Android, at the test door)

1. App opens, log shows `plugin available`.
2. Initialise OK, Key shows `Not added` on a fresh install.
3. Permissions end with blocker `none`.
4. Activate key OK, Key shows `On this phone`.
5. Start scan OK; Readers shows 1 or more near the reader.
6. **Open door: the door opens and Door shows `Opened`.**
7. Hold the phone to the reader without touching the screen: the door opens and the log shows `authResult accepted`.
8. Close and reopen the app, Initialise: Key shows `On this phone` without a new token.

Optional: remove the user's access level and confirm `ACCESS_LEVEL_ERROR` (Android can take up to an hour).

## Out of scope

Sign-in, any backend or BTR OS call, hands-free and background scanning, iOS (until the Apple certificate is
ready), styling beyond the default theme, release signing, store publishing.
