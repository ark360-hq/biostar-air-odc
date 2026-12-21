// Block: BioStarAirEvents, OnDestroy client action, JavaScript node.
// JavaScript node input: ListenerId (Text), set from the block's local variable ListenerId.
// MABS exposes Capacitor plugins on window.CapacitorPlugins; window.Capacitor.Plugins is the plain Capacitor fallback.
// Stored handles are cleared even when the plugin is missing, so a preview close still drops this instance.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.BioStarAir) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BioStarAir);
var store = window.__bioStarAirListeners || {};
var handles = store[$parameters.ListenerId] || [];
handles.forEach(function (h) {
  Promise.resolve(h).then(function (handle) { if (handle && handle.remove) { handle.remove(); } });
});
delete store[$parameters.ListenerId];
