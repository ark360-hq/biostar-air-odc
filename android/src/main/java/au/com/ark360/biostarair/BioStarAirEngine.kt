package au.com.ark360.biostarair

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.mocainc.spacesdk.SpaceSDK
import com.mocainc.spacesdk.SpaceSDKConfig
import com.mocainc.spacesdk.SpaceSDKListener
import com.mocainc.spacesdk.error.AuthError
import com.mocainc.spacesdk.error.SpaceSDKError
import com.mocainc.spacesdk.model.Device
import com.mocainc.spacesdk.model.InitConfig
import com.mocainc.spacesdk.model.ServiceType
import com.mocainc.spacesdk.model.UserStatus
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicReference

/**
 * Thin wrapper over Suprema Airfob Space SDK for Android 1.0.24. Results are pushed through [Callbacks].
 * Activation and open-nearest each hold one pending request that is completed by the SDK's own
 * callback, or by a timeout on the main looper. Nothing blocks a thread waiting on the SDK: a blocking
 * wait starves the SDK's own Rx scheduler on a real phone.
 *
 * Never logs an activate token or API key.
 */
internal class BioStarAirEngine(private val callbacks: Callbacks) : SpaceSDKListener {

    interface Callbacks {
        fun onAuthResult(result: AuthOutcome)
        fun onUserStatusChanged(status: String)
        fun onReaderNearby(serial: String, rssi: Int)
        fun onSdkError(code: String, message: String)
    }

    data class AuthOutcome(val accepted: Boolean, val errorPosition: Int, val errorCode: Int)

    data class Sighting(val seenAt: Long, val rssi: Int, val serial: String)

    sealed class ActivateResult {
        object Ready : ActivateResult()
        data class Failed(val message: String) : ActivateResult()
        object TimedOut : ActivateResult()
    }

    private class Pending<T>(val complete: (T) -> Unit, val timeout: Runnable)

    private val mainHandler = Handler(Looper.getMainLooper())
    private var sdkConfig: SpaceSDKConfig? = null

    @Volatile var activity: Activity? = null

    @Volatile var initialised = false
        private set

    @Volatile var handleSdkPrompts = true

    @Volatile var scanningInBackground = false
        private set

    private val pendingActivate = AtomicReference<Pending<ActivateResult>?>(null)
    private val pendingOpen = AtomicReference<Pending<AuthOutcome?>?>(null)

    private val nearby = ConcurrentHashMap<String, Sighting>()
    private val lastReaderEvent = ConcurrentHashMap<String, Long>()

    fun initialise(
        context: Context,
        apiHost: String,
        apiVersion: String,
        apiKey: String,
        appName: String,
        appVersion: String,
        foregroundMessage: String,
    ) {
        val initConfig = InitConfig().apply {
            this.apiHost = apiHost
            this.apiVersion = apiVersion
            this.apiKey = apiKey
            this.appName = appName
            this.appVersion = appVersion
            foregroundTitle = appName
            this.foregroundMessage = foregroundMessage
        }
        SpaceSDK.getInstance().init(context.applicationContext, initConfig, this)
        sdkConfig = SpaceSDK.getInstance().config
        initialised = true
    }

    fun startScan(bluetooth: Boolean, nfc: Boolean, background: Boolean, handsFree: Boolean, sensitivity: Int) {
        val conf = sdkConfig ?: SpaceSDK.getInstance().config
        conf.useBluetooth = bluetooth
        conf.useNFC = nfc
        conf.useBackground = background
        conf.useHandsFree = handsFree
        conf.deviceSensitivity = sensitivity
        SpaceSDK.getInstance().start(conf)
        scanningInBackground = background || handsFree
    }

    fun stopScan() {
        SpaceSDK.getInstance().stop()
        scanningInBackground = false
        nearby.clear()
    }

    /** GUESS: tells the SDK the app moved to or from the background. Only called while background scanning. */
    fun setInBackground(inBackground: Boolean) {
        if (!initialised || !scanningInBackground) return
        try {
            SpaceSDK.getInstance().isInBackground(inBackground)
        } catch (t: Throwable) {
            logFailure("isInBackground", t)
        }
    }

    fun localUserCount(): Int = try {
        SpaceSDK.getInstance().users?.size ?: 0
    } catch (t: Throwable) {
        logFailure("getUsers", t)
        0
    }

    /** Starts the add. [complete] runs exactly once: on the SDK's answer, or after [timeoutMs]. */
    fun activate(token: String, timeoutMs: Long, complete: (ActivateResult) -> Unit) {
        val timeout = Runnable { pendingActivate.getAndSet(null)?.complete?.invoke(ActivateResult.TimedOut) }
        val pending = Pending(complete, timeout)
        pendingActivate.getAndSet(pending)?.let { earlier ->
            mainHandler.removeCallbacks(earlier.timeout)
            earlier.complete(ActivateResult.Failed("Superseded by a newer activateKey call"))
        }
        mainHandler.postDelayed(timeout, timeoutMs)
        try {
            SpaceSDK.getInstance().addUser(token).subscribe(
                { finishActivate(pending, ActivateResult.Ready) },
                { error ->
                    logFailure("addUser (SDK answer)", error)
                    finishActivate(pending, ActivateResult.Failed(error.message ?: error.javaClass.simpleName))
                },
            )
        } catch (t: Throwable) {
            logFailure("addUser", t)
            finishActivate(pending, ActivateResult.Failed(t.message ?: t.javaClass.simpleName))
        }
    }

