// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "Ark360CapacitorBiostarAir",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "Ark360CapacitorBiostarAir", targets: ["BioStarAirPlugin"])
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "7.0.0")
    ],
    targets: [
        // Suprema Airfob Space SDK for iOS 1.0.22. Vendored by scripts/vendor-sdk.mjs.
        .binaryTarget(name: "AirfobSpaceSDK", path: "ios/Frameworks/AirfobSpaceSDK.xcframework"),
        .target(
            name: "BioStarAirPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                "AirfobSpaceSDK",
            ],
            path: "ios/Sources/BioStarAirPlugin"
        ),
    ]
)
