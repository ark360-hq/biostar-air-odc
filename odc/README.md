# BioStarAir ODC mobile library

Generic OutSystems ODC mobile library for the BioStar Air phone key. No business logic: the app passes in the API
host, API key, activation token and site id.

- [mvp-runbook.md](mvp-runbook.md): the steps to a door opening from an ODC app on iPhone and Android
- [demo-app-spec.md](demo-app-spec.md): the one-screen demo app used for the MVP test
- [developer-guide.md](developer-guide.md): setup, inputs your app supplies, flows, MABS build, testing, open questions
- [server-connector.md](server-connector.md): `IssueActivateToken` build sheet
- [reference.md](reference.md): client actions and error codes
- [plugin-js-contract.md](plugin-js-contract.md): the Capacitor plugin's JS API this library calls
- [extensibility-configuration.json](extensibility-configuration.json): paste into the library's extensibility configuration
- [buildAction.json](buildAction.json): build action adding the iOS background modes (library resource)
- [client-actions/](client-actions/): one JavaScript node per client action, plus the BioStarAirEvents block
