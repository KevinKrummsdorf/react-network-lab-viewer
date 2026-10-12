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
All devices are crafted using authentic, scalable Cisco vector specifications in [src/components/icons/cisco/](file:///c:/Users/kevin/Desktop/projects/react-network-lab-viewer/src/components/icons/cisco/):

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
| `copper-crossover`| Dashed Purple line (`#a855f7`) | `100BASE-TX`, `1000BASE-T` |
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

---

## 📋 JSON Schema Reference

| Property | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | **Yes** | Unique identifier for scenario |
| `title` | `string` | **Yes** | Scenario title displayed in top bar |
| `description` | `string` | No | Optional subtitle or instructions |
| `downloadUrl` | `string` | No | URL to download Cisco Packet Tracer `.pkt` file |
| `devices` | `NetworkDevice[]` | **Yes** | Array of devices (`id`, `name`, `type`, `x`, `y`, `configs`) |
| `links` | `NetworkLink[]` | **Yes** | Array of links (`id`, `source`, `target`, `cableType`, `standard`, `status`) |
| `steps` | `SimulationStep[]`| No | Step-by-step packet animation & violation sequence |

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

Then navigate to `http://localhost:5173` in your browser.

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
MIT © Kevin
