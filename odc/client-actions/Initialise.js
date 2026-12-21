// Client action: Initialise
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: ApiHost (Text), ApiKey (Text), AppName (Text), AppVersion (Text),
//         ForegroundMessage (Text, optional, Android notification text), HandleSdkPrompts (Boolean, default True). Supplied by your app from your own backend, never hard-coded.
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
  plugin.initialize({
    apiHost: $parameters.ApiHost,
    apiKey: $parameters.ApiKey,
    apiVersion: "v1",
    appName: $parameters.AppName,
    appVersion: $parameters.AppVersion,
    foregroundMessage: $parameters.ForegroundMessage || undefined,
    handleSdkPrompts: $parameters.HandleSdkPrompts !== false
  }).then(function (r) {
    $parameters.Success = !!(r && r.initialised);
    if (!$parameters.Success) { $parameters.ErrorCode = "SDK_ERROR"; $parameters.ErrorMessage = "The key service did not start."; }
    $resolve();
  }).catch(fail);
}
