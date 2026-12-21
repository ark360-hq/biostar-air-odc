// Client action: GetKeyStatus
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Outputs: HasKey (Boolean), UserCount (Integer). Read from the SDK's own user list.
// Call after Initialise. If HasKey is True, this phone already holds a key and ActivateKey is not needed.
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
  plugin.getKeyStatus().then(function (r) {
    $parameters.HasKey = !!r.hasKey;
    $parameters.UserCount = r.userCount || 0;
    $parameters.Success = true;
    $resolve();
  }).catch(fail);
}
