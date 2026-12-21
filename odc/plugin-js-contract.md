# BioStar Air Capacitor plugin: JS contract used by the ODC library

Agreed with the Capacitor plugin thread on 30 November 2026, revised the same day so the plugin exposes only what
the SDK does (no app policy). The plugin's `src/definitions.ts`
(in the plugin repo) is the source of truth; this file is the summary the
ODC client actions are coded against.

- Package: `@ark360/capacitor-biostar-air`, installed by MABS from the public wrapper copy (developer guide section 3). The SDK is fetched separately.
- Global: `window.CapacitorPlugins.BioStarAir` (MABS, per the ODC docs), with `window.Capacitor.Plugins.BioStarAir` as fallback
- Every method returns a Promise. A rejection carries `{ code, message }`.

| Method | Arguments | Resolves with |
|---|---|---|
| `isAvailable()` | none | `{ available }` (false on web and preview) |
| `initialize()` | `{ apiHost, apiKey, apiVersion = 'v1', appName, appVersion }` | `{ initialised }`. Adds `https://` when the host has no scheme |
| `activateKey()` | `{ activateToken, timeoutMs = 30000 }` | `{ status: 'ready' }` |
| `getKeyStatus()` | none | `{ hasKey, userCount }`, from the SDK's own user list |
| `startScan()` | `{ background, handsFree, sensitivity = 3, bluetooth = true, nfc = true }` | nothing |
| `stopScan()` | none | nothing |
| `openNearest()` | `{ siteId: number, timeoutMs = 15000 }` | `{ outcome: 'accepted' \| 'failed', errorName?, errorCode?, errorPosition? }` |
| `getNearbyReaders()` | none | `{ count, strongestRssi, nearestSerial, readers: [{ serial, rssi, lastSeen }] }` (strongest first) |
| `checkScanAccess()` | none | `{ blocker: 'none' \| 'bluetoothOff' \| 'bluetoothPermission' \| 'locationPermission' \| 'backgroundLocation' \| 'batteryOptimisation' }` |
| `requestScanAccess()` | `{ blocker }` | nothing |
| `sync()` | none | `{ supported }` (false on Android, where the SDK has no forced sync) |
| `checkPermissions()` / `requestPermissions()` | standard Capacitor, aliases `bluetooth`, `location`, `backgroundLocation`, `notifications` | permission states |

Remembering which token a phone has already used is the app's job, not the plugin's. `TOKEN_CONSUMED` maps the
SDK's own "has been used" rejection. Sign-out is `stopScan()`: neither SDK can remove its local user.

The plugin also exports `AUTH_ERROR_NAMES` and `authErrorName(position)`.

## Events (`addListener`)

| Event | Payload |
|---|---|
| `authResult` | `{ outcome, errorName, errorCode, errorPosition }`. Fires on every reader answer, including hands-free attempts the SDK makes by itself |
| `userStatusChanged` | `{ status }` |
| `readerNearby` | `{ serial, rssi }`, at most once a second per reader |
| `sdkError` | `{ code, message }` |

## Error codes

`NOT_INITIALISED`, `INVALID_ARGUMENT`, `ACTIVATE_FAILED`, `TOKEN_CONSUMED`, `TIMEOUT`, `PERMISSION_DENIED`,
`BLUETOOTH_OFF`, `SDK_ERROR`, `UNSUPPORTED`. The ODC library adds `PLUGIN_UNAVAILABLE` when the plugin is not in
the build.

`errorName` values: `UNKNOWN`, `INVALID_CARD`, `REJECTED_BY_DEVICE`, `TIMEOUT`, `ACCESS_LEVEL_ERROR`,
`INVALID_PERIOD`, `NO_INPUT_DEVICE_TNA`, `NO_INPUT_MOBILE_TNA` (Android `AuthError` order).
