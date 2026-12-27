// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "zuby-helper",
    platforms: [.macOS(.v13)],
    products: [
        .executable(name: "zuby-helper", targets: ["zuby-helper"]),
        // ships in Zuby Agent.app/Contents/MacOS so macOS takes it for the app (notification permission)
        .executable(name: "zuby-notify", targets: ["zuby-notify"]),
        // ships in Zuby Agent.app/Contents/MacOS: starts a bot without computer use apart from Zuby Agent's privacy permissions
        .executable(name: "zuby-spawn", targets: ["zuby-spawn"]),
        // ships as Resources/bin/zuby-glass.node: loaded into Zuby Agent's main process, Liquid Glass behind the sidebar
        .library(name: "zuby-glass", type: .dynamic, targets: ["zuby-glass"]),
    ],
    targets: [
        // Hey Zuby's rules for the helper with no system calls in them (the tap's decisions, the change gate, the
        // password-field verdicts, Private mode's crop, the element table): unit tested on any machine
        .target(name: "HeyZubyCore", path: "Sources/HeyZubyCore"),
        .executableTarget(
            name: "zuby-helper",
            dependencies: ["HeyZubyCore"],
            path: "Sources/zuby-helper",
            linkerSettings: [
                .linkedFramework("AppKit"),
                .linkedFramework("ApplicationServices"),
                .linkedFramework("CoreGraphics"),
                .linkedFramework("ScreenCaptureKit"),
                .linkedFramework("VideoToolbox"),
                .linkedFramework("CoreMedia"),
                .linkedFramework("Carbon"),
            ]
        ),
        .executableTarget(
            name: "zuby-notify",
            path: "Sources/zuby-notify",
            exclude: ["Info.plist"],
            linkerSettings: [
                .linkedFramework("UserNotifications"),
                // its Info.plist, embedded, makes codesign sign it as ai.zuby.desktop
                .unsafeFlags(["-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist", "-Xlinker", "Sources/zuby-notify/Info.plist"]),
            ]
        ),
        .executableTarget(name: "zuby-spawn", path: "Sources/zuby-spawn"),
        .target(
            name: "zuby-glass",
            path: "Sources/zuby-glass",
            // no headers of its own to export: Electron finds napi_register_module_v1 by name
            publicHeadersPath: ".",
            cSettings: [.unsafeFlags(["-fobjc-arc"])],
            linkerSettings: [
                .linkedFramework("AppKit"),
                // the Node-API calls are Electron's own, found when it loads the module
                .unsafeFlags(["-Xlinker", "-undefined", "-Xlinker", "dynamic_lookup"]),
            ]
        ),
        .testTarget(name: "HeyZubyCoreTests", dependencies: ["HeyZubyCore"], path: "Tests/HeyZubyCoreTests"),
        // the built helper against the bench's fixture window, on a Mac with Accessibility and Screen Recording
        // (HELPER_BIN and FIXTURE_BIN name them; skipped without)
        .testTarget(name: "HeyZubyLiveTests", path: "Tests/HeyZubyLiveTests"),
    ],
    swiftLanguageVersions: [.v5]
)
