package au.com.ark360.biostarair

import android.bluetooth.BluetoothManager
import android.content.Context
import android.os.Build
import android.os.PowerManager
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "BioStarAir",
    permissions = [
        Permission(
            alias = BioStarAirPlugin.BLUETOOTH,
            strings = ["android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_CONNECT"],
        ),
        Permission(
            alias = BioStarAirPlugin.LOCATION,
            strings = ["android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION"],
        ),
        Permission(
            alias = BioStarAirPlugin.BACKGROUND_LOCATION,
            strings = ["android.permission.ACCESS_BACKGROUND_LOCATION"],
        ),
        Permission(
            alias = BioStarAirPlugin.NOTIFICATIONS,
            strings = ["android.permission.POST_NOTIFICATIONS"],
        ),
    ],
)
class BioStarAirPlugin : Plugin() {

    private lateinit var engine: BioStarAirEngine

    override fun load() {
        engine = BioStarAirEngine(object : BioStarAirEngine.Callbacks {
            override fun onAuthResult(result: BioStarAirEngine.AuthOutcome) {
                notifyListeners("authResult", authJson(result))
            }

            override fun onUserStatusChanged(status: String) {
                notifyListeners("userStatusChanged", JSObject().put("status", status))
            }

            override fun onReaderNearby(serial: String, rssi: Int) {
                notifyListeners("readerNearby", JSObject().put("serial", serial).put("rssi", rssi))
            }

            override fun onSdkError(code: String, message: String) {
                notifyListeners("sdkError", JSObject().put("code", code).put("message", message))
            }
        })
        engine.activity = activity
    }

    override fun handleOnResume() {
        engine.activity = activity
        engine.setInBackground(false)
    }

    override fun handleOnPause() {
        engine.setInBackground(true)
    }