    private fun finishActivate(pending: Pending<ActivateResult>, result: ActivateResult) {
        if (pendingActivate.compareAndSet(pending, null)) {
            mainHandler.removeCallbacks(pending.timeout)
            pending.complete(result)
        }
    }

    /** Asks the nearest reader of [siteId] to open. [complete] gets null on timeout. */
    fun openNearest(siteId: String, timeoutMs: Long, complete: (AuthOutcome?) -> Unit) {
        val timeout = Runnable { pendingOpen.getAndSet(null)?.complete?.invoke(null) }
        val pending = Pending(complete, timeout)
        pendingOpen.getAndSet(pending)?.let { earlier ->
            mainHandler.removeCallbacks(earlier.timeout)
            earlier.complete(null)
        }
        mainHandler.postDelayed(timeout, timeoutMs)
        try {
            SpaceSDK.getInstance().connectNearestDevice(siteId)
        } catch (t: Throwable) {
            if (pendingOpen.compareAndSet(pending, null)) mainHandler.removeCallbacks(timeout)
            throw t
        }
    }

    fun nearbySnapshot(): List<Sighting> {
        val cutoff = System.currentTimeMillis() - NEARBY_WINDOW_MS
        nearby.entries.removeAll { it.value.seenAt < cutoff }
        return nearby.values.sortedByDescending { it.rssi }
    }

    fun requestBluetoothOn() { activity?.let { SpaceSDK.getInstance().requestBluetoothOn(it) } }

    fun requestBatteryOptimisation() { activity?.let { SpaceSDK.getInstance().requestBatteryOptimization(it) } }

    // ---- SpaceSDKListener ----

    override fun onDiscoverMocaDevice(device: Device) {
        // One entry per reader, keyed on serial (Bluetooth address when blank); the SDK reports the same
        // reader many times a second with a new Device object each time.
        val serial = device.serialNumber
        val key = if (serial.isNullOrBlank()) device.macAddress ?: return else serial
        val now = System.currentTimeMillis()
        nearby[key] = Sighting(now, device.rssi, key)
        val last = lastReaderEvent[key] ?: 0L
        if (now - last >= READER_EVENT_INTERVAL_MS) {
            lastReaderEvent[key] = now
            callbacks.onReaderNearby(key, device.rssi)
        }
    }

    override fun onAuthSuccess(userID: Long, type: String) {
        deliverAuth(AuthOutcome(accepted = true, errorPosition = 0, errorCode = 0))
    }

    override fun onAuthFailure(error: AuthError, errCode: Int, msg: String) {
        // Error name, code and message only; never a token or personal information.
        Log.w(TAG, "onAuthFailure $error code=$errCode msg=$msg")
        deliverAuth(AuthOutcome(accepted = false, errorPosition = error.ordinal, errorCode = errCode))
    }

    private fun deliverAuth(outcome: AuthOutcome) {
        pendingOpen.getAndSet(null)?.let { pending ->
            mainHandler.removeCallbacks(pending.timeout)
            pending.complete(outcome)
        }
        callbacks.onAuthResult(outcome)
    }

    override fun onError(errorCode: SpaceSDKError, msg: String) {
        Log.w(TAG, "onError $errorCode msg=$msg")
        callbacks.onSdkError(errorCode.name, msg)
        if (!handleSdkPrompts) return
        val current = activity ?: return
        try {
            when (errorCode) {
                SpaceSDKError.BLUETOOTH_PERMISSION_REQUIRED -> SpaceSDK.getInstance().requestBluetoothPermission(current)
                SpaceSDKError.LOCATION_PERMISSION_REQUIRED -> SpaceSDK.getInstance().requestLocationPermission(current)
                SpaceSDKError.LOCATION_BACKGROUND_PERMISSION_REQUIRED ->
                    SpaceSDK.getInstance().requestBackgroundLocationPermission(current)
                SpaceSDKError.BATTERY_OPTIMIZATION_SHOULD_BE_OFF -> SpaceSDK.getInstance().requestBatteryOptimization(current)
                else -> {}
            }
        } catch (t: Throwable) {
            logFailure("onError prompt", t)
        }
    }

    override fun onUserStatusChanged(userID: Long, status: UserStatus, msg: String) {
        Log.i(TAG, "onUserStatusChanged $status msg=$msg")
        callbacks.onUserStatusChanged(status.name)
    }

    override fun onServiceChanged(type: ServiceType?, enabled: Boolean) {}

    companion object {
        const val TAG = "BioStarAir"
        const val NEARBY_WINDOW_MS = 6000L
        const val READER_EVENT_INTERVAL_MS = 1000L

        /** SDK failures reach the device log. Type, message and stack only. */
        fun logFailure(where: String, t: Throwable) {
            Log.e(TAG, "$where failed: ${t.javaClass.name}: ${t.message}", t)
        }
    }
}
