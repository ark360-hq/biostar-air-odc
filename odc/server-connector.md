# Build sheet: server connector

How to build the server side in ODC Studio. `connector-reference/index.ts` is the same logic in TypeScript. Build it in an ODC app with server actions, not in the mobile library.

The activate path is still to verify on a live demo call. The first test may use Developer Portal demo host `https://sp-demo-api.airfob.com/v1`.

## Settings

| Setting | Secret | Value |
| --- | --- | --- |
| `BioStarApiHost` | No | Demo: `https://sp-demo-api.airfob.com/v1` |
| `BioStarClientId` | Yes | API access key. Starts with `bsa_ac_` |
| `BioStarClientSecret` | Yes | Secret key. Shown once |
| `BioStarSdkKey` | Yes | Mobile SDK key for the site |
| `BioStarSiteId` | No | Site id as text |

Type the values into ODC Portal. Never commit them.

The Developer Portal API key and the site API Credentials key are different values.

## Mapping

The server maps the signed-in ODC user to a BioStar Air user number. A client-supplied user id is ignored.

Example mapping for a first test only: `user-example-001` maps to BioStar user `42`. Mark that shortcut test only.

## IssueActivateToken

1. Read the ODC session. If there is no session, return `NO_SESSION`.
2. Look up the BioStar user for that session. If there is none, return `USER_NOT_MAPPED`.
3. `POST {BioStarApiHost}/oauth/token` with `client_id` and `client_secret`. Reuse the token until 60 seconds before `expires_in`. One in-flight token request per host.
4. `POST {BioStarApiHost}/users/activate` with the mapped user. Send it once. On timeout, return `ACTIVATE_UNKNOWN`.
5. Return `ActivateToken`, `ApiHost`, `SdkKey` and `SiteId`. Do not return the secret or the Bearer token.

Logs hold the error code and the BioStar user number only.

## After TOKEN_CONSUMED

Call `IssueActivateToken` again. Do not reuse the old token.