    // ---- Lifecycle of the SDK ----

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        call.resolve(JSObject().put("available", true))
    }

    @PluginMethod
    fun initialize(call: PluginCall) {
        val host = normaliseHost(call.getString("apiHost"))
        val apiKey = call.getString("apiKey")?.trim().orEmpty()
        val appName = call.getString("appName")?.trim().orEmpty()
        val appVersion = call.getString("appVersion")?.trim().orEmpty()
        if (host == null || apiKey.isEmpty() || appName.isEmpty() || appVersion.isEmpty()) {
            call.reject("apiHost, apiKey, appName and appVersion are required.", INVALID_ARGUMENT)
            return
        }
        engine.handleSdkPrompts = call.getBoolean("handleSdkPrompts", true) ?: true
        engine.activity = activity
        try {
            engine.initialise(
                context = activity ?: context,
                apiHost = host,
                apiVersion = call.getString("apiVersion")?.trim()?.ifEmpty { null } ?: "v1",
                apiKey = apiKey,
                appName = appName,
                appVersion = appVersion,
                foregroundMessage = call.getString("foregroundMessage") ?: "Access control active",
            )
            call.resolve(JSObject().put("initialised", true))
        } catch (t: Throwable) {
            BioStarAirEngine.logFailure("initialize", t)
            call.reject("The SDK could not initialise: ${t.message}", SDK_ERROR)
        }
    }

    @PluginMethod
    fun activateKey(call: PluginCall) {
        if (!requireInitialised(call)) return
        val token = call.getString("activateToken")?.trim().orEmpty()
        if (token.isEmpty()) {
            call.reject("activateToken is required.", INVALID_ARGUMENT)
            return
        }
        val timeoutMs = (call.getInt("timeoutMs") ?: DEFAULT_ACTIVATE_TIMEOUT_MS).toLong()
        engine.activate(token, timeoutMs) { result ->
            when (result) {
                is BioStarAirEngine.ActivateResult.Ready ->
                    call.resolve(JSObject().put("status", "ready"))
                is BioStarAirEngine.ActivateResult.TimedOut ->
                    call.reject("The SDK did not answer within $timeoutMs ms.", TIMEOUT)
                is BioStarAirEngine.ActivateResult.Failed ->
                    // GUESS: BioStar Air answers a re-used token with "The token does not exists. It has been
                    // used." (seen on iOS). Matched loosely in case the Android wording differs.
                    if (result.message.contains("has been used", ignoreCase = true)) {
                        call.reject("This activate token has already been used. Issue a new one.", TOKEN_CONSUMED)
                    } else {
                        call.reject("The SDK did not accept the token: ${result.message}", ACTIVATE_FAILED)
                    }
            }
        }
    }

    @PluginMethod
    fun startScan(call: PluginCall) {
        if (!requireInitialised(call)) return
        try {
            engine.startScan(
                bluetooth = call.getBoolean("bluetooth", true) ?: true,
                nfc = call.getBoolean("nfc", true) ?: true,
                background = call.getBoolean("background", false) ?: false,
                handsFree = call.getBoolean("handsFree", false) ?: false,
                sensitivity = (call.getInt("sensitivity") ?: 3).coerceIn(1, 5),
            )
            call.resolve()
        } catch (t: Throwable) {
            BioStarAirEngine.logFailure("startScan", t)
            call.reject("Scanning could not start: ${t.message}", SDK_ERROR)
        }
    }

    @PluginMethod
    fun stopScan(call: PluginCall) {
        if (!engine.initialised) {
            call.resolve()
            return
        }
        try {
            engine.stopScan()
            call.resolve()
        } catch (t: Throwable) {
            BioStarAirEngine.logFailure("stopScan", t)
            call.reject("Scanning could not stop: ${t.message}", SDK_ERROR)
        }
    }

    @PluginMethod
    fun openNearest(call: PluginCall) {
        if (!requireInitialised(call)) return
        val siteId = call.getInt("siteId")
        if (siteId == null || siteId <= 0) {
            call.reject("siteId must be a positive number.", INVALID_ARGUMENT)
            return
        }
        val timeoutMs = (call.getInt("timeoutMs") ?: DEFAULT_OPEN_TIMEOUT_MS).toLong()
        try {
            engine.openNearest(siteId.toString(), timeoutMs) { outcome ->
                if (outcome == null) {
                    call.reject("No reader answered within $timeoutMs ms.", TIMEOUT)
                } else {
                    call.resolve(authJson(outcome))
                }
            }
        } catch (t: Throwable) {
            BioStarAirEngine.logFailure("connectNearestDevice", t)
            call.reject("The SDK could not reach a reader: ${t.message}", SDK_ERROR)
        }
    }

    @PluginMethod
    fun getNearbyReaders(call: PluginCall) {
        val readers = if (engine.initialised) engine.nearbySnapshot() else emptyList()
        val strongest = readers.firstOrNull()
        val list = JSArray()
        readers.forEach {
            list.put(JSObject().put("serial", it.serial).put("rssi", it.rssi).put("lastSeen", it.seenAt))
        }
        call.resolve(
            JSObject()
                .put("count", readers.size)
                .put("strongestRssi", strongest?.rssi ?: 0)
                .put("nearestSerial", strongest?.serial ?: "")
                .put("readers", list),
        )
    }

    @PluginMethod
    fun sync(call: PluginCall) {
        // Android SDK 1.0.24 has no equivalent of the iOS forceLogin(); it syncs by itself.
        call.resolve(JSObject().put("supported", false))
    }

    @PluginMethod
    fun getKeyStatus(call: PluginCall) {
        if (!requireInitialised(call)) return
        val count = engine.localUserCount()
        call.resolve(JSObject().put("hasKey", count > 0).put("userCount", count))
    }

    // ---- Scan access ----

    @PluginMethod
    fun checkScanAccess(call: PluginCall) {
        call.resolve(JSObject().put("blocker", currentBlocker()))
    }

    @PluginMethod
    fun requestScanAccess(call: PluginCall) {
        when (call.getString("blocker")) {
            "none" -> call.resolve()
            "bluetoothOff" -> {
                if (!engine.initialised) {
                    call.reject("Call initialize first.", NOT_INITIALISED)
                    return
                }
                activity.runOnUiThread { engine.requestBluetoothOn() }
                call.resolve()
            }
            "bluetoothPermission" -> requestAliases(call, arrayOf(BLUETOOTH))
            "locationPermission" -> requestAliases(call, arrayOf(LOCATION))
            "backgroundLocation" -> requestAliases(call, arrayOf(BACKGROUND_LOCATION))
            "batteryOptimisation" -> {
                if (!engine.initialised) {
                    call.reject("Call initialize first.", NOT_INITIALISED)
                    return
                }
                activity.runOnUiThread { engine.requestBatteryOptimisation() }
                call.resolve()
            }
            else -> call.reject("Unknown blocker.", INVALID_ARGUMENT)
        }
    }

    private fun requestAliases(call: PluginCall, aliases: Array<String>) {
        val needed = aliases.filter { applies(it) && aliasState(it) != PermissionState.GRANTED }
        if (needed.isEmpty()) {
            call.resolve()
        } else {
            requestPermissionForAliases(needed.toTypedArray(), call, "scanAccessCallback")
        }
    }

    @PermissionCallback
    private fun scanAccessCallback(call: PluginCall) {
        call.resolve()
    }

    /** Bluetooth, then the permission scanning needs on this Android version, then background-only checks. */
    private fun currentBlocker(): String {
        val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        if (manager?.adapter?.isEnabled != true) return "bluetoothOff"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (aliasState(BLUETOOTH) != PermissionState.GRANTED) return "bluetoothPermission"
        } else if (aliasState(LOCATION) != PermissionState.GRANTED) {
            return "locationPermission"
        }
        if (engine.scanningInBackground) {
            if (aliasState(BACKGROUND_LOCATION) != PermissionState.GRANTED) return "backgroundLocation"
            val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
            if (power != null && !power.isIgnoringBatteryOptimizations(context.packageName)) return "batteryOptimisation"
        }
        return "none"
    }

    // ---- Standard Capacitor permissions ----

    @PluginMethod
    override fun checkPermissions(call: PluginCall) {
        call.resolve(permissionJson())
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        val requested = call.getArray("permissions")?.toList<String>()
            ?: listOf(BLUETOOTH, LOCATION, NOTIFICATIONS)
        var aliases = requested.filter { applies(it) && aliasState(it) != PermissionState.GRANTED }
        // Android 11+ ignores a background location request made together with foreground location,
        // so background location waits for a second call once location is granted.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
            aliases.contains(BACKGROUND_LOCATION) && aliasState(LOCATION) != PermissionState.GRANTED
        ) {
            aliases = aliases - BACKGROUND_LOCATION
        }
        if (aliases.isEmpty()) {
            call.resolve(permissionJson())
        } else {
            requestPermissionForAliases(aliases.toTypedArray(), call, "permissionsCallback")
        }
    }

    @PermissionCallback
    private fun permissionsCallback(call: PluginCall) {
        call.resolve(permissionJson())
    }

    /** Whether the alias is a runtime permission on this Android version. */
    private fun applies(alias: String): Boolean = when (alias) {
        BLUETOOTH -> Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
        BACKGROUND_LOCATION -> Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
        NOTIFICATIONS -> Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
        LOCATION -> true
        else -> false
    }

    private fun aliasState(alias: String): PermissionState = when {
        applies(alias) -> getPermissionState(alias)
        alias == BACKGROUND_LOCATION -> getPermissionState(LOCATION)
        else -> PermissionState.GRANTED
    }

    private fun permissionJson(): JSObject = JSObject().apply {
        listOf(BLUETOOTH, LOCATION, BACKGROUND_LOCATION, NOTIFICATIONS).forEach { put(it, aliasState(it).toString()) }
    }

    // ---- Helpers ----

    private fun requireInitialised(call: PluginCall): Boolean {
        if (engine.initialised) return true
        call.reject("Call initialize first.", NOT_INITIALISED)
        return false
    }

    companion object {
        const val BLUETOOTH = "bluetooth"
        const val LOCATION = "location"
        const val BACKGROUND_LOCATION = "backgroundLocation"
        const val NOTIFICATIONS = "notifications"

        const val NOT_INITIALISED = "NOT_INITIALISED"
        const val INVALID_ARGUMENT = "INVALID_ARGUMENT"
        const val ACTIVATE_FAILED = "ACTIVATE_FAILED"
        const val TOKEN_CONSUMED = "TOKEN_CONSUMED"
        const val TIMEOUT = "TIMEOUT"
        const val SDK_ERROR = "SDK_ERROR"

        private const val DEFAULT_ACTIVATE_TIMEOUT_MS = 30_000
        private const val DEFAULT_OPEN_TIMEOUT_MS = 15_000

        private val AUTH_ERROR_NAMES = listOf(
            "UNKNOWN", "INVALID_CARD", "REJECTED_BY_DEVICE", "TIMEOUT",
            "ACCESS_LEVEL_ERROR", "INVALID_PERIOD", "NO_INPUT_DEVICE_TNA", "NO_INPUT_MOBILE_TNA",
        )

        /** The SDK builds `{apiHost}/{apiVersion}` and fails to initialise without a scheme. */
        fun normaliseHost(raw: String?): String? {
            val trimmed = raw?.trim()?.trimEnd('/') ?: return null
            if (trimmed.isEmpty()) return null
            if (trimmed.startsWith("http://", ignoreCase = true)) return null
            return if (trimmed.startsWith("https://", ignoreCase = true)) trimmed else "https://$trimmed"
        }

        internal fun authJson(outcome: BioStarAirEngine.AuthOutcome): JSObject {
            if (outcome.accepted) return JSObject().put("outcome", "accepted")
            val name = AUTH_ERROR_NAMES.getOrElse(outcome.errorPosition) { "UNKNOWN" }
            return JSObject()
                .put("outcome", "failed")
                .put("errorName", name)
                .put("errorCode", outcome.errorCode)
                .put("errorPosition", outcome.errorPosition)
        }
    }
}
