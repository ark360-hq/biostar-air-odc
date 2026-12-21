// Client action: CheckPlugin
// JavaScript node. Outputs: IsAvailable (Boolean).
// Call before any other action. False in the browser, ODC preview and builds without the plugin.
// MABS exposes Capacitor plugins on window.CapacitorPlugins; window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.BioStarAir) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BioStarAir);
if (!plugin) {
  $parameters.IsAvailable = false;
  $resolve();
} else {
  plugin.isAvailable()
    .then(function (r) { $parameters.IsAvailable = !!(r && r.available); $resolve(); })
    .catch(function () { $parameters.IsAvailable = false; $resolve(); });
}
