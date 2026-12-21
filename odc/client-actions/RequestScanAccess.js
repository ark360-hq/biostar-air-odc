// Client action: RequestScanAccess
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: Blocker (Text, from CheckScanAccess). Shows the operating system prompt or settings page for that blocker.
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
  plugin.requestScanAccess({ blocker: $parameters.Blocker })
    .then(function () { $parameters.Success = true; $resolve(); }).catch(fail);
}
