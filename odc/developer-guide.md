# BioStar Air for OutSystems ODC: developer guide

Draft 3, 1 December 2026. Items marked **[GUESS]** have not been checked against a real ODC tenant or MABS
build. Items marked **[ODC docs]** were checked against the official ODC documentation on 1 December 2026 but not
yet on a real build.

**Doing the first build?** Follow [mvp-runbook.md](mvp-runbook.md), [demo-app-spec.md](demo-app-spec.md), [server-connector.md](server-connector.md) and [reference.md](reference.md). The MVP is both phones, the full library, and a server-issued token.

This guide explains how to add a BioStar Air phone key to an OutSystems Developer Cloud (ODC) mobile app. A
user holds their phone to a door reader, or walks up to it hands-free, and the door opens.

## 1. How the pieces fit

The library is a thin, generic wrapper. It holds no business logic, calls no backend and knows nothing about
your users. Your app supplies the BioStar Air values; the library hands them to the SDK and reports what the
SDK says.

```
Your ODC mobile app (screens, sign-in, your backend calls)
  │  passes ApiHost, ApiKey, ActivateToken, SiteId
  ▼
BioStarAir mobile library (this library)
  ├─ client actions: JavaScript nodes calling window.CapacitorPlugins.BioStarAir [ODC docs]
  ├─ BioStarAirEvents block: turns plugin events into ODC block events
  └─ extensibility configuration: npm package, permissions, iOS background modes
  │  bundled by MABS 12+ into the native build
  ▼
@ark360/capacitor-biostar-air (Capacitor plugin)
  └─ Suprema Airfob Space SDK (Android 1.0.24, iOS 1.0.22)
        │  Bluetooth / NFC
        ▼
     BioStar Air door reader
```

### What your app must supply

| Input | What it is | Used by |
|---|---|---|
| `ApiHost` | The BioStar Air API host for the site, with `https://` (the SDK default is `https://sp-api.airfob.com`; regional or demo hosts differ) | `Initialise` |
| `ApiKey` | The BioStar Air mobile (phone) API key for the site | `Initialise` |
| `ActivateToken` | A one-use token that adds one user's phone key to this phone | `ActivateKey` |
| `SiteId` | The BioStar Air site id (an integer) | `OpenNearest` |

Where these come from is your app's business. In most designs:

- The API host and key are per site and are configured in your backend, never in the app, a site property or an
  extensibility setting. Your backend returns them to the signed-in user.
- The activation token is issued server-side by the BioStar Air cloud API when the user's mobile credential is
  activated (`POST /users/activate` on the site's BioStar Air API, called with that site's server credentials).
  **[GUESS]** This is the call the reference implementation in btros uses; check Suprema's API documents for the
  exact request.
- Each token works once. If your backend can hand out the same token again, your app must not re-send a used
  token: check `GetKeyStatus` first (section 5), or remember a hash of the token it used.

## 2. Before you start

- **MABS 12.0 or later**, building for **Capacitor** (the default from MABS 12). Earlier MABS versions build
  Cordova only and will not include this plugin.
- **ODC Studio 1.5.28 or later**, for extensibility configuration validation.
- **Real phones.** Bluetooth door access does not work in the browser, ODC preview or a simulator. Every plugin
  change needs a new mobile package.
- **Apple Developer Program membership** (paid) with a distribution certificate and a provisioning profile for the
  app's bundle id. A free personal team will not do. Turn on Push Notifications
  for the app id: the SDK's `addUser` failed on a development build without the push entitlement in the reference app
  **[GUESS: confirm the SDK itself needs push]**.
- **Android signing keystore** for release builds.
- **Access to the plugin package.** MABS installs a public wrapper copy that holds no SDK. The licensed binaries stay in the private store and are fetched at build time (section 3, [docs/setup-sdk-access.md](../docs/setup-sdk-access.md)).
- **A BioStar Air test site** with a mobile API key, a door reader you can stand next to, and a way to issue an
  activation token for a test user.

