import Foundation
import Capacitor
import CoreBluetooth
import CoreLocation
import UIKit
import UserNotifications

@objc(BioStarAirPlugin)
public class BioStarAirPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BioStarAirPlugin"
    public let jsName = "BioStarAir"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "initialize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "activateKey", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startScan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopScan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openNearest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getNearbyReaders", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkScanAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestScanAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getKeyStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
    ]

    private let engine = BioStarAirEngine()
    private let permissions = PermissionBroker()

    private static let defaultActivateTimeout: TimeInterval = 30
    private static let defaultOpenTimeout: TimeInterval = 15
    private static let authErrorNames = [
        "UNKNOWN", "INVALID_CARD", "REJECTED_BY_DEVICE", "TIMEOUT",
        "ACCESS_LEVEL_ERROR", "INVALID_PERIOD", "NO_INPUT_DEVICE_TNA", "NO_INPUT_MOBILE_TNA",
    ]

    override public func load() {
        engine.onAuthResult = { [weak self] outcome in
            self?.notifyListeners("authResult", data: Self.authData(outcome))
        }
        engine.onUserStatusChanged = { [weak self] status in
            self?.notifyListeners("userStatusChanged", data: ["status": status])
        }
        engine.onReaderNearby = { [weak self] serial, rssi in
            self?.notifyListeners("readerNearby", data: ["serial": serial, "rssi": rssi])
        }
        engine.onSdkError = { [weak self] code, message in
            self?.notifyListeners("sdkError", data: ["code": code, "message": message])
        }
    }

    // MARK: SDK lifecycle

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": true])
    }

    @objc func initialize(_ call: CAPPluginCall) {
        guard
            let host = Self.normaliseHost(call.getString("apiHost")),
            let apiKey = call.getString("apiKey")?.trimmingCharacters(in: .whitespaces), !apiKey.isEmpty,
            let appName = call.getString("appName")?.trimmingCharacters(in: .whitespaces), !appName.isEmpty,
            let appVersion = call.getString("appVersion")?.trimmingCharacters(in: .whitespaces), !appVersion.isEmpty
        else {
            call.reject("apiHost, apiKey, appName and appVersion are required.", "INVALID_ARGUMENT")
            return
        }
        var apiVersion = call.getString("apiVersion")?.trimmingCharacters(in: CharacterSet(charactersIn: "/ ")) ?? "v1"
        if apiVersion.isEmpty { apiVersion = "v1" }
        // The SDK talks to UIKit and CoreBluetooth; start it on the main thread.
        DispatchQueue.main.async {
            self.engine.initialise(apiHost: host, apiVersion: apiVersion, apiKey: apiKey, appName: appName, appVersion: appVersion)
            call.resolve(["initialised": true])
        }
    }

    @objc func activateKey(_ call: CAPPluginCall) {
        guard requireInitialised(call) else { return }
        guard let token = call.getString("activateToken")?.trimmingCharacters(in: .whitespaces), !token.isEmpty else {
            call.reject("activateToken is required.", "INVALID_ARGUMENT")
            return
        }
        let timeout = (call.getDouble("timeoutMs").map { $0 / 1000 }) ?? Self.defaultActivateTimeout
        engine.activate(token: token, timeout: timeout) { result in
            switch result {
            case .ready:
                call.resolve(["status": "ready"])
            case .timedOut:
                call.reject("The SDK did not answer within \(Int(timeout * 1000)) ms.", "TIMEOUT")
            case .failed(let message):
                // BioStar Air answers a re-used token with "The token does not exists. It has been used."
                if message.range(of: "has been used", options: .caseInsensitive) != nil {
                    call.reject("This activate token has already been used. Issue a new one.", "TOKEN_CONSUMED")
                } else {
                    call.reject("The SDK did not accept the token: \(message)", "ACTIVATE_FAILED")
                }
            }
        }
    }

    @objc func startScan(_ call: CAPPluginCall) {
        guard requireInitialised(call) else { return }
        let background = call.getBool("background") ?? false
        let handsFree = call.getBool("handsFree") ?? false
        let sensitivity = min(max(call.getInt("sensitivity") ?? 3, 1), 5)
        DispatchQueue.main.async {
            self.engine.startScan(background: background, handsFree: handsFree, sensitivity: sensitivity)
            call.resolve()
        }
    }

    @objc func stopScan(_ call: CAPPluginCall) {
        guard engine.initialised else {
            call.resolve()
            return
        }
        DispatchQueue.main.async {
            self.engine.stopScan()
            call.resolve()
        }
    }

    @objc func openNearest(_ call: CAPPluginCall) {
        guard requireInitialised(call) else { return }
        guard let siteId = call.getInt("siteId"), siteId > 0 else {
            call.reject("siteId must be a positive number.", "INVALID_ARGUMENT")
            return
        }
        let timeout = (call.getDouble("timeoutMs").map { $0 / 1000 }) ?? Self.defaultOpenTimeout
        engine.openNearest(siteId: String(siteId), timeout: timeout) { outcome in
            if let outcome {
                call.resolve(Self.authData(outcome))
            } else {
                call.reject("No reader answered within \(Int(timeout * 1000)) ms.", "TIMEOUT")
            }
        }
    }

    @objc func getNearbyReaders(_ call: CAPPluginCall) {
        let readers = engine.initialised ? engine.nearbySnapshot() : []
        let strongest = readers.first
        call.resolve([
            "count": readers.count,
            "strongestRssi": strongest?.rssi ?? 0,
            "nearestSerial": strongest?.serial ?? "",
            "readers": readers.map {
                ["serial": $0.serial, "rssi": $0.rssi, "lastSeen": Int64($0.seenAt.timeIntervalSince1970 * 1000)] as [String: Any]
            },
        ])
    }

    @objc func sync(_ call: CAPPluginCall) {
        guard requireInitialised(call) else { return }
        engine.forceSync()
        call.resolve(["supported": true])
    }

    @objc func getKeyStatus(_ call: CAPPluginCall) {
        guard requireInitialised(call) else { return }
        let count = engine.localUserCount()
        call.resolve(["hasKey": count > 0, "userCount": count])
    }

    // MARK: Scan access

    @objc func checkScanAccess(_ call: CAPPluginCall) {
        permissions.currentBlocker(backgroundScanning: engine.scanningInBackground) { blocker in
            call.resolve(["blocker": blocker])
        }
    }

    @objc func requestScanAccess(_ call: CAPPluginCall) {
        guard let blocker = call.getString("blocker") else {
            call.reject("blocker is required.", "INVALID_ARGUMENT")
            return
        }
        switch blocker {
        case "none", "batteryOptimisation":
            call.resolve()
        case "bluetoothOff":
            permissions.showBluetoothPowerAlert { call.resolve() }
        case "bluetoothPermission":
            permissions.requestBluetooth { call.resolve() }
        case "locationPermission":
            permissions.requestLocation(always: false) { call.resolve() }
        case "backgroundLocation":
            permissions.requestLocation(always: true) { call.resolve() }
        default:
            call.reject("Unknown blocker.", "INVALID_ARGUMENT")
        }
    }

    // MARK: Standard Capacitor permissions

    @objc override public func checkPermissions(_ call: CAPPluginCall) {
        permissions.states { call.resolve($0) }
    }

    @objc override public func requestPermissions(_ call: CAPPluginCall) {
        let requested = call.getArray("permissions", String.self) ?? ["bluetooth", "location", "notifications"]
        let broker = permissions
        var steps: [(@escaping () -> Void) -> Void] = []
        if requested.contains("bluetooth") { steps.append { broker.requestBluetooth(done: $0) } }
        if requested.contains("backgroundLocation") {
            steps.append { broker.requestLocation(always: true, done: $0) }
        } else if requested.contains("location") {
            steps.append { broker.requestLocation(always: false, done: $0) }
        }
        if requested.contains("notifications") { steps.append { broker.requestNotifications(done: $0) } }
        Self.runInOrder(steps) { broker.states { call.resolve($0) } }
    }

    private static func runInOrder(_ steps: [(@escaping () -> Void) -> Void], then finish: @escaping () -> Void) {
        guard let first = steps.first else {
            finish()
            return
        }
        first { runInOrder(Array(steps.dropFirst()), then: finish) }
    }

    // MARK: Helpers

    private func requireInitialised(_ call: CAPPluginCall) -> Bool {
        if engine.initialised { return true }
        call.reject("Call initialize first.", "NOT_INITIALISED")
        return false
    }

    /// The SDK builds `{apiHost}/{apiVersion}` and fails to initialise without a scheme.
    static func normaliseHost(_ raw: String?) -> String? {
        guard var host = raw?.trimmingCharacters(in: .whitespaces), !host.isEmpty else { return nil }
        while host.hasSuffix("/") { host.removeLast() }
        if host.lowercased().hasPrefix("http://") { return nil }
        return host.lowercased().hasPrefix("https://") ? host : "https://\(host)"
    }

    static func authData(_ outcome: BioStarAirEngine.AuthOutcome) -> [String: Any] {
        if outcome.accepted { return ["outcome": "accepted"] }
        let name = authErrorNames.indices.contains(outcome.errorPosition) ? authErrorNames[outcome.errorPosition] : "UNKNOWN"
        return [
            "outcome": "failed",
            "errorName": name,
            "errorCode": outcome.errorCode,
            "errorPosition": outcome.errorPosition,
        ]
    }
}

