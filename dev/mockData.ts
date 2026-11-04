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
      tables: {
        routingTable: [
          {
            protocol: 'C',
            prefix: '192.168.10.0/24',
            nextHop: 'Directly Connected',
            metric: '[0/0]',
            interface: 'Gi0/0.10'
          },
          {
            protocol: 'C',
            prefix: '192.168.20.0/24',
            nextHop: 'Directly Connected',
            metric: '[0/0]',
            interface: 'Gi0/0.20'
          },
          {
            protocol: 'S',
            prefix: '0.0.0.0/0',
            nextHop: '10.0.0.2',
            metric: '[1/0]',
            interface: 'Serial1/0',
            isDefaultGateway: true
          }
        ],
        arpTable: [
          {
            ipAddress: '192.168.10.15',
            macAddress: '00:0C:CF:88:11:01',
            interface: 'Gi0/0.10',
            state: 'REACHABLE'
          },
          {
            ipAddress: '192.168.20.10',
            macAddress: '00:50:79:FE:DC:BA',
            interface: 'Gi0/0.20',
            state: 'REACHABLE'
          }
        ]
      },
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
      tables: {
        macTable: [
          {
            vlan: 10,
            macAddress: '00:50:79:66:68:01',
            type: 'STICKY',
            port: 'Fa0/1',
            ageSeconds: 0
          },
          {
            vlan: 10,
            macAddress: '00:50:79:AA:BB:CC',
            type: 'DYNAMIC',
            port: 'Fa0/2',
            ageSeconds: 42
          },
          {
            vlan: 1,
            macAddress: '00:0C:CF:10:00:01',
            type: 'DYNAMIC',
            port: 'Gi0/1',
            ageSeconds: 15
          }
        ]
      },
      configs: [
        {
          title: 'show port-security interface FastEthernet0/1',
          content: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.7966.6801:10\nSecurity Violation Count   : 0'
        },
        {
          title: 'show interfaces status',
          content: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
        }
      ],
      initialState: [
        {
          command: 'show port-security interface Fa0/1',
          output: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 0\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 0\nLast Source Address:Vlan   : 0000.0000.0000:0\nSecurity Violation Count   : 0'
        },
        {
          command: 'show mac address-table',
          output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\nTotal Mac Addresses for this criterion: 0'
        },
        {
          command: 'show interfaces status',
          output: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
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
  vlans: [
    { id: 10, name: 'Clients & Workstations', color: '#38bdf8', subnet: '192.168.10.0/24' },
    { id: 20, name: 'Data Center & RADIUS', color: '#34d399', subnet: '192.168.20.0/24' },
    { id: 99, name: 'Network Management', color: '#fbbf24', subnet: '192.168.99.0/24' }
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
      status: 'up',
      vlanConfig: {
        mode: 'trunk',
        allowedVlans: [10, 20, 99],
        nativeVlan: 1
      }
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
      status: 'up',
      vlanConfig: {
        mode: 'access',
        accessVlan: 10
      }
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
      status: 'up',
      vlanConfig: {
        mode: 'access',
        accessVlan: 10
      }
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
      status: 'up',
      vlanConfig: {
        mode: 'access',
        accessVlan: 20
      }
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
      status: 'up',
      vlanConfig: {
        mode: 'routed'
      }
    }
  ],
  defaultVariant: 'hardened',
  variants: [
    {
      id: 'vulnerable',
      label: 'Ungehärtet (CAM Overflow / Spoofing)',
      description: 'Ohne Port-Security akzeptiert der Switch beliebige MAC-Frames und flutet sie ins Netzwerk.',
      badgeText: 'UNPROTECTED',
      deviceOverrides: [
        {
          deviceId: 'sw1',
          configs: [
            {
              title: 'show running-config interface FastEthernet0/1',
              content: 'interface FastEthernet0/1\n description Workstation-Alice\n switchport mode access\n switchport access vlan 10\n! (Port-Security disabled / no port-security)\n spanning-tree portfast'
            },
            {
              title: 'show interfaces status',
              content: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
            }
          ],
          initialState: [
            {
              command: 'show port-security interface Fa0/1',
              output: 'Port Security              : Disabled\nPort Status                : Unsecure\nViolation Mode             : None\nMaximum MAC Addresses      : N/A\nTotal MAC Addresses        : 0'
            },
            {
              command: 'show mac address-table',
              output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\nTotal Mac Addresses for this criterion: 0'
            },
            {
              command: 'show interfaces status',
              output: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
            }
          ]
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
          explanation: 'Alice sends ARP announcement. Switch records authenticated MAC (0050.7966.6801) on Fa0/1.',
          pdu: {
            layer2: {
              srcMac: '00:50:79:66:68:01',
              dstMac: 'FF:FF:FF:FF:FF:FF',
              etherType: 'ARP'
            },
            layer3: {
              srcIp: '192.168.10.15',
              dstIp: '192.168.10.1',
              protocol: 'ARP'
            }
          },
          deviceStates: [
            {
              deviceId: 'sw1',
              commands: [
                {
                  command: 'show mac address-table',
                  output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n  10    0050.7966.6801    DYNAMIC     Fa0/1\nTotal Mac Addresses for this criterion: 1'
                }
              ]
            }
          ]
        },
        {
          step: 2,
          title: 'Spoofed MAC Frame Inundation (Attack)',
          source: 'pc2',
          target: 'sw1',
          packetLabel: 'HTTP SYN (Spoofed)',
          result: 'delivered',
          explanation: 'Ohne Port-Security akzeptiert der Switch den Frame. Der Angreifer infiltriert das Subnetz.',
          pdu: {
            layer1: {
              interfacePath: 'Fa0/2 -> Fa0/1',
              physicalStandard: '100BASE-TX',
              frameLengthBytes: 64,
              encapsulationType: 'Ethernet II'
            },
            layer2: {
              srcMac: '00:50:79:AA:BB:CC (Rogue MAC!)',
              dstMac: '00:0C:CF:88:11:01',
              etherType: 'IPv4'
            },
            layer3: {
              srcIp: '192.168.10.99',
              dstIp: '10.0.0.1',
              protocol: 'TCP',
              ttl: 64
            },
            layer4: {
              srcPort: 49152,
              dstPort: 80,
              flags: ['SYN'],
              payloadSummary: 'HTTP Connection Request (SYN segment)'
            },
            layer7: {
              protocol: 'HTTP',
              summary: 'HTTP Connection Request (SYN segment)',
              fields: {
                'Method': 'GET',
                'Host': '10.0.0.1',
                'User-Agent': 'Mozilla/5.0 (Rogue-Laptop)'
              }
            },
            notes: 'Ohne Port-Security akzeptiert der Switch den Frame. Der Angreifer infiltriert das Subnetz.'
          },
          deviceStates: [
            {
              deviceId: 'sw1',
              commands: [
                {
                  command: 'show mac address-table',
                  output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n  10    0050.7966.6801    DYNAMIC     Fa0/1\n  10    0050.79aa.bbcc    DYNAMIC     Fa0/2\nTotal Mac Addresses for this criterion: 2'
                },
                {
                  command: 'show interfaces status',
                  output: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
                }
              ]
            }
          ]
        },
        {
          step: 3,
          title: 'Uplink Forwarding to Core Gateway',
          source: 'sw1',
          target: 'r1',
          packetLabel: '802.1Q Trunk Frame',
          result: 'delivered',
          matchedRoutePrefix: '0.0.0.0/0',
          explanation: 'Switch floods frame out Gi0/0/1 to Core Router gateway.',
          pdu: {
            layer2: {
              srcMac: '00:0C:CF:88:11:01',
              dstMac: '00:0C:CF:10:00:01',
              etherType: '802.1Q',
              vlanId: 10
            },
            layer3: {
              srcIp: '192.168.10.99',
              dstIp: '10.0.0.1',
              protocol: 'TCP',
              ttl: 63
            },
            notes: 'Angreifer-Traffic wird über den Uplink an den HQ Core Router weitergeleitet.'
          }
        }
      ]
    },
    {
      id: 'hardened',
      label: 'Gehärtet (Port-Security Shutdown)',
      description: 'Port-Security überwacht Fa0/1 und schaltet den Port bei unautorisierter MAC-Adresse sofort in den err-disable Status.',
      badgeText: 'PROTECTED',
      deviceOverrides: [
        {
          deviceId: 'sw1',
          configs: [
            {
              title: 'show port-security interface FastEthernet0/1',
              content: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.7966.6801:10\nSecurity Violation Count   : 0'
            },
            {
              title: 'show interfaces status',
              content: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
            }
          ],
          initialState: [
            {
              command: 'show port-security interface Fa0/1',
              output: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 0\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 0\nLast Source Address:Vlan   : 0000.0000.0000:0\nSecurity Violation Count   : 0'
            },
            {
              command: 'show mac address-table',
              output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\nTotal Mac Addresses for this criterion: 0'
            },
            {
              command: 'show interfaces status',
              output: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  connected    10         full     100  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
            }
          ]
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
          explanation: 'Alice sends ARP announcement. Switch records authenticated MAC (0050.7966.6801) on Fa0/1.',
          pdu: {
            layer2: {
              srcMac: '00:50:79:66:68:01',
              dstMac: 'FF:FF:FF:FF:FF:FF',
              etherType: 'ARP'
            },
            layer3: {
              srcIp: '192.168.10.15',
              dstIp: '192.168.10.1',
              protocol: 'ARP'
            }
          },
          deviceStates: [
            {
              deviceId: 'sw1',
              commands: [
                {
                  command: 'show mac address-table',
                  output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n  10    0050.7966.6801    STICKY      Fa0/1\nTotal Mac Addresses for this criterion: 1'
                },
                {
                  command: 'show port-security interface Fa0/1',
                  output: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.7966.6801:10\nSecurity Violation Count   : 0'
                }
              ]
            }
          ]
        },
        {
          step: 2,
          title: 'Port-Security Spoofed Frame',
          source: 'pc2',
          target: 'sw1',
          packetLabel: 'HTTP SYN (Spoofed)',
          result: 'dropped',
          explanation: 'Port-Security greift: Switch droppt den Frame und schaltet Fa0/1 sofort ab.',
          affectedLinkId: 'link-sw1-pc1',
          newLinkStatus: 'err-disabled',
          consoleLog: {
            deviceId: 'sw1',
            message: '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/1, putting Fa0/1 in err-disable state'
          },
          pdu: {
            layer1: {
              interfacePath: 'Fa0/2 -> Fa0/1',
              physicalStandard: '100BASE-TX',
              frameLengthBytes: 64,
              encapsulationType: 'Ethernet II'
            },
            layer2: {
              srcMac: '00:50:79:AA:BB:CC (Rogue MAC!)',
              dstMac: '00:0C:CF:88:11:01',
              etherType: 'IPv4'
            },
            layer3: {
              srcIp: '192.168.10.99',
              dstIp: '10.0.0.1',
              protocol: 'TCP',
              ttl: 64
            },
            layer4: {
              srcPort: 49152,
              dstPort: 80,
              flags: ['SYN'],
              payloadSummary: 'HTTP Connection Request (SYN segment)'
            },
            layer7: {
              protocol: 'HTTP',
              summary: 'HTTP Connection Request (SYN segment)',
              fields: {
                'Method': 'GET',
                'Host': '10.0.0.1',
                'User-Agent': 'Mozilla/5.0 (Rogue-Laptop)'
              }
            },
            notes: 'Port-Security greift: Switch droppt den Frame und schaltet Fa0/1 sofort ab.'
          },
          deviceStates: [
            {
              deviceId: 'sw1',
              commands: [
                {
                  command: 'show port-security interface Fa0/1',
                  output: 'Port Security              : Enabled\nPort Status                : Secure-shutdown\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.79aa.bbcc:10\nSecurity Violation Count   : 1'
                },
                {
                  command: 'show interfaces status',
                  output: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  err-disabled 10         auto    auto  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
                }
              ]
            }
          ]
        },
        {
          step: 3,
          title: 'Uplink Forwarding to Core Gateway',
          source: 'sw1',
          target: 'r1',
          packetLabel: '802.1Q Trunk Frame',
          result: 'delivered',
          matchedRoutePrefix: '0.0.0.0/0',
          explanation: 'Traffic forwarded over 1000BASE-SX multi-mode optical fiber uplink to Core Router gateway.',
          pdu: {
            layer2: {
              srcMac: '00:0C:CF:88:11:01',
              dstMac: '00:0C:CF:10:00:01',
              etherType: '802.1Q',
              vlanId: 10
            },
            layer3: {
              srcIp: '192.168.10.15',
              dstIp: '10.0.0.1',
              protocol: 'IPv4',
              ttl: 64
            },
            notes: 'IEEE 802.1Q Encapsulation: VLAN 10 (Corporate Access VLAN)'
          }
        },
        {
          step: 4,
          title: 'RADIUS Server Policy Verification',
          source: 'r1',
          target: 'srv1',
          packetLabel: 'RADIUS Access-Request',
          result: 'delivered',
          explanation: 'Core Gateway queries FreeRADIUS server for 802.1X authorization policy.',
          pdu: {
            layer1: {
              interfacePath: 'Gi0/0/1 -> Eth0',
              physicalStandard: '1000BASE-T',
              frameLengthBytes: 516,
              encapsulationType: 'Ethernet II'
            },
            layer2: {
              srcMac: '00:0C:CF:10:00:01',
              dstMac: '00:50:79:FE:DC:BA',
              etherType: 'IPv4'
            },
            layer3: {
              srcIp: '192.168.10.1',
              dstIp: '192.168.10.2',
              protocol: 'UDP',
              ttl: 64
            },
            layer4: {
              srcPort: 54112,
              dstPort: 1812,
              payloadSummary: 'RADIUS Access-Request (Attribute 1 = "Alice-Workstation")'
            },
            layer7: {
              protocol: 'RADIUS',
              summary: 'Access-Request (Attribute 1 = "Alice-Workstation")',
              fields: {
                'Code': '1 (Access-Request)',
                'Identifier': 42,
                'User-Name': 'Alice-Workstation',
                'NAS-IP-Address': '192.168.10.1'
              }
            },
            notes: 'RFC 2865 Remote Authentication Dial In User Service (RADIUS)'
          }
        }
      ]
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
      explanation: 'Alice sends ARP announcement. Switch records authenticated MAC (0050.7966.6801) on Fa0/1.',
      pdu: {
        layer2: {
          srcMac: '00:50:79:66:68:01',
          dstMac: 'FF:FF:FF:FF:FF:FF',
          etherType: 'ARP'
        },
        layer3: {
          srcIp: '192.168.10.15',
          dstIp: '192.168.10.1',
          protocol: 'ARP'
        }
      },
      deviceStates: [
        {
          deviceId: 'sw1',
          commands: [
            {
              command: 'show mac address-table',
              output: '          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n  10    0050.7966.6801    STICKY      Fa0/1\nTotal Mac Addresses for this criterion: 1'
            },
            {
              command: 'show port-security interface Fa0/1',
              output: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.7966.6801:10\nSecurity Violation Count   : 0'
            }
          ]
        }
      ]
    },
    {
      step: 2,
      title: 'Port-Security Spoofed Frame',
      source: 'pc2',
      target: 'sw1',
      packetLabel: 'HTTP SYN (Spoofed)',
      result: 'dropped',
      explanation: 'Port-Security greift: Switch droppt den Frame und schaltet Fa0/1 sofort ab.',
      affectedLinkId: 'link-sw1-pc1',
      newLinkStatus: 'err-disabled',
      consoleLog: {
        deviceId: 'sw1',
        message: '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/1, putting Fa0/1 in err-disable state'
      },
      pdu: {
        layer1: {
          interfacePath: 'Fa0/2 -> Fa0/1',
          physicalStandard: '100BASE-TX',
          frameLengthBytes: 64,
          encapsulationType: 'Ethernet II'
        },
        layer2: {
          srcMac: '00:50:79:AA:BB:CC (Rogue MAC!)',
          dstMac: '00:0C:CF:88:11:01',
          etherType: 'IPv4'
        },
        layer3: {
          srcIp: '192.168.10.99',
          dstIp: '10.0.0.1',
          protocol: 'TCP',
          ttl: 64
        },
        layer4: {
          srcPort: 49152,
          dstPort: 80,
          flags: ['SYN'],
          payloadSummary: 'HTTP Connection Request (SYN segment)'
        },
        layer7: {
          protocol: 'HTTP',
          summary: 'HTTP Connection Request (SYN segment)',
          fields: {
            'Method': 'GET',
            'Host': '10.0.0.1',
            'User-Agent': 'Mozilla/5.0 (Rogue-Laptop)'
          }
        },
        notes: 'Port-Security greift: Switch droppt den Frame und schaltet Fa0/1 sofort ab.'
      },
      deviceStates: [
        {
          deviceId: 'sw1',
          commands: [
            {
              command: 'show port-security interface Fa0/1',
              output: 'Port Security              : Enabled\nPort Status                : Secure-shutdown\nViolation Mode             : Shutdown\nAging Time                 : 0 mins\nAging Type                 : Absolute\nSecureStatic Address Aging : Disabled\nMaximum MAC Addresses      : 1\nTotal MAC Addresses        : 1\nConfigured MAC Addresses   : 0\nSticky MAC Addresses       : 1\nLast Source Address:Vlan   : 0050.79aa.bbcc:10\nSecurity Violation Count   : 1'
            },
            {
              command: 'show interfaces status',
              output: 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi0/1     Uplink-to-R1       connected    trunk      full    1000  1000BASE-SX\nFa0/1     Workstation-Alice  err-disabled 10         auto    auto  100BASE-TX\nFa0/2     Guest-Drop         connected    10         full     100  100BASE-TX'
            }
          ]
        }
      ]
    },
    {
      step: 3,
      title: 'Uplink Forwarding to Core Gateway',
      source: 'sw1',
      target: 'r1',
      packetLabel: '802.1Q Trunk Frame',
      result: 'delivered',
      matchedRoutePrefix: '0.0.0.0/0',
      explanation: 'Traffic forwarded over 1000BASE-SX multi-mode optical fiber uplink to Core Router gateway.',
      pdu: {
        layer2: {
          srcMac: '00:0C:CF:88:11:01',
          dstMac: '00:0C:CF:10:00:01',
          etherType: '802.1Q',
          vlanId: 10
        },
        layer3: {
          srcIp: '192.168.10.15',
          dstIp: '10.0.0.1',
          protocol: 'IPv4',
          ttl: 64
        },
        notes: 'IEEE 802.1Q Encapsulation: VLAN 10 (Corporate Access VLAN)'
      }
    },
    {
      step: 4,
      title: 'RADIUS Server Policy Verification',
      source: 'r1',
      target: 'srv1',
      packetLabel: 'RADIUS Access-Request',
      result: 'delivered',
      explanation: 'Core Gateway queries FreeRADIUS server for 802.1X authorization policy.',
      pdu: {
        layer1: {
          interfacePath: 'Gi0/0/1 -> Eth0',
          physicalStandard: '1000BASE-T',
          frameLengthBytes: 516,
          encapsulationType: 'Ethernet II'
        },
        layer2: {
          srcMac: '00:0C:CF:10:00:01',
          dstMac: '00:50:79:FE:DC:BA',
          etherType: 'IPv4'
        },
        layer3: {
          srcIp: '192.168.10.1',
          dstIp: '192.168.10.2',
          protocol: 'UDP',
          ttl: 64
        },
        layer4: {
          srcPort: 54112,
          dstPort: 1812,
          payloadSummary: 'RADIUS Access-Request (Attribute 1 = "Alice-Workstation")'
        },
        layer7: {
          protocol: 'RADIUS',
          summary: 'Access-Request (Attribute 1 = "Alice-Workstation")',
          fields: {
            'Code': '1 (Access-Request)',
            'Identifier': 42,
            'User-Name': 'Alice-Workstation',
            'NAS-IP-Address': '192.168.10.1'
          }
        },
        notes: 'RFC 2865 Remote Authentication Dial In User Service (RADIUS)'
      }
    }
  ]
};
