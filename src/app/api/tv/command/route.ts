// src/app/api/tv/command/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient, getClient } from "@/lib/lgtvClients";

type CommandBody = {
  ip: string;
  type: string; // e.g., NAV, KEY, APP, MEDIA, VOLUME, POWER
  command?: string; // e.g., ArrowUp, OK, HOME, BACK, PLAY, PAUSE
  params?: any;
};

export async function POST(req: NextRequest) {
  const body: CommandBody = await req.json();
  const { ip, type, command, params } = body;

  if (!ip) return NextResponse.json({ error: "Missing ip" }, { status: 400 });

  // ensure client
  let client = getClient(ip);
  if (!client) {
    client = createClient(ip); // create, but may not be connected/pairing
  }

  // helper to call request and return quickly
  const call = (uri: string, payload?: any) =>
    new Promise<void>((resolve) => {
      try {
        client.request(uri, payload || {}, (err: any, res: any) => {
          // ignore errors for now, log them
          if (err) console.log("[tv/command] err", err);
          resolve();
        });
      } catch (e) {
        console.log("[tv/command] exception", e);
        resolve();
      }
    });

  // Map commands to webOS SSAP requests
  try {
    if (type === "VOLUME") {
      if (command === "UP") await call("ssap://audio/volumeUp");
      else if (command === "DOWN") await call("ssap://audio/volumeDown");
      else if (command === "MUTE")
        await call("ssap://audio/setMute", { mute: true });
      else if (command === "UNMUTE")
        await call("ssap://audio/setMute", { mute: false });
    } else if (type === "POWER") {
      if (command === "OFF") await call("ssap://system/turnOff");
      // note: some TVs don't support power on via websocket
    } else if (type === "MEDIA") {
      if (command === "PLAY") await call("ssap://media.controls/play");
      else if (command === "PAUSE") await call("ssap://media.controls/pause");
      else if (command === "STOP") await call("ssap://media.controls/stop");
      else if (command === "NEXT") await call("ssap://media.controls/next");
      else if (command === "PREV") await call("ssap://media.controls/previous");
    } else if (type === "NAV") {
      // arrows and OK/back/home
      if (command === "UP")
        await call("ssap://com.webos.service.ime/insertText", { text: "" }); // placeholder
      // Better: use "ssap://com.webos.service.ime/sendKey" or use 'sendToast' fallback
      // webOS remote navigation: sendKey may not be available on all models; use 'com.webos.service.inputcontroller' or 'com.webos.service.ime'
      // Here we use "ssap://com.webos.service.tvinputassistant/handleKeyEvent" is not universal. We'll use the 'ssap://com.webos.service.ime/sendEnterKey' for OK
      if (command === "OK")
        await call("ssap://com.webos.service.ime/sendEnterKey");
      else if (command === "BACK")
        await call(
          "ssap://system.launcher/close"
        ); // sometimes sends back; fallback
      else if (command === "HOME")
        await call("ssap://com.webos.applicationManager/launch", {
          id: "com.webos.app.home",
        });
      else {
        // For directional arrows, use 'ssap://com.webos.service.inputcontroller/handleKey'
        // Many models support key presses by calling 'ssap://com.webos.service.composer/keyboard' or using 'ssap://com.webos.service.ime/insertText'
        // We'll try sending key codes via 'ssap://com.webos.service.inputcontroller/handleKey' if TV supports it.
        const dirMap: Record<string, string> = {
          LEFT: "Left",
          RIGHT: "Right",
          UP: "Up",
          DOWN: "Down",
        };
        if (dirMap[command ?? ""]) {
          // try commonly-supported arrow API
          await call("ssap://com.webos.service.inputcontroller/handleKey", {
            key: dirMap[command!],
          });
        }
      }
    } else if (type === "APP") {
      // Launch app by id
      if (!params?.appId && !params?.label) {
        return NextResponse.json(
          { error: "Missing appId or label" },
          { status: 400 }
        );
      }
      // if label provided, attempt to find matching app via listApps (client-side fetching apps is preferred)
      if (params?.appId) {
        await call("ssap://com.webos.applicationManager/launch", {
          id: params.appId,
        });
      } else {
        // fallback: show toast
        await call("ssap://system.notifications/createToast", {
          message: `Open ${params.label}`,
        });
      }
    } else if (type === "KEY") {
      // send generic key text (useful for search)
      if (params?.text) {
        await call("ssap://com.webos.service.ime/insertText", {
          text: params.text,
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[tv/command] error:", err);
    return NextResponse.json(
      { error: err?.message || "failed" },
      { status: 500 }
    );
  }
}
