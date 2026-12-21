// Client action: OpenNearest
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: SiteId (Integer, the BioStar Air site id the user belongs to, supplied by your app).
// Outputs: Outcome (Text: accepted | failed), ErrorName (Text), SdkErrorCode (Integer), ErrorPosition (Integer).
// The SDK's numeric error code is output as SdkErrorCode so it does not clash with the common ErrorCode (Text).
// Success means the plugin answered. Check Outcome = "accepted" before telling the user the door opened.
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
  plugin.openNearest({ siteId: $parameters.SiteId, timeoutMs: 15000 })
    .then(function (r) {
      $parameters.Outcome = r.outcome;
      $parameters.ErrorName = r.errorName || "";
      $parameters.SdkErrorCode = r.errorCode || 0;
      $parameters.ErrorPosition = r.errorPosition || 0;
      $parameters.Success = true;
      $resolve();
    }).catch(fail);
}
