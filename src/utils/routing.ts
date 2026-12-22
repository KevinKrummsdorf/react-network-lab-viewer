import { RoutingTableEntry } from '../types';

const IPV4_PATTERN =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

const PREFIX_LEN_PATTERN = /^(3[0-2]|[12]?\d)$/;

function parseIpv4ToUint32(ip: string): number | null {
  if (typeof ip !== 'string' || !IPV4_PATTERN.test(ip)) {
    return null;
  }

  const parts = ip.split('.').map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function parseIpv4Cidr(cidr: string): { network: number; maskLen: number } | null {
  if (typeof cidr !== 'string') {
    return null;
  }

  const segments = cidr.split('/');
  if (segments.length !== 2) {
    return null;
  }

  const [networkStr, maskStr] = segments;
  if (!PREFIX_LEN_PATTERN.test(maskStr)) {
    return null;
  }

  const network = parseIpv4ToUint32(networkStr);
  if (network === null) {
    return null;
  }

  return { network, maskLen: Number(maskStr) };
}

/**
 * Checks whether an IPv4 address matches a strict IPv4 CIDR prefix (e.g. 192.168.10.15 vs 192.168.10.0/24).
 */
export function ipMatchesPrefix(ip: string, cidr: string): boolean {
  const ipNum = parseIpv4ToUint32(ip);
  const parsedCidr = parseIpv4Cidr(cidr);
  if (ipNum === null || parsedCidr === null) {
    return false;
  }

  if (parsedCidr.maskLen === 0) {
    return true;
  }

  const mask = (~0 << (32 - parsedCidr.maskLen)) >>> 0;
  return ((ipNum & mask) >>> 0) === ((parsedCidr.network & mask) >>> 0);
}

/**
 * Evaluates the Longest Prefix Match (LPM) among a set of routing entries for a destination IP.
 * When multiple matching routes share the same prefix length, the first entry wins deterministically.
 */
export function evaluateLpmRoute(
  dstIp: string,
  routes: RoutingTableEntry[]
): RoutingTableEntry | null {
  if (parseIpv4ToUint32(dstIp) === null || !Array.isArray(routes)) {
    return null;
  }

  let bestMatch: RoutingTableEntry | null = null;
  let maxMaskLen = -1;

  for (const route of routes) {
    if (!route || typeof route.prefix !== 'string') {
      continue;
    }

    const parsedCidr = parseIpv4Cidr(route.prefix);
    if (parsedCidr === null) {
      continue;
    }

    if (ipMatchesPrefix(dstIp, route.prefix) && parsedCidr.maskLen > maxMaskLen) {
      maxMaskLen = parsedCidr.maskLen;
      bestMatch = route;
    }
  }

  return bestMatch;
}
