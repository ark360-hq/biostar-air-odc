import Foundation
import AirfobSpaceSDK

/// Thin wrapper over Suprema Airfob Space SDK for iOS 1.0.22. Results are pushed to the plugin through closures.
///
/// Nothing waits on the SDK: it queues its delegate callbacks behind a blocked caller, so a semaphore
/// wait starves the callback that would release it (seen on a real iPhone). Each pending
/// request is completed by the SDK's own callback or by a timeout on the main queue.
///
/// Never logs an activate token or API key.
final class BioStarAirEngine: NSObject, SpaceSDKDelegate {

    struct AuthOutcome {
        let accepted: Bool
        let errorPosition: Int
        let errorCode: Int
    }

    struct Sighting {
        let seenAt: Date
        let rssi: Int
        let serial: String
    }

    enum ActivateResult {
        case ready
        case failed(String)
        case timedOut
    }

    var onAuthResult: ((AuthOutcome) -> Void)?
    var onUserStatusChanged: ((String) -> Void)?
    var onReaderNearby: ((String, Int) -> Void)?
    var onSdkError: ((String, String) -> Void)?

    private let lock = NSLock()
    private var sdkConfig: SpaceSDKConfig?
    private(set) var initialised = false
    private(set) var scanningInBackground = false

    private var pendingActivate: (id: UUID, complete: (ActivateResult) -> Void, timeout: DispatchWorkItem)?
    private var pendingOpen: (id: UUID, complete: (AuthOutcome?) -> Void, timeout: DispatchWorkItem)?

    private var nearby: [String: Sighting] = [:]
    private var lastReaderEvent: [String: Date] = [:]

    static let nearbyWindow: TimeInterval = 6
    static let readerEventInterval: TimeInterval = 1

    // MARK: SDK lifecycle

    func initialise(apiHost: String, apiVersion: String, apiKey: String, appName: String, appVersion: String) {
        let initConfig = InitConfig()
        // The iOS SDK takes one URL; the Android SDK takes host and version separately.
        initConfig.apiHost = "\(apiHost)/\(apiVersion)"
        initConfig.apiKey = apiKey
        initConfig.appName = appName
        initConfig.appVersion = appVersion
        SpaceSDK.sharedInstance.initialize(initConfig)
        SpaceSDK.sharedInstance.delegate = self
        sdkConfig = SpaceSDK.sharedInstance.getConfig()
        initialised = true
    }

    func startScan(background: Bool, handsFree: Bool, sensitivity: Int) {
        let config = sdkConfig ?? SpaceSDK.sharedInstance.getConfig()
        config.setUseBackground(background)
        config.setUseHandsfree(handsFree)
        config.setDeviceSensitivity(sensitivity)
        SpaceSDK.sharedInstance.start(config: config)
        scanningInBackground = background || handsFree
    }

    func stopScan() {
        SpaceSDK.sharedInstance.stop()
        scanningInBackground = false
        lock.lock()
        nearby.removeAll()
        lock.unlock()
    }

    func localUserCount() -> Int {
        SpaceSDK.sharedInstance.getUsers().count
    }

    /// The SDK syncs about once an hour; forceLogin() asks for a sync now. Fire and forget.
    func forceSync() {
        SpaceSDK.sharedInstance.forceLogin()
    }

    // MARK: Activation

    func activate(token: String, timeout: TimeInterval, complete: @escaping (ActivateResult) -> Void) {
        let id = UUID()
        let timeoutItem = DispatchWorkItem { [weak self] in self?.finishActivate(id: id, result: .timedOut) }
        lock.lock()
        let earlier = pendingActivate
        pendingActivate = (id, complete, timeoutItem)
        lock.unlock()
        if let earlier {
            earlier.timeout.cancel()
            earlier.complete(.failed("Superseded by a newer activateKey call"))
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + timeout, execute: timeoutItem)
        NSLog("BioStarAir addUser started")
        SpaceSDK.sharedInstance.addUser(token)
    }

    private func finishActivate(id: UUID? = nil, result: ActivateResult) {
        lock.lock()
        guard let pending = pendingActivate, id == nil || pending.id == id else {
            lock.unlock()
            return
        }
        pendingActivate = nil
        lock.unlock()
        pending.timeout.cancel()
        pending.complete(result)
    }

    // MARK: Open nearest

