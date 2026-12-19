# Z.S VPN requirements

## Product promise
Z.S VPN is an Android VPN client connected to the public ZENO operator panel at `https://zenopanel-idqakoaq.manus.space`. Keep the compact dark/neon customer UI and exact footer `Z.S VPN 1.0.0`; do not mention the underlying tunnel engine by name.

## Live entitlement and reports
- Redeem trial codes by validating the exact code against the live panel; fail closed when the panel cannot be reached.
- Enforce FREE trials with no device lock, PAID trials with an exact Device ID match, status (ACTIVE/OFF/SUSPENDED/DELETED/REVOKED), expiry, data limit, and panel bans.
- Revalidate before connecting and send an initial report plus periodic reports while connected. Report deviceId, trialId/name, connected state, byte counters, remaining data, and timestamp.
- Disconnect and clear the Connection Key promptly if the panel rejects a heartbeat or Android reports the native tunnel stopped. Never show Connected or a key unless the native tunnel is actually established.
- Fetch Updates on app launch and when its tab opens; cache the last successful feed for offline reading. Submit complaints directly to the panel with phone and Device ID.

## Trial profiles and tunnel
- Accept VLESS, Trojan, and supported JSON VLESS/Trojan outbound trials. Adapt common Xray outbound JSON into the tunnel engine's supported config format.
- FREE trials use Device ID `ANY`; PAID trials require an exact Device ID. Enforce expiry and data limits locally and by panel validation/reporting.
- Preserve Trojan payload/proxy fields and allow an empty WebSocket path and Host. Never report a connection as successful when native configuration/startup/health check fails.
- Native startup stays lazy until the user connects. Keep Android VPN `specialUse`, `extractNativeLibs=true`, minSdk 24, and both `armeabi-v7a` and `arm64-v8a` libbox binaries.

## Customer surfaces
- Home is the landing tab with Connect, status, server label and trial redemption.
- JSON provides a panel-issued JSON trial import path that maps supported VLESS/Trojan profiles into the native outbound flow; it never bypasses live panel validation.
- Usage shows used/remaining data and expiry. Market shows deal-specific Phone and WhatsApp options; use `tel:+27761626580` and WhatsApp `27711716675`.
- Updates shows remotely published announcements, including its locally cached last response.
- Settings shows Device ID, toggles, direct complaint submission and revoke-code import. Do not show the old privacy/no-logs card, manual update-code import, or operator-panel link.

## Operator panel
- The public operator panel requires login `zenotech`; it stores trials, bans, updates, complaints, and panel settings in its managed database.
- Trial management supports FREE/PAID policy, VLESS/Trojan/JSON, status controls, usage reports, expiry, limits and server config. Dashboard/profile usage aggregates reports from the client.
