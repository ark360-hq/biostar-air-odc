# BioStar Air library reference

What to look up after [developer-guide.md](developer-guide.md). Plugin id `BioStarAir`. SDK pin: Android 1.0.24, iOS 1.0.22.

## Client actions

| Action | Plugin call |
| --- | --- |
| `CheckPlugin` | `isAvailable` |
| `Initialise` | `initialize` |
| `RequestScanAccess` | `requestScanAccess` |
| `CheckScanAccess` | `checkScanAccess` |
| `ActivateKey` | `activateKey` |
| `GetKeyStatus` | `getKeyStatus` |
| `StartScan` | `startScan` |
| `StopScan` | `stopScan` |
| `OpenNearest` | `openNearest` |
| `GetNearbyReaders` | `getNearbyReaders` |
| `SyncAccess` | `sync` |

The events block listens for `authResult`, `userStatusChanged`, `readerNearby` and `sdkError`.

## Error codes

Plugin rejections: `NOT_INITIALISED`, `INVALID_ARGUMENT`, `ACTIVATE_FAILED`, `TOKEN_CONSUMED`, `TIMEOUT`, `PERMISSION_DENIED`, `BLUETOOTH_OFF`, `SDK_ERROR`, `UNSUPPORTED`, `UNIMPLEMENTED` on the web.

Library preview: `PLUGIN_UNAVAILABLE`, or `CheckPlugin` returns `IsAvailable` false.

AuthError names: `UNKNOWN`, `INVALID_CARD`, `REJECTED_BY_DEVICE`, `TIMEOUT`, `ACCESS_LEVEL_ERROR`, `INVALID_PERIOD`, `NO_INPUT_DEVICE_TNA`, `NO_INPUT_MOBILE_TNA`.

## Server action

`IssueActivateToken` returns `ActivateToken`, `ApiHost`, `SdkKey` and `SiteId`. See [server-connector.md](server-connector.md).