    func openNearest(siteId: String, timeout: TimeInterval, complete: @escaping (AuthOutcome?) -> Void) {
        let id = UUID()
        let timeoutItem = DispatchWorkItem { [weak self] in self?.finishOpen(id: id, outcome: nil) }
        lock.lock()
        let earlier = pendingOpen
        pendingOpen = (id, complete, timeoutItem)
        lock.unlock()
        if let earlier {
            earlier.timeout.cancel()
            earlier.complete(nil)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + timeout, execute: timeoutItem)
        SpaceSDK.sharedInstance.connectNearestDevice(siteId)
    }

    private func finishOpen(id: UUID? = nil, outcome: AuthOutcome?) {
        lock.lock()
        guard let pending = pendingOpen, id == nil || pending.id == id else {
            lock.unlock()
            return
        }
        pendingOpen = nil
        lock.unlock()
        pending.timeout.cancel()
        pending.complete(outcome)
    }

    // MARK: Nearby readers

    func nearbySnapshot() -> [Sighting] {
        let cutoff = Date().addingTimeInterval(-Self.nearbyWindow)
        lock.lock()
        defer { lock.unlock() }
        nearby = nearby.filter { $0.value.seenAt > cutoff }
        return nearby.values.sorted { $0.rssi > $1.rssi }
    }

    // MARK: SpaceSDKDelegate

    func onDiscoverMocaDevice(_ device: MocaDevice) {
        // One entry per reader, keyed on serial (peripheral UUID when blank).
        let serial = device.getSerialNumber()
        let key = serial.isEmpty ? device.uuidString : serial
        let rssi = device.getRssi()
        let now = Date()
        lock.lock()
        nearby[key] = Sighting(seenAt: now, rssi: rssi, serial: key)
        let shouldEmit = now.timeIntervalSince(lastReaderEvent[key] ?? .distantPast) >= Self.readerEventInterval
        if shouldEmit { lastReaderEvent[key] = now }
        lock.unlock()
        if shouldEmit { onReaderNearby?(key, rssi) }
    }

    func onAuthSuccess(_ userId: Int) {
        deliverAuth(AuthOutcome(accepted: true, errorPosition: 0, errorCode: 0))
    }

    func onAuthFailure(_ error: AuthError, errorCode: Int, msg: String) {
        // The error code and message only; never a token or personal information.
        NSLog("BioStarAir onAuthFailure %@ code=%d msg=%@", String(describing: error), errorCode, msg)
        deliverAuth(AuthOutcome(accepted: false, errorPosition: Self.position(of: error), errorCode: errorCode))
        finishActivate(result: .failed("Authentication failed: \(String(describing: error)) \(msg)"))
    }

    private func deliverAuth(_ outcome: AuthOutcome) {
        finishOpen(outcome: outcome)
        onAuthResult?(outcome)
    }

    func onError(_ errorCode: SpaceSDKError, msg: String) {
        let name = String(describing: errorCode)
        NSLog("BioStarAir onError %@ msg=%@", name, msg)
        onSdkError?(name, msg)
        finishActivate(result: .failed("\(name): \(msg)"))
    }

    func onUserStatusChanged(_ userId: Int, status: UserStatus, msg: String) {
        let name = String(describing: status)
        NSLog("BioStarAir onUserStatusChanged %@ msg=%@", name, msg)
        onUserStatusChanged?(name)
        // The SDK reports activation as a status change, not as a completion (seen on-device:
        // "user_activated"). Match the stem so every activation variant counts.
        let lower = name.lowercased()
        if lower.contains("activ") || lower == "registered" || lower == "issued" {
            finishActivate(result: .ready)
        } else if lower.contains("expired") || lower.contains("revoked") || lower.contains("suspended") || lower.contains("deleted") {
            finishActivate(result: .failed("User status \(name): \(msg)"))
        }
    }

    func onLoginSuccess() {}

    func onServiceStatusChanged(_ type: ServiceType, isOn: Bool) {}

    /// The AuthError position, the same order as the Android enum.
    static func position(of error: AuthError) -> Int {
        switch error {
        case .UNKNOWN: return 0
        case .INVALID_CARD: return 1
        case .REJECTED_BY_DEVICE: return 2
        case .TIMEOUT: return 3
        case .ACCESS_LEVEL_ERROR: return 4
        case .INVALID_PERIOD: return 5
        case .NO_INPUT_DEVICE_TNA: return 6
        case .NO_INPUT_MOBILE_TNA: return 7
        @unknown default: return 0
        }
    }
}
