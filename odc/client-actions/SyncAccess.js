// Client action: SyncAccess
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Outputs: Supported (Boolean). iOS asks BioStar Air for the latest access now. Android returns Supported = False
// and relies on the SDK hourly sync.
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
  plugin.sync().then(function (r) { $parameters.Supported = !!r.supported; $parameters.Success = true; $resolve(); }).catch(fail);
}