## 3. Make the plugin reachable by MABS (MVP hosting)

The working repository stays private. MABS installs a public wrapper copy that holds no SDK (ADR-0004). The public copy is not pushed until the owner says yes.

1. Keep the licensed binaries on private `release/v0.1.1` (`e3960223738a4a95f1c98ed4e4cebca579e94a87`). That tree holds the unmodified SDK, `NOTICE.md` and the SHA-256 list.
2. After the owner says yes, publish the wrapper copy from `scripts/export-public.sh`. Pin `PluginSource` to a tag on that public copy, for example `https://github.com/ark360-hq/biostar-air-odc#v0.1.0`. The public repository name is confirmed at that yes.
3. Create a GitHub **fine-grained personal access token** with read-only Contents access to the private working repository, and an expiry date. Store it in secret setting `BioStarSdkToken`. The extensibility configuration passes that secret to the build action as `BIOSTAR_SDK_TOKEN`.
4. The extensibility configuration reads `PluginSource`: `"npm": "$extensibilitySettings.PluginSource"`.
5. On Android, `android/build.gradle` runs `scripts/fetch-sdk.mjs` when `SpaceSDK.aar` is missing. On iOS, the build action adds a build phase that runs the same script. Whether that iOS phase runs before Swift Package Manager needs the XCFramework is still to verify on the first MABS iOS build.
6. Rotate `BioStarSdkToken` when it expires. Treat every ODC source download as a secret after a successful build.

When the SDK is updated, refresh the private release, then change only the public tag in `PluginSource`.

## 4. Create the library

1. In ODC Studio, create a new **Mobile library** called `BioStarAir`.
2. Open the library's **Extensibility configuration** and paste
   [`extensibility-configuration.json`](extensibility-configuration.json). It:
   - installs the plugin from the `PluginSource` setting (`buildConfigurations.capacitor.source.npm`, section 3).
     Always point it at a tag, never a branch.
   - lists the Android permissions (Bluetooth scan, connect and advertise, fine, coarse and background location,
     foreground service, wake lock, notifications, NFC). The plugin's own Android manifest already merges these,
     so the list is there to make them visible in ODC, not because the build needs it.
   - declares the iOS usage descriptions for Bluetooth, location (when in use and always) and NFC, each read from
     an extensibility setting so the wording can change in ODC Portal without a library change.
   - runs the build action [`buildAction.json`](buildAction.json) to add the iOS background modes
     (`bluetooth-central`, `bluetooth-peripheral`, `fetch`, `remote-notification`, the same as the BTR OS reference
     app) that background and hands-free scanning need, to write `biostarSdkToken` into Android `variables.gradle`,
     and to add the iOS SDK fetch build phase. A Capacitor plugin cannot add Info.plist keys itself, so a
     build action is the place for them. **[ODC docs]** Build actions are JSON with `platforms.ios.plist[].entries`,
     the file is added under the library's **Resources** with Deploy Action **Deploy to Target Directory**, and the
     configuration refers to it as `$resources.buildAction.json` without quotes (so the configuration is not strict
     JSON; ODC Studio accepts it). **[GUESS]** That a library, not only an app, may
     declare a build action: if ODC Studio or the first MABS build rejects it, record the gap.
   - has an empty `pluginConfigurations.capacitor` object, because the library schema requires `capacitor` or
     `cordova` there.
3. Add these **extensibility settings** (Text, with defaults the app can override in ODC Portal):

| Setting | Suggested default |
|---|---|
| `PluginSource` | none: set in ODC Portal to the public wrapper URL (section 3) |
| `BioStarSdkToken` (Secret) | none: set in ODC Portal. Read-only token for the private SDK store |
| `BluetoothUsageDescription` | `Uses Bluetooth to find nearby doors and open them with your phone key.` |
| `LocationUsageDescription` | `Uses your location to find nearby doors for phone key access.` |
| `BackgroundLocationUsageDescription` | `Uses your location in the background so doors can open hands-free.` |
| `NfcUsageDescription` | `Uses NFC to open doors when you tap your phone on a reader.` |

