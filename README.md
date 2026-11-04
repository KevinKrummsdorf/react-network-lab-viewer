# react-network-lab-viewer

[![NPM Version](https://img.shields.io/npm/v/react-network-lab-viewer.svg)](https://www.npmjs.com/package/react-network-lab-viewer)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Bundler-Vite-646CFF.svg)](https://vitejs.dev/)

> **Production-ready, strictly isolated React component library for interactive Cisco network topology visualization, packet-flow simulations, and lab scenario playback.**

---

## 🚀 Motivation & Architecture

Modern networking education and documentation frequently rely on static diagrams, disjointed screenshots, or heavyweight proprietary desktop clients like Cisco Packet Tracer.

`react-network-lab-viewer` bridges that gap by providing an **embeddable, zero-runtime-dependency web player** that:

- Visualizes interactive network topologies directly in any React application or documentation site.
- Implements **authentic vector Cisco network hardware glyphs** (Routers, Switches, Multilayer Switches, Servers, PCs, Firewalls).
- Accurately renders physical and logical transmission media (Fiber, Copper Straight-Through, Copper Crossover, Serial WAN, Console) with Port and Standard Badges.
- Steps through dynamic packet flows, simulating ARP probes, 802.1Q tags, and **802.1X / Port-Security violations** (with live interface transitions to `err-disabled` and real-time Cisco syslog emission).
- Requires **zero external CSS framework coupling**: all styles are strictly scoped via CSS custom properties (`--rnlv-*`) with out-of-the-box Dark and Light theme palettes.

---

## 🎨 Cisco Icon & Cable Type / Standard Matrix

### Authentic Hardware Glyphs

All devices are crafted using authentic, scalable Cisco vector specifications in [src/components/icons/cisco/](/react-network-lab-viewer/src/components/icons/cisco/):

| Device Type | Authentic Glyph Specification | Visual Details |
| :--- | :--- | :--- |
| `router` | Cisco 3D Puck Cylinder | Cylindrical chassis with 4 crossing arrows (2 in, 2 out) |
| `switch` | Cisco Workgroup Switch | Rectangular 3D chassis with opposing horizontal switching arrows |
| `multilayer-switch` | Cisco Layer 3 Core Switch | 3D switch chassis with 4-way cross matrix routing arrows |
| `server` | Cisco Enterprise Server | Rack-mount tower with drive caddies, ventilations, and LED indicators |
| `pc` | Workstation / PC | Desktop monitor with terminal cursor, stand, and base unit |
| `firewall` | Cisco PIX / ASA Firewall | Slanted 3D brick wall protection glyph with flame shield badge |

### Transmission Media & Link Standards

Cables are dynamically drawn as SVG vectors with bidirectional link status LEDs (Green `up`, Amber `negotiating`, Red `down`, Blinking Red `err-disabled`):

| `cableType` | Stroke Appearance | Port & Speed Standards Supported |
| :--- | :--- | :--- |
| `copper-straight` | Solid Cyan / Blue line (`#38bdf8`) | `10BASE-T`, `100BASE-TX`, `1000BASE-T`, `10GBASE-T` |
| `copper-crossover` | Dashed Purple line (`#a855f7`) | `100BASE-TX`, `1000BASE-T` |
| `fiber` | Solid Orange line (`#f97316`) | `1000BASE-SX`, `1000BASE-LX`, `10GBASE-SR` |
| `serial` | Bold Red WAN stroke (`#ef4444`) | `Serial-V35`, EIA/TIA-232, X.21 |
| `console` | Dotted Teal line (`#06b6d4`) | RJ45-to-DB9 / USB-to-RJ45 Rollover |
| `err-disabled` | Flashing Dashed Crimson (`#dc2626`) | Triggered dynamically by Port-Security violations |

---

## 📦 Installation

```bash
npm install react-network-lab-viewer
# or
pnpm add react-network-lab-viewer
# or
yarn add react-network-lab-viewer
```

Make sure to import the scoped CSS bundle in your application entrypoint:

```tsx
import 'react-network-lab-viewer/style.css';
```

---

## 💡 Dual-Mode Usage Guide

### Mode 1: Passing Typed TypeScript Objects

```tsx
import React from 'react';
import { NetworkLabPlayer, LabScenarioData } from 'react-network-lab-viewer';
import 'react-network-lab-viewer/style.css';

const scenario: LabScenarioData = {
  id: 'vlan-trunk-lab',
  title: 'VLAN Trunking & Routing Demonstration',
  downloadUrl: 'https://example.com/labs/vlan-trunk.pkt',
  devices: [
    {
      id: 'r1',
      name: 'R1-Edge',
      type: 'router',
      x: 25,
      y: 35,
      configs: [
        {
          title: 'show ip interface brief',
          content: 'GigabitEthernet0/0.10   192.168.10.1   YES NVRAM up  up\nGigabitEthernet0/0.20   192.168.20.1   YES NVRAM up  up'
        }
      ]
    },
    {
      id: 'sw1',
      name: 'SW1-Core',
      type: 'multilayer-switch',
      x: 70,
      y: 35
    }
  ],
  links: [
    {
      id: 'l1',
      source: 'r1',
      target: 'sw1',
      sourcePort: 'Gi0/0',
      targetPort: 'Gi1/0/1',
      cableType: 'fiber',
      standard: '1000BASE-SX',
      status: 'up'
    }
  ],
  steps: [
    {
      step: 1,
      title: 'Dot1Q Trunk Encapsulation',
      source: 'sw1',
      target: 'r1',
      packetLabel: '802.1Q Frame',
      result: 'delivered',
      explanation: 'VLAN 10 tagged frame transmitted across multi-mode fiber link.'
    }
  ]
};

export const App = () => {
  return (
    <div style={{ height: '650px', width: '100%' }}>
      <NetworkLabPlayer scenario={scenario} theme="dark" />
    </div>
  );
};
```

### Mode 2: Passing Raw JSON Strings (Markdown / CMS integration)

`NetworkLabPlayer` includes an integrated JSON validator and referential integrity engine. If you pass a string from a CMS or markdown code fence, it parses and validates it automatically, surfacing inline diagnostics if schema constraints fail:

```tsx
import { NetworkLabPlayer } from 'react-network-lab-viewer';
import 'react-network-lab-viewer/style.css';

const markdownJson = `
{
  "id": "lan-quick-test",
  "title": "Access Layer Test",
  "devices": [
    { "id": "sw1", "name": "Access-SW", "type": "switch", "x": 30, "y": 50 },
    { "id": "pc1", "name": "Workstation", "type": "pc", "x": 70, "y": 50 }
  ],
  "links": [
    { "id": "link1", "source": "sw1", "target": "pc1", "cableType": "copper-straight", "standard": "100BASE-TX" }
  ]
}
`;

export const DocViewer = () => {
  return <NetworkLabPlayer scenario={markdownJson} theme="light" />;
};
```

### Mode 3: Dynamic Cisco Operational State & Live CAM / MAC Table Tracking

You can define dynamic operational state (`show` commands) that update live as simulation steps progress:

```tsx
const scenario: LabScenarioData = {
  id: 'port-security-demo',
  title: 'Cisco Port-Security & Sticky MAC Demo',
  devices: [
    {
      id: 'sw1',
      name: 'Access-Switch-1',
      type: 'switch',
      x: 50,
      y: 40,
      initialState: [
        {
          command: 'show port-security interface Fa0/1',
          output: 'Port Security : Enabled\nPort Status : Secure-up\nViolation Mode : Shutdown\nSecurity Violation Count : 0'
        },
        {
          command: 'show mac address-table',
          output: '          Mac Address Table\n-------------------------------------------\nTotal Mac Addresses: 0'
        }
      ]
    }
  ],
  links: [/* ... */],
  steps: [
    {
      step: 1,
      title: 'Host Connection & Sticky MAC Learning',
      source: 'pc1',
      target: 'sw1',
      packetLabel: 'ARP',
      result: 'delivered',
      explanation: 'Switch dynamically registers station MAC address on Fa0/1.',
      deviceStates: [
        {
          deviceId: 'sw1',
          commands: [
            {
              command: 'show mac address-table',
              output: '          Mac Address Table\n-------------------------------------------\n  10    0050.7966.6801    STICKY      Fa0/1\nTotal Mac Addresses: 1'
            }
          ]
        }
      ]
    }
  ]
};
```

---

## 🖥️ Interactive Troubleshooting Terminal & Inspector

The player includes an authentic multi-tab terminal inspector:

- **Running-Config**: Static Cisco IOS configuration blocks.
- **Operational State (CLI)**: Interactive Cisco `show` commands with quick-switching pills, active hostnames (`Switch# show ...`), and syntax highlighting for status transitions (`err-disabled`, `connected`, `STICKY`).
- **Syslog Console**: Accumulated real-time syslog stream buffer with event counters and severity color codes.
- **PDU Header Inspector**: Wireshark-inspired multi-tier accordion for inspecting Layer 2 (Ethernet II), Layer 3 (IPv4 / ARP), and Layer 4 (TCP / UDP / ICMP) protocol headers, complete with rogue MAC security violation alerts.
- **Forwarding Tables (FIB / State Tables)**: Structured, filterable Cyber-Data-Grids for MAC Address Tables (VLAN, MAC, Type, Port, Age), IPv4 Routing Tables / FIB with protocol badges (`[C]`, `[S*]`, `[O]`, `[B]`), and ARP Cache (`REACHABLE`, `STALE`, `STATIC`).
- **Visual Longest Prefix Match (LPM)**: Active evaluation of destination IPs and highlighted glowing indicators displaying hardware routing decisions during simulation steps.
- **Libpcap (.pcap) Wireshark Exporter**: Native client-side Libpcap 2.4 binary synthesis (`Download Capture (.pcap)`) for opening trace streams directly in Wireshark.

---

## 🔍 Interactive Topology Canvas (Zoom & Pan Architecture)

The topology canvas provides fluid CAD/Packet Tracer-style vector navigation:

- **Non-Scaling Vector Strokes**: All SVG cables, LEDs, badge pill borders, and packet lines enforce `vectorEffect="non-scaling-stroke"` with clean vector square endpoints (`stroke-linecap: butt;`). Lines remain slender (2px / 2.5px) and razor-sharp across all zoom factors with zero stroke bloating or blurry rounded caps.
- **Viewport-Independent Badge & Font Scaling**: Port badges ("Fa0/1", "Gi0/0/1") and link standard badges ("100BASE-TX", "1000BASE-SX", "Serial-V35") derive their scale inverted to the active zoom level (`transform: scale(1 / zoomFactor)` centered on the badge anchor). Badges never balloon or warp during high zoom, maintaining constant crisp readability.
- **Dual Zoom Controls (Top Bar & Floating Canvas Toolbar)**:
  - **SimulationBar**: Synchronized top controls with Zoom Out (`-`), Active Zoom percentage (`100%`), Zoom In (`+`), and 1-click Reset View (`1:1`).
  - **TopologyCanvas**: Floating bottom-left toolbar for instant on-canvas adjustment.
  - Clamped strictly between **0.5x (50%)** and **3.0x (300%)**.
- **Mouse Wheel & Ctrl+Wheel Zooming**: Smooth cursor-centric zooming that locks the point under the mouse pointer stationary while scaling.
- **Keyboard Shortcuts**: Native hotkeys `Ctrl + +` / `Ctrl + =` (Zoom In), `Ctrl + -` (Zoom Out), and `Ctrl + 0` (Reset Zoom to 100%).
- **Canvas Panning**: Left-click (or middle-click) and drag anywhere on the empty canvas background to freely pan the entire topology without moving individual devices.
- **Double-Click Reset**: Double-clicking the empty background quickly restores 1:1 (100%) zoom and reset pan coordinates.
- **Zoom-Compensated Device Dragging**: Live device node dragging scales mouse delta movement by `1 / zoom`, maintaining a locked 1:1 relationship between the mouse cursor and the dragged device at any zoom factor.
- **Subpixel Vector Precision & Crisp Rendering**: Viewport utilizes `shape-rendering: geometricPrecision; text-rendering: geometricPrecision; vector-effect: non-scaling-stroke;` and eliminates immutable 1x GPU texture caching, ensuring razor-sharp Cisco hardware glyphs, cable strokes, and badge typography at 150%, 200%, and 300% zoom.
- **Dynamic Grid Alignment**: The canvas dot grid dynamically pans and scales with the viewport for realistic visual depth.

---

## 📋 JSON Schema Reference

| Property | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | **Yes** | Unique identifier for scenario |
| `title` | `string` | **Yes** | Scenario title displayed in top bar |
| `description` | `string` | No | Optional subtitle or instructions |
| `downloadUrl` | `string` | No | URL to download Cisco Packet Tracer `.pkt` file |
| `devices` | `NetworkDevice[]` | **Yes** | Array of devices (`id`, `name`, `type`, `x`, `y`, `configs`, `initialState`) |
| `devices[].initialState` | `DeviceCommandOutput[]` | No | Default operational CLI commands (`command`, `output`) before simulation starts |
| `links` | `NetworkLink[]` | **Yes** | Array of links (`id`, `source`, `target`, `cableType`, `standard`, `status`) |
| `steps` | `SimulationStep[] | No | Step-by-step packet animation & violation sequence (fallback for single-track scenarios) |
| `steps[].pdu` | `PduDetails` | No | Structured Layer 2, Layer 3, and Layer 4 protocol headers |
| `steps[].deviceStates` | `DeviceStepState[]` | No | Dynamic operational state updates applied when this step is reached |
| `vlans` | `VlanDefinition[]` | No | Array of VLAN domain definitions (`id`, `name`, `color`, `subnet`, `description`) |
| `links[].vlanConfig` | `LinkVlanConfig` | No | VLAN port configuration (`mode: 'access' \| 'trunk' \| 'routed'`, `accessVlan`, `allowedVlans`, `nativeVlan`) |
| `steps[].vlanId` | `number` | No | Explicit 802.1Q VLAN ID for simulated frame (defaults to link/header configuration) |
| `variants` | `ScenarioVariant[]` | No | Multi-mode scenario execution branches (`vulnerable` vs `hardened`) |
| `variants[].id` | `'vulnerable' \| 'hardened'` | **Yes** | Variant identifier mode |
| `variants[].label` | `string` | **Yes** | Human-readable mode label displayed in segmented pill switch |
| `variants[].badgeText` | `string` | No | Policy state badge label (e.g. `POLICY: UNRESTRICTED`, `POLICY: HARDENED`) |
| `variants[].deviceOverrides` | `Array<{ deviceId, configs?, initialState? }>` | No | Variant-specific device config and CLI operational state overrides |
| `defaultVariant` | `'vulnerable' \| 'hardened'` | No | Initial active scenario variant (defaults to `'vulnerable'`) |

---

## 🏷️ Multi-VLAN Color-Coding & Visual 802.1Q Tagging

Native VLAN domain visualization and IEEE 802.1Q frame tagging:

1. **Access Ports & VLAN Accent Strokes**:
   - Access links and endpoints visually display their assigned VLAN color palette (e.g. `#38bdf8` for VLAN 10, `#34d399` for VLAN 20).
   - Port badges feature VLAN identification chips (`[V10]`, `[V20]`) and matching LED status rings.
2. **802.1Q Trunk Multi-Strand Cables**:
   - Trunk links carrying multiple VLANs render alternating multi-color vector dash segments with an underlay casing line.
   - Dedicated midpoint badges indicate trunk mode and allowed VLANs (e.g., `802.1Q: [10, 20, 99]`).
3. **Dynamic 802.1Q Packet Badges**:
   - Frames in transit across 802.1Q trunk links render an explicit visual 802.1Q VLAN tag badge (e.g. `[VLAN 10]`) with a colored halo.
   - Frames exiting an access port show an `[Untagged]` state indicator, reflecting 802.1Q tag stripping on egress.
4. **VLAN Legend & Broadcast Domain Isolation Filter**:
   - Interactive canvas HUD overlay allowing users to view all configured VLAN domains or isolate a single broadcast domain.
   - Filtering dims non-member links and devices with grayscale attenuation while bathing active VLAN domain members in a glowing aura.
5. **Full Backward Compatibility**:
   - Scenarios without VLAN attributes render standard interface cables and badges with zero extra clutter.

---

## ⚔️ vs. 🛡️ Attack-Mode vs. Defense-Mode (Interactive Scenario & Hardening Toggle)

The simulation engine supports dual-scenario comparison branching:

1. **Branch A: "vulnerable" / Attack**:
   - Baseline vulnerability exploited (e.g. CAM overflow / MAC spoofing, unauthenticated 802.1X, open access ports).
   - Attack traffic successfully breaches network boundaries and flows to core gateways.
2. **Branch B: "hardened" / Defense**:
   - Mitigations actively enforced (e.g. Port-Security with violation shutdown, DHCP Snooping / DAI, ACLs).
   - Switch drops rogue packets, triggers syslog alarms (`%PM-4-ERR_DISABLE`), and shuts down compromised switchports.
3. **Cyber-Styled Segmented Switch in SimulationBar**:
   - Prominent toggle between `⚔️ Attack / Ungehärtet` (rose/crimson glow) and `🛡️ Defense / Gehärtet` (teal/emerald glow).
   - Seamless hot-reloading: immediately resets transient link states, clears syslog buffers, resets the step runner, and applies variant `deviceOverrides` to device configs and CLI states.
   - Backward-compatible: auto-hides when a scenario does not define multiple variants.

### Coordinate System

Device coordinates (`x`, `y`) are specified as percentage values from `0` to `100`:

- `x: 0` = Left edge, `x: 100` = Right edge
- `y: 0` = Top edge, `y: 100` = Bottom edge

---

## 🐳 Docker Runtime

Spin up the development sandbox and live hot-module replacement rig using Docker Compose:

```bash
docker compose up --build
```

Then navigate to `http://localhost:35173` in your browser.

---

## 🛠️ Development & Testing Commands

```bash
# Install dependencies
npm install

# Run local development server with Vite
npm run dev

# Run full Vitest unit test suite (100% pass)
npm run test

# Run Vite library build (ESM, CJS, and .d.ts rollup)
npm run build
```

---

## 📄 License

MIT © Kevin Krummsdorf
