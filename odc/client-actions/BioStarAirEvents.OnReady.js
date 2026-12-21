// Block: BioStarAirEvents, OnReady client action, JavaScript node.
// Block events: OnAuthResult(Outcome Text, ErrorName Text, SdkErrorCode Integer, ErrorPosition Integer),
//               OnUserStatusChanged(Status Text), OnSdkError(Code Text, Message Text).
// Block client actions (each only triggers the matching event): RaiseAuthResult, RaiseUserStatusChanged, RaiseSdkError.
// JavaScript node output: ListenerId (Text). After the node, assign it to the block's local variable ListenerId,
// which OnDestroy passes back so it removes only this instance's listeners. (On a screen change ODC can run the new
// screen's OnReady before the old screen's OnDestroy, so a single shared list would remove the new listeners.)
// MABS exposes Capacitor plugins on window.CapacitorPlugins; window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.BioStarAir) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BioStarAir);
var store = window.__bioStarAirListeners = window.__bioStarAirListeners || {};
var id = "bsa-" + Date.now() + "-" + Math.floor(Math.random() * 1e9);
var handles = [];
if (plugin) {
  handles.push(plugin.addListener("authResult", function (e) {
    $actions.RaiseAuthResult(e.outcome || "", e.errorName || "", e.errorCode || 0, e.errorPosition || 0);
  }));
  handles.push(plugin.addListener("userStatusChanged", function (e) {
    $actions.RaiseUserStatusChanged(e.status || "");
  }));
  handles.push(plugin.addListener("sdkError", function (e) {
    $actions.RaiseSdkError(e.code || "", e.message || "");
  }));
}
// Capacitor 3 and later return a Promise of each handle.
store[id] = handles;
$parameters.ListenerId = id;