/// Bluetooth, location and notification permission checks and prompts. Every completion runs on the main queue.
final class PermissionBroker: NSObject, CBCentralManagerDelegate, CLLocationManagerDelegate {
    private var central: CBCentralManager?
    private var bluetoothWaiters: [() -> Void] = []
    private var locationWaiters: [() -> Void] = []

    // Created on first use, always on the main queue, so its delegate callbacks arrive there.
    private lazy var locationManager: CLLocationManager = {
        let manager = CLLocationManager()
        manager.delegate = self
        return manager
    }()

    private var bluetoothAuthorisation: CBManagerAuthorization { CBManager.authorization }

    private var locationStatus: CLAuthorizationStatus { locationManager.authorizationStatus }

    func states(_ done: @escaping ([String: Any]) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            DispatchQueue.main.async {
                let bluetooth: String
                switch self.bluetoothAuthorisation {
                case .allowedAlways: bluetooth = "granted"
                case .notDetermined: bluetooth = "prompt"
                default: bluetooth = "denied"
                }
                let location: String
                let background: String
                switch self.locationStatus {
                case .authorizedAlways: location = "granted"; background = "granted"
                case .authorizedWhenInUse: location = "granted"; background = "prompt"
                case .notDetermined: location = "prompt"; background = "prompt"
                default: location = "denied"; background = "denied"
                }
                let notifications: String
                switch settings.authorizationStatus {
                case .authorized, .provisional, .ephemeral: notifications = "granted"
                case .notDetermined: notifications = "prompt"
                default: notifications = "denied"
                }
                done(["bluetooth": bluetooth, "location": location, "backgroundLocation": background, "notifications": notifications])
            }
        }
    }

    /// iOS can only tell Bluetooth is off once Bluetooth is allowed, so permission is checked first.
    /// Location is not needed for foreground scanning on iOS (proven on a real iPhone); background and
    /// hands-free scanning need location all the time (GUESS, from the SDK's own Info.plist guidance).
    func currentBlocker(backgroundScanning: Bool, done: @escaping (String) -> Void) {
        DispatchQueue.main.async {
            if self.bluetoothAuthorisation != .allowedAlways {
                done("bluetoothPermission")
                return
            }
            self.withCentral(showPowerAlert: false) { state in
                if state == .poweredOff {
                    done("bluetoothOff")
                } else if backgroundScanning && self.locationStatus != .authorizedAlways {
                    done("backgroundLocation")
                } else {
                    done("none")
                }
            }
        }
    }

    func requestBluetooth(done: @escaping () -> Void) {
        DispatchQueue.main.async {
            switch self.bluetoothAuthorisation {
            case .notDetermined:
                // Creating a central manager raises the system prompt.
                self.withCentral(showPowerAlert: false) { _ in done() }
            case .allowedAlways:
                done()
            default:
                self.openSettings(done)
            }
        }
    }

    func showBluetoothPowerAlert(done: @escaping () -> Void) {
        DispatchQueue.main.async {
            // A fresh manager with the power alert option makes iOS show "Turn on Bluetooth".
            self.central = nil
            self.withCentral(showPowerAlert: true) { _ in done() }
        }
    }

    func requestLocation(always: Bool, done: @escaping () -> Void) {
        DispatchQueue.main.async {
            switch self.locationStatus {
            case .notDetermined:
                self.locationWaiters.append(done)
                if always {
                    self.locationManager.requestAlwaysAuthorization()
                } else {
                    self.locationManager.requestWhenInUseAuthorization()
                }
            case .authorizedWhenInUse where always:
                // iOS allows one upgrade prompt from while-in-use to always.
                self.locationWaiters.append(done)
                self.locationManager.requestAlwaysAuthorization()
                // iOS gives no callback when it decides not to show the upgrade prompt.
                DispatchQueue.main.asyncAfter(deadline: .now() + 10) { self.flushLocationWaiters() }
            case .authorizedAlways, .authorizedWhenInUse:
                done()
            default:
                self.openSettings(done)
            }
        }
    }

    func requestNotifications(done: @escaping () -> Void) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in
            DispatchQueue.main.async { done() }
        }
    }

    private func withCentral(showPowerAlert: Bool, _ done: @escaping (CBManagerState) -> Void) {
        if let central, central.state != .unknown, central.state != .resetting {
            done(central.state)
            return
        }
        bluetoothWaiters.append { [weak self] in done(self?.central?.state ?? .unknown) }
        if central == nil {
            central = CBCentralManager(
                delegate: self,
                queue: .main,
                options: [CBCentralManagerOptionShowPowerAlertKey: showPowerAlert]
            )
        }
    }

    private func openSettings(_ done: @escaping () -> Void) {
        if let url = URL(string: UIApplication.openSettingsURLString) {
            UIApplication.shared.open(url) { _ in done() }
        } else {
            done()
        }
    }

    private func flushLocationWaiters() {
        let waiters = locationWaiters
        locationWaiters.removeAll()
        waiters.forEach { $0() }
    }

    // MARK: CBCentralManagerDelegate

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        let waiters = bluetoothWaiters
        bluetoothWaiters.removeAll()
        waiters.forEach { $0() }
    }

    // MARK: CLLocationManagerDelegate

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined {
            flushLocationWaiters()
        }
    }
}
