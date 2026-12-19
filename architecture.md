# Z.S VPN architecture and design

## Build shape
The fixed managed Expo Router mobile starter is the client shell. AsyncStorage persists the Device ID, active trial (including its source trial code), settings and cached Updates feed. The public operator service at `https://zenopanel-idqakoaq.manus.space` validates trial codes, enforces device/status/expiry/data policies, accepts heartbeats and complaints, and publishes customer Updates. Client-side local checks complement rather than replace online validation.

The native tunnel boundary is explicit: UI calls a `vpnEngine` adapter only after first render and after a live-panel validation. The Android `VpnService`/libbox module loads lazily, reports success only after a real TUN and network health check, and exposes service status and app byte counters for truthful Connection Key and reports. Panel rejection or service loss clears the key and stops connected state.

Routes:
- `app/(tabs)/index.tsx`: Home and connect/redeem experience.
- `app/(tabs)/usage.tsx`: usage and report generation.
- `app/(tabs)/json.tsx`: panel-issued JSON trial import and real-tunnel connect flow.
- `app/(tabs)/market.tsx`: deals and contact actions.
- `app/(tabs)/updates.tsx`: remote announcements with offline cache.
- `app/(tabs)/settings.tsx`: device controls, complaint posting and revoke import.
- `app/operator.tsx`: authenticated, local-only operator workspace.

## Visual direction candidates
- Neon terminal / covert operations dashboard (0.06)
- Industrial maritime signal room (0.04)
- Monochrome fintech vault (0.07)

Chosen: **Neon terminal / covert operations dashboard**.

### Design movement
A restrained cyberpunk terminal: high contrast, tight spacing, thin instrument lines, and a single luminous action state rather than decorative sci-fi clutter.

### Core principles
1. Every action reports its real state; green is reserved for available/verified, not decoration.
2. Information is layered as compact telemetry cards, not oversized marketing panels.
3. Neon accents appear as signal traces and focus rings against charcoal black.
4. One-handed portrait flows keep the main action in thumb reach.

### Color philosophy
Near-black blue charcoal creates quiet, serious space. Acid green communicates a verified local entitlement and the primary action. Cyan is a secondary telemetry signal. Warm amber is reserved for expiry and caution; coral is reserved for failure. The palette makes trustworthy status legible at a glance.

### Layout paradigm
A vertical command console with a pinned header, large status instrument, and short horizontal telemetry strips. Tabs are a low-profile bottom rail. The operator panel uses a rail-and-inspector split on wide web preview and stacked sections on phones.

### Signature elements
- A thin glowing signal line under major section headings.
- Circular connect instrument with offset ring and tiny status label.
- Monospaced eyebrow labels for state, device and protocol metadata.

### Interaction philosophy
Tap targets are high-contrast and immediate. Destructive actions use clear confirmation. Copy/export actions produce visible local confirmation. When a capability is not available in the current build, the app explains that state instead of simulating it.

### Animation
Use short 150–220ms opacity/scale transitions for cards and buttons. Avoid looping animation except a subtle connect-ring pulse while a real connection attempt is pending.

### Typography system
Use the system sans for primary labels and a monospaced face for IDs, codes, protocol labels, timestamps and telemetry. Uppercase eyebrow labels use increased tracking and small size; headlines remain compact rather than oversized.

### Brand essence
A quiet, uncompromising VPN console for users who need clear trial control and truthful tunnel status. Personality: covert, precise, direct.

### Brand voice
Headlines are clipped and operational: `CONTROL YOUR ROUTE.` and `NO SIGNAL, NO CLAIMS.` CTAs are direct: `REDEEM CODE`, `TEST CONNECTION`, `EXPORT REPORT`.

### Wordmark and logo
The wordmark is a tight uppercase ZENO with a cut-through horizontal signal bar, paired with a four-node route mark. The existing square project icon is retained as the native asset until the supplied 1024×1024 brand image is available.

### Signature brand color
Acid signal green `#B9FF5A`.
