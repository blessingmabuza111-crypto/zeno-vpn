# Native VPN integration research

Sources checked on 2026-12-16:

- Official Android client docs: https://sing-box.sagernet.org/en/docs/clients/android/
  - SFA supports Android 5.0+ and provides a platform-specific TUN implementation through Android VpnService.
  - Official source repository: https://github.com/SagerNet/sing-box-for-android
- Official Android feature docs: https://sing-box.sagernet.org/clients/android/features/
  - The Android client runs through ForegroundService or VpnService when TUN is required.
  - TUN interface is Android-managed; address, MTU, auto_route, route_address, route_exclude_address, stack, include_package, exclude_package and platform are supported.
- Official sing-box source: https://github.com/SagerNet/sing-box
  - GPL-3.0 licensed.
  - `cmd/internal/build_libbox/main.go` builds `libbox.aar` through gomobile; the repository Makefile has `lib_android` and gomobile install targets.
- Latest stable release inspected: https://github.com/SagerNet/sing-box/releases
  - SFA APKs are published, but the release page does not provide a reusable libbox.aar for direct embedding.

Current ZENO project facts:

- The Expo mobile project now has an Expo config plugin, generated Android project, native `VpnService`, React Native bridge, and vendored `libbox.aar`.
- The AAR contains Java bindings and official `libbox.so` payloads extracted from the matching v1.14.9 APKs for `arm64-v8a` and `armeabi-v7a`; the container has minimal AGP-compatible metadata.
- The JavaScript adapter builds VLESS and Trojan WebSocket TLS profiles, resolves the native module only from the user-triggered Connect path, and never claims a tunnel after a failed native health check.
- Native Kotlin/Java compilation and JavaScript checks pass. A real-device tunnel test and the signed Dashboard APK remain separate user-facing build/device operations.
