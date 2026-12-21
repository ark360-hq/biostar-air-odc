# Setting up access to the BioStar Air SDK

Suprema supplies Airfob Space SDK Android 1.0.24 and iOS 1.0.22 as a licensed download. There is no GitHub Packages feed. The public 2.5.x line stays out (SPEC-0001-R02).

The working repository stays private. MABS installs a public wrapper copy that holds no SDK (ADR-0004). The MABS build then fetches the binaries from the private `release/v0.1.x` store.

| | SDK fetch token | Public wrapper URL |
| --- | --- | --- |
| Used | On the MABS build machine | As `PluginSource` |
| Purpose | Downloads the private AAR and XCFramework | Installs the wrapper |
| Comes from | A GitHub token that can read this private repository | The public copy, after the owner says yes |
| Stored in | Secret setting `BioStarSdkToken` | Setting `PluginSource` |

Neither token goes in git.

## On a developer Mac

Copy the licensed files in with `scripts/vendor-sdk.mjs`. See the README.

## In an ODC build

1. Set `PluginSource` to the public wrapper URL, pinned to a tag. The public copy does not exist until the owner says yes.
2. Set secret `BioStarSdkToken` in ODC Portal.
3. The extensibility configuration passes secret `BioStarSdkToken` to the build action as `BIOSTAR_SDK_TOKEN`. Android Gradle writes `biostarSdkToken` and `android/build.gradle` runs `scripts/fetch-sdk.mjs` when the AAR is missing. The iOS build phase runs the same script. The script checks `scripts/sdk-files.json`.
4. Treat the ODC source download as a secret. After a successful build it holds the unpacked SDK and the fetch token.

iOS fetch is still to verify on the first MABS iOS build. Build actions run after `cap sync`. If Swift Package Manager needs the XCFramework during that sync, the first iOS build records the gap.
