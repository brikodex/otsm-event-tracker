import net from "node:net";
import os from "node:os";

export interface NetworkInterfaceInfo {
  name: string;
  address: string;
  netmask: string;
  cidr: string | null;
  isHotspotLikely: boolean;
}

export interface NetworkDiagnostic {
  hostname: string;
  platform: string;
  port: number;
  listeningOnPort: boolean;
  recommendedIp: string | null;
  configuredIp: string;
  activeUrl: string | null;
  hotspotDetected: boolean;
  interfaces: NetworkInterfaceInfo[];
  checkedAt: string;
}

function isHotspotCandidate(name: string, address: string): boolean {
  const lower = name.toLowerCase();
  if (address === "192.168.137.1") return true;
  if (
    lower.includes("local area connection*") ||
    lower.includes("connexion au réseau local*") ||
    lower.includes("wi-fi direct") ||
    lower.includes("hotspot")
  ) {
    return true;
  }
  return false;
}

export function listLocalIPv4Interfaces(): NetworkInterfaceInfo[] {
  const ifaces = os.networkInterfaces();
  const list: NetworkInterfaceInfo[] = [];

  for (const [name, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal) {
        list.push({
          name,
          address: entry.address,
          netmask: entry.netmask,
          cidr: entry.cidr ?? null,
          isHotspotLikely: isHotspotCandidate(name, entry.address),
        });
      }
    }
  }

  return list.sort((a, b) => {
    if (a.isHotspotLikely !== b.isHotspotLikely) {
      return a.isHotspotLikely ? -1 : 1;
    }
    if (a.address === "192.168.137.1") return -1;
    if (b.address === "192.168.137.1") return 1;
    return a.name.localeCompare(b.name);
  });
}

export async function checkPortReachable(
  host: string,
  port: number,
): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (result: boolean) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };
    socket.setTimeout(600);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

export async function runNetworkDiagnostic(params: {
  port: number;
  configuredIp?: string;
}): Promise<NetworkDiagnostic> {
  const interfaces = listLocalIPv4Interfaces();
  const hotspotIface = interfaces.find((i) => i.isHotspotLikely);
  const fallbackIface = interfaces[0];
  const recommendedIp = hotspotIface?.address ?? fallbackIface?.address ?? null;
  const configuredIp = (params.configuredIp ?? "").trim();

  const chosenIp = configuredIp || recommendedIp;
  const listeningOnPort = await checkPortReachable("127.0.0.1", params.port);

  return {
    hostname: os.hostname(),
    platform: os.platform(),
    port: params.port,
    listeningOnPort,
    recommendedIp,
    configuredIp,
    activeUrl: chosenIp ? `http://${chosenIp}:${params.port}` : null,
    hotspotDetected: Boolean(hotspotIface),
    interfaces,
    checkedAt: new Date().toISOString(),
  };
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function buildWifiQrPayload(params: {
  ssid: string;
  security: "WPA" | "nopass";
  password?: string;
}): string {
  const s = escapeWifiField(params.ssid);
  if (params.security === "nopass" || !params.password) {
    return `WIFI:T:nopass;S:${s};;`;
  }
  const p = escapeWifiField(params.password);
  return `WIFI:T:WPA;S:${s};P:${p};;`;
}
