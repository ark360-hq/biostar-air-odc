// Client action: GetNearbyReaders
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Outputs: Count (Integer), StrongestRssi (Integer, dBm), NearestSerial (Text), 
// ReadersJson (Text). Deserialise ReadersJson into a List of NearbyReader {Serial Text, Rssi Integer, LastSeen Long Integer}.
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
  plugin.getNearbyReaders().then(function (r) {
    $parameters.Count = r.count;
    $parameters.StrongestRssi = r.strongestRssi;
    $parameters.NearestSerial = r.nearestSerial || "";
    $parameters.ReadersJson = JSON.stringify(r.readers || []);
    $parameters.Success = true;
    $resolve();
  }).catch(fail);
}
