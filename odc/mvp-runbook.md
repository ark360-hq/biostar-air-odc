# BioStar Air ODC plugin: MVP runbook

21 December 2026. The MVP is done when an ODC mobile app built by MABS opens the test door on an iPhone and on an Android phone, using the generic `BioStarAir` library, a server-issued activate token, the public wrapper copy, and the private SDK fetch.

## Already done

- Capacitor plugin on `main`.
- Private `release/v0.1.1` at `e3960223738a4a95f1c98ed4e4cebca579e94a87` holds the unmodified SDK binaries.
- ODC library sources, connector reference, developer guide and this runbook.
- Public wrapper `https://github.com/ark360-hq/biostar-air-odc#v0.1.0`. A clone of that tag holds no SDK binary.

## Steps for the owner

### 1. Specs and custody

The specs for this lane are SPEC-0001 to SPEC-0005. ADR-0004 records the public wrapper split. The public copy is `https://github.com/ark360-hq/biostar-air-odc#v0.1.0`. A later refresh of that copy needs its own yes.

### 2. Reader

Record the reader, or record that none is available (SPEC-0001-R04). Test when needed.

### 3. ODC Studio: the library

Follow [developer-guide.md](developer-guide.md) section 4. Land every client action in `client-actions/` and the events block. Settings: `PluginSource` (`https://github.com/ark360-hq/biostar-air-odc#v0.1.0`), secret `BioStarSdkToken`, and the four usage-description texts.

### 4. ODC Studio: the connector and the demo

Build `IssueActivateToken` from [server-connector.md](server-connector.md). Build the demo from [demo-app-spec.md](demo-app-spec.md). The demo asks the server for the token. A named test person is allowed for the first test only.

### 5. MABS

Android debug first if needed, then iOS. Record Capacitor version, public wrapper fetch, private SDK fetch, AAR packaging and the Swift interface. Confirm the log does not print the SDK token. Confirm the public copy still holds no binary.

### 6. Door

Initialise, activate from the server, scan, open. Preview shows unavailable. A reused token returns `TOKEN_CONSUMED`. Record L3 evidence only from the phone and the reader.

## After the MVP

Hands-free, background scan, revoke UX, Forge, and MABS 13.