4. Create the client actions below. Each is one JavaScript node; the code is in [`client-actions/`](client-actions/).
   Add the listed input and output parameters to the client action first, then paste the code. Every action except
   `CheckPlugin` also has `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text) outputs. Mark them all
   **Public**.
5. Create the `NearbyReader` structure: `Serial` (Text), `Rssi` (Integer), `LastSeen` (Long Integer).
6. Create the `BioStarAirEvents` block (section 6).
7. Publish. ODC asks every app to credit its plugins, usually on an About screen. Use "Suprema Airfob Space
   SDK, proprietary" (see the plugin's `NOTICE.md`). Do not quote the LICENSE file inside the iOS framework: it is
   a zlib licence for a bundled open-source part, not Suprema's terms.

### Client actions

| Action | Inputs | Outputs (besides Success, ErrorCode, ErrorMessage) | What it does |
|---|---|---|---|
| `CheckPlugin` | none | `IsAvailable` | True only in a native build that contains the plugin |
| `Initialise` | `ApiHost`, `ApiKey`, `AppName`, `AppVersion`, `ForegroundMessage` (optional), `HandleSdkPrompts` (default True) | none | Starts the SDK for a site. Call on every app start once you have the inputs. With `HandleSdkPrompts` on, Android raises the system prompts the SDK asks for by itself |
| `GetKeyStatus` | none | `HasKey`, `UserCount` | Whether the SDK already holds a key on this phone |
| `ActivateKey` | `ActivateToken` | `Status` (`ready`) | Adds the user's phone key to the SDK |
| `CheckScanAccess` | none | `Blocker` | What stops the phone scanning: `none`, `bluetoothOff`, `bluetoothPermission`, `locationPermission`, `backgroundLocation`, `batteryOptimisation` |
| `RequestScanAccess` | `Blocker` | none | Shows the system prompt or settings page for that blocker |
| `StartScan` | `Background`, `HandsFree`, `Sensitivity` (default 3) | none | Starts looking for readers |
| `StopScan` | none | none | Stops looking |
| `OpenNearest` | `SiteId` (Integer) | `Outcome`, `ErrorName`, `SdkErrorCode`, `ErrorPosition` | Asks the nearest reader to open and waits up to 15 seconds for its answer |
| `GetNearbyReaders` | none | `Count`, `StrongestRssi`, `NearestSerial`, `ReadersJson` | Readers seen in the last 6 seconds. Deserialise `ReadersJson` to a `NearbyReader` list |
| `SyncAccess` | none | `Supported` | iOS only: fetch the latest access now. Android syncs about once an hour |

## 5. The key set-up flow

Run this on every app start once your app has the inputs, and again whenever your app gets a new token.

1. `CheckPlugin`. If false, hide the phone key features and stop.
2. Get `ApiHost`, `ApiKey` and `ActivateToken` from your own backend. If the site has no key, do not call
   `Initialise`.
3. `Initialise` with the host, key, your app name and app version.
4. `GetKeyStatus`. If `HasKey` is true, the phone already holds a key: skip to step 6.
5. `ActivateKey` with the token.
   - `ready`: the key was added on this phone.
   - `TOKEN_CONSUMED`: the token was used on another phone or a previous install. Your app needs a new token from
     its backend, then calls `ActivateKey` again. **[GUESS]** The plugin detects this from the SDK's "has been
     used" message.
6. `CheckScanAccess`. While the blocker is not `none`, explain why in plain words and call `RequestScanAccess`.
   Ask for background location only if the user turns on hands-free.
7. `StartScan` with `Background` and `HandsFree` as your app needs.
8. On iOS, `SyncAccess` when your app knows the user's access has changed, or when the key screen opens.

Do not block your app's sign-in on any of these steps. If one fails, show the key as "not ready" with the reason
and let the rest of the app work.

## 6. Opening doors

There are two ways a door opens. Support both.

- **Tap or hands-free.** Once scanning, the SDK tries by itself when the phone is held to a reader, or, with
  hands-free on, when the user walks up. The app learns the result only through the `authResult` event, so put
  the `BioStarAirEvents` block on the key screen (or the app layout) and handle `OnAuthResult`.
- **Open button.** `OpenNearest` with the site id. Use `GetNearbyReaders` to enable the button only when `Count`
  is above zero, and to show which reader is closest. The reference app treats a reader as near at -70 dBm or
  stronger (`StrongestRssi` closer to zero); tune this for your doors.

Show "Door opened" only when `Outcome` is `accepted`. When it is `failed`, `ErrorName` says why. The library
passes the SDK's values through unchanged; the wording is yours. Suggested wording, with meanings that are
**[GUESS]** until checked against Suprema's documents:

| ErrorName | Likely meaning | Suggested wording |
|---|---|---|
| `ACCESS_LEVEL_ERROR` | The user has no access to this door | You don't have access to this door |
| `INVALID_PERIOD` | Outside the user's access schedule or validity dates | This door isn't available to you right now |
| `INVALID_CARD` | The phone key is not valid on this reader | Your key wasn't accepted |
| `REJECTED_BY_DEVICE` | The reader refused the key | Your key wasn't accepted |
| `TIMEOUT` | The reader did not answer in time | The door didn't answer. Move closer and try again |
| `NO_INPUT_DEVICE_TNA`, `NO_INPUT_MOBILE_TNA` | A time and attendance input was expected | Choose an attendance option on the reader and try again |
| `UNKNOWN` | Anything else | Something went wrong. Try again |

### The BioStarAirEvents block

- Events: `OnAuthResult(Outcome, ErrorName, SdkErrorCode, ErrorPosition)`, `OnUserStatusChanged(Status)`, `OnSdkError(Code, Message)`.
- Client actions `RaiseAuthResult`, `RaiseUserStatusChanged` and `RaiseSdkError`, each with the same inputs as its
  event, that only trigger the event.
- A local variable `ListenerId` (Text).
- `OnReady`: JavaScript node from [`BioStarAirEvents.OnReady.js`](client-actions/BioStarAirEvents.OnReady.js), with
  an output `ListenerId`, then an Assign of that output to the local variable.
- `OnDestroy`: JavaScript node from [`BioStarAirEvents.OnDestroy.js`](client-actions/BioStarAirEvents.OnDestroy.js),
  with an input `ListenerId` set from the local variable. Each block instance removes only its own listeners, so a
  screen change cannot remove the new screen's listeners.
- Use one instance per screen. **[GUESS]** `$actions` in a block's JavaScript node can call the block's own client
  actions in ODC, as it can in OutSystems 11. Confirm in ODC Studio.

## 7. Errors

| ErrorCode | Meaning | What the app should do |
|---|---|---|
| `PLUGIN_UNAVAILABLE` | Not a native build, or the plugin is missing | Hide the phone key features |
| `NOT_INITIALISED` | `Initialise` was not called or failed | Run the set-up flow again |
| `INVALID_ARGUMENT` | A missing host, key, token or site id | Developer error. Check the inputs your app passes |
| `ACTIVATE_FAILED` | The SDK refused the token | Get a new token and try again |
| `TOKEN_CONSUMED` | Token already used elsewhere | Get a new token |
| `TIMEOUT` | No answer from the SDK or reader in time | Ask the user to try again |
| `PERMISSION_DENIED` / `BLUETOOTH_OFF` | Scanning is blocked | `CheckScanAccess`, then `RequestScanAccess` |
| `SDK_ERROR` | Anything else from the SDK | Show a general error and log the code only |
| `UNSUPPORTED` | Not available on this platform | Hide the feature |

Log the error code and name only. Never log the API key or activation token.

## 8. Signing out

Call `StopScan`. Neither SDK can remove its local user, so the phone keeps the key until the app is uninstalled.
Revoking or suspending the user in BioStar Air is what actually stops the door opening. A phone can hold one user
per BioStar Air site. If a second user signs in on the same phone, expect the SDK to refuse or replace the first
user **[GUESS: test this]**.

## 9. Build with MABS

1. Publish `BioStarAir`, add it as a dependency of the app, and publish the app.
2. In ODC Portal, open the app, go to **Distribute**, and generate an Android and an iOS package.
3. Pick **MABS 12** or later and **Capacitor**. "Always use the latest stable version" also picks Capacitor.
4. Android: choose a debug build for testing, or upload the keystore for release.
5. iOS: the app's deployment target must be iOS 15 or later (the SDK's minimum). **[GUESS]** That MABS 12
   already uses 15 or later; if the build complains about the deployment target, raise it in the app's
   extensibility configuration. Upload the distribution certificate (`.p12`) and the provisioning profile. Use an Ad Hoc or Development
   profile that lists the test phones, or TestFlight through App Store Connect.
6. If the build fails while fetching the plugin, check the npm reference and registry access first.
7. If the Android build fails on duplicate classes or Room or SQLCipher versions, another plugin is bringing its
   own copy. The SDK needs Room 2.8 and SQLCipher 4.10. Remove the other plugin or align versions in the Capacitor
   plugin's Gradle file.
8. Install on a real phone. There is no preview for native plugins.

## 10. Test checklist

On one iPhone and one Android phone, with a test site and reader:

1. Fresh install, `Initialise` and `ActivateKey` return success with `ready`.
2. Kill and reopen the app and run the flow again. `GetKeyStatus` returns `HasKey` true, so `ActivateKey` is skipped.
3. Hold the phone to the reader. The door opens and `OnAuthResult` fires with `accepted`.
4. Press Open near the reader. Same result.
5. Remove the user's access in BioStar Air, then `SyncAccess` (iOS) or wait up to an hour (Android). The door
   refuses with `Outcome` `failed` and `ErrorName` `ACCESS_LEVEL_ERROR`.
6. Turn Bluetooth off. `CheckScanAccess` returns `bluetoothOff`.
7. Hands-free on, app in the background, walk to the door.
8. Use the same token on a second phone. `ActivateKey` fails with `TOKEN_CONSUMED`.
9. In the browser or ODC preview, `CheckPlugin` returns false and nothing else throws.

## 11. Privacy and security

- The activation token and API key are credentials. The library never stores or logs them; keep them out of your
  app's logs, analytics, crash reports and long-lived client variables too.
- Fetch them from your backend at run time. Never put them in the app, site properties or extensibility settings.
- Ask for each permission when the user first needs it and say why in plain words. Background location is only
  needed for hands-free.
- The library collects no personal information. Door events stay in BioStar Air.
- Pin the plugin version, and review each plugin update before building.
- Use the SDK responsibly. The public wrapper holds no SDK. Ship the SDK files exactly as Suprema
  supplied them with their notices intact, and never build an API key, activate token or SDK fetch token into the plugin or the library.

## 12. Known limits

- BLE and NFC phone key only. Link passes, lifts and intercom are not in the SDK.
- Android has no forced sync. Access changes can take up to an hour.
- One user per BioStar Air site per phone.
- No remove-user call. Uninstall is the only way to clear the SDK's local user.
- Every plugin change needs a new native build.

## 13. Open questions

1. **[GUESS]** Whether the first MABS Android and iOS builds fetch the private SDK with `BioStarSdkToken` (section 3). Check on the first build.
2. **[GUESS]** Whether a library may declare a build action (the format itself is from the ODC docs).
3. **[GUESS]** Whether the SDK needs the push entitlement.
4. **[GUESS]** `$actions` from a block's JavaScript node in ODC.
5. **[GUESS]** What the SDK does when a second user signs in on the same phone.
6. **[GUESS]** The exact BioStar Air call a backend uses to issue an activation token.
7. Suprema's SDK documents, to check the error names and background behaviour above.
