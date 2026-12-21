require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name = 'Ark360CapacitorBiostarAir'
  s.version = package['version']
  s.summary = package['description']
  s.license = { :type => 'Proprietary' }
  s.homepage = 'https://github.com/ark360-hq'
  s.author = package['author']
  s.source = { :git => 'https://github.com/ark360-hq/biostar-air-odc-plugin.git', :tag => s.version.to_s }
  s.source_files = 'ios/Sources/**/*.{swift,h,m}'
  # Suprema Airfob Space SDK for iOS 1.0.22 (dynamic). Vendored by scripts/vendor-sdk.mjs.
  s.vendored_frameworks = 'ios/Frameworks/AirfobSpaceSDK.xcframework'
  s.frameworks = 'CoreBluetooth', 'CoreLocation', 'UserNotifications'
  s.ios.deployment_target = '15.0'
  s.dependency 'Capacitor'
  s.swift_version = '5.9'
end
