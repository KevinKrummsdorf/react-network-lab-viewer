import { LabScenarioData } from '../src/types';

export const campusScenario: LabScenarioData = {
  id: 'campus-security-lab-01',
  title: 'Enterprise Campus LAN & 802.1X / Port Security Lab',
  description: 'Demonstrating Gigabit Fiber Uplink, 100BASE-TX Access Edge, and Dynamic Port-Security err-disable trigger.',
  downloadUrl: 'https://example.com/labs/campus-security-lab-01.pkt',
  devices: [
    {
      id: 'r1',
      name: 'HQ-Core-Router',
      type: 'router',
      x: 18,
      y: 35,
      configs: [
        {
          title: 'show ip interface brief',
          content: 'Interface              IP-Address      OK? Method Status                Protocol\nGigabitEthernet0/0/0   192.168.10.1    YES NVRAM  up                    up      \nGigabitEthernet0/0/1   10.0.0.1        YES NVRAM  up                    up      '
        },
        {
          title: 'show ip route',
          content: 'Codes: C - connected, S - static, R - RIP, O - OSPF\n\nGateway of last resort is not set\n\n      10.0.0.0/24 is subnetted, 1 subnets\nC        10.0.0.0 is directly connected, GigabitEthernet0/0/1\n      192.168.10.0/24 is subnetted, 1 subnets\nC        192.168.10.0 is directly connected, GigabitEthernet0/0/0'
        }
      ]
    },
    {
      id: 'sw1',
      name: 'Floor1-Access-SW',
      type: 'switch',
      x: 50,
      y: 35,
      configs: [
        {
          title: 'show port-security interface FastEthernet0/2',
          content: 'Port Security              : Enabled\nPort Status                : Secure-down\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 1\nSticky MAC Addresses       : 0\nLast Source Address:Vlan   : 0050.7966.6803:10\nSecurity Violation Count   : 1'
        },
        {
          title: 'show interfaces status',
          content: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         err-disabled 10         auto    auto  100BASE-TX'
        }
      ]
    },
    {
      id: 'pc1',
      name: 'Alice-Workstation',
      type: 'pc',
      x: 82,
      y: 20,
      configs: [
        {
          title: 'ipconfig /all',
          content: 'FastEthernet0 Connection:\n   Connection-specific DNS Suffix: corp.internal\n   Link-local IPv6 Address .........: fe80::a1b2:c3d4:e5f6\n   IPv4 Address. . . . . . . . . . . : 192.168.10.15\n   Subnet Mask . . . . . . . . . . . : 255.255.255.0\n   Default Gateway . . . . . . . . . : 192.168.10.1\n   Physical Address. . . . . . . . . : 0050.7966.6801'
        }
      ]
    },
    {
      id: 'pc2',
      name: 'Rogue-Laptop',
      type: 'pc',
      x: 82,
      y: 65,
      configs: [
        {
          title: 'ifconfig eth0',
          content: 'eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500\n        inet 192.168.10.99  netmask 255.255.255.0  broadcast 192.168.10.255\n        ether 00:50:79:66:68:03  txqueuelen 1000  (Ethernet)\n        RX packets 0  bytes 0 (0.0 B)\n        TX packets 14  bytes 1176 (1.1 KB)'
        }
      ]
    },
    {
      id: 'srv1',
      name: 'DC-RADIUS-Server',
      type: 'server',
      x: 18,
      y: 75,
      configs: [
        {
          title: 'cat /etc/freeradius/clients.conf',
          content: 'client 192.168.10.2 {\n    secret = CiscoNetworkSecretKey2026\n    shortname = Floor1-Access-SW\n}'
        }
      ]
    },
    {
      id: 'fw1',
      name: 'Edge-ASA-Firewall',
      type: 'firewall',
      x: 50,
      y: 75,
      configs: [
        {
          title: 'show access-list',
          content: 'access-list OUTSIDE_IN extended permit tcp any host 10.0.0.10 eq 443 (hitcnt=142)\naccess-list OUTSIDE_IN extended deny ip any any (hitcnt=892)'
        }
      ]
    }
  ],
  links: [
    {
      id: 'link-r1-sw1',
      source: 'r1',
      target: 'sw1',
      sourcePort: 'Gi0/0/0',
      targetPort: 'Gi0/1',
      cableType: 'fiber',
      standard: '1000BASE-SX',
      speed: '1 Gbps',
      status: 'up'
    },
    {
      id: 'link-sw1-pc1',
      source: 'sw1',
      target: 'pc1',
      sourcePort: 'Fa0/1',
      targetPort: 'FastEth0',
      cableType: 'copper-straight',
      standard: '100BASE-TX',
      speed: '100 Mbps',
      status: 'up'
    },
    {
      id: 'link-sw1-pc2',
      source: 'sw1',
      target: 'pc2',
      sourcePort: 'Fa0/2',
      targetPort: 'Eth0',
      cableType: 'copper-straight',
      standard: '100BASE-TX',
      speed: '100 Mbps',
      status: 'up'
    },
    {
      id: 'link-r1-srv1',
      source: 'r1',
      target: 'srv1',
      sourcePort: 'Gi0/0/1',
      targetPort: 'Eth0',
      cableType: 'copper-straight',
      standard: '1000BASE-T',
      speed: '1 Gbps',
      status: 'up'
    },
    {
      id: 'link-r1-fw1',
      source: 'r1',
      target: 'fw1',
      sourcePort: 'Serial0/1/0',
      targetPort: 'Serial0',
      cableType: 'serial',
      standard: 'Serial-V35',
      speed: '2.048 Mbps',
      status: 'up'
    }
  ],
  steps: [
    {
      step: 1,
      title: 'Legitimate Station ARP Probe',
      source: 'pc1',
      target: 'sw1',
      packetLabel: 'ARP Request',
      result: 'delivered',
      explanation: 'Alice sends ARP announcement. Switch records authenticated MAC (0050.7966.6801) on Fa0/1.'
    },
    {
      step: 2,
      title: 'Uplink Forwarding to Core Gateway',
      source: 'sw1',
      target: 'r1',
      packetLabel: '802.1Q Trunk Frame',
      result: 'delivered',
      explanation: 'Traffic forwarded over 1000BASE-SX multi-mode optical fiber uplink to Core Router gateway.'
    },
    {
      step: 3,
      title: 'Rogue Device Connects to Fa0/2',
      source: 'pc2',
      target: 'sw1',
      packetLabel: 'DHCP Discover',
      result: 'delivered',
      explanation: 'Unauthorized device with MAC (0050.7966.6803) transmits frame on secured access port Fa0/2.'
    },
    {
      step: 4,
      title: 'Port-Security Violation Triggered',
      source: 'sw1',
      target: 'pc2',
      packetLabel: 'Violation Drop',
      result: 'dropped',
      explanation: 'Switch detects unauthorized MAC exceeding maximum allowed threshold (1). Interface Fa0/2 transitions to err-disabled.',
      affectedLinkId: 'link-sw1-pc2',
      newLinkStatus: 'err-disabled',
      consoleLog: {
        deviceId: 'sw1',
        message: '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/2, putting Fa0/2 in err-disable state'
      }
    }
  ]
};
