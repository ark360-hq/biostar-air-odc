// Client action: ActivateKey
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: ActivateToken (Text). Outputs: Status (Text: ready).
// Call only when GetKeyStatus says HasKey = False, or when your app has a new token. A used token fails with TOKEN_CONSUMED.
// Never log or store the token in an ODC variable that outlives this flow.
// MABS exposes Capacitor plugins on window.CapacitorPlugins; window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.BioStarAir) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BioStarAir);
$parameters.Success = false;
$parameters.ErrorCode = "";
$parameters.ErrorMessage = "";
function fail(e) {
  $parameters.ErrorCode = (e && e.code) || "SDK_ERROR";
  $parameters.ErrorMessage = (e && e.message) || "The BioStar Air plugin failed.";
  $resolve();
}
if (!plugin) {
  fail({ code: "PLUGIN_UNAVAILABLE", message: "The BioStar Air plugin is not in this build. Generate a new mobile package with MABS 12 or later." });
} else {
  plugin.activateKey({ activateToken: $parameters.ActivateToken, timeoutMs: 30000 })
    .then(function (r) { $parameters.Status = r.status; $parameters.Success = true; $resolve(); })
    .catch(fail);
}
