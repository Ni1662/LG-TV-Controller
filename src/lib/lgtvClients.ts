// src/lib/lgtvClients.ts
// Simple in-memory store for LGTV clients so different API routes share connections.

import LGTV from "lgtv2";

type LGClient = any;

const clients: Record<string, { client: LGClient; paired?: boolean }> = {};

export function getClient(ip: string) {
  return clients[ip]?.client ?? null;
}

export function hasClient(ip: string) {
  return !!clients[ip];
}

export function removeClient(ip: string) {
  try {
    clients[ip]?.client?.disconnect?.();
  } catch (e) {}
  delete clients[ip];
}

export function createClient(ip: string) {
  if (clients[ip]) return clients[ip].client;

  // reconnect: false works for you; keeping same
  const client = LGTV({
    url: `ws://${ip}:3000`,
    reconnect: 0,
  });

  clients[ip] = { client, paired: false };

  // When an app requests pairing, lgtv2 will trigger an error/prompt; we just expose events in server logs
  client.on("connect", () => {
    clients[ip].paired = true;
    console.log(`[LGTV] connected ${ip}`);
  });

  client.on("error", (err: any) => {
    console.log(`[LGTV] error ${ip}:`, err && err.message ? err.message : err);
  });

  client.on("close", () => {
    console.log(`[LGTV] closed ${ip}`);
  });

  return client;
}
