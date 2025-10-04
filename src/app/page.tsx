"use client";
import { useEffect, useState } from "react";

type TV = { name: string; address: string; headers?: any };
type AppItem = { id?: string; title?: string; icon?: string; [k: string]: any };

export default function HomePage() {
  const [tvs, setTvs] = useState<TV[]>([]);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [selected, setSelected] = useState<TV | null>(null);
  const [message, setMessage] = useState("");
  const [apps, setApps] = useState<AppItem[]>([]);
  const [search, setSearch] = useState("");
  const [filteredApps, setFilteredApps] = useState<AppItem[]>([]);
  const [fetchingApps, setFetchingApps] = useState(false);

  useEffect(() => {
    if (search.trim() === "") setFilteredApps(apps);
    else {
      setFilteredApps(
        apps.filter((a) =>
          (a.title || a.label || a.name || "").toLowerCase().includes(search.toLowerCase())
        )
      );
    }
  }, [search, apps]);

  async function discover() {
    setLoadingDiscover(true);
    setMessage("Searching for TVs...");
    try {
      const res = await fetch("/api/tv/discover");
      const json = await res.json();
      setTvs(json || []);
      setMessage(`Found ${json?.length || 0} device(s).`);
    } catch (e) {
      setMessage("Discovery failed.");
    } finally {
      setLoadingDiscover(false);
    }
  }

  async function connectTo(tv: TV) {
    setSelected(tv);
    setMessage(`Connecting to ${tv.address}...`);
    try {
      const res = await fetch("/api/tv/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: tv.address }),
      });
      const j = await res.json();
      if (j.ok || j.paired) {
        setMessage("Connected. Ready.");
        fetchApps(tv.address);
      } else if (j.pairingRequired) {
        setMessage("Pairing required — accept on TV then press Connect again.");
      } else {
        setMessage(j.error || "Connect returned unknown status");
      }
    } catch (e) {
      setMessage("Connect failed.");
    }
  }

  async function fetchApps(ip?: string) {
    if (!ip && !selected) return;
    const target = ip || selected!.address;
    setFetchingApps(true);
    try {
      const res = await fetch("/api/tv/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: target }),
      });
      const j = await res.json();
      const list = j.apps || [];
      // standardize fields to title/id
      const cleaned: AppItem[] = list.map((a: any) => ({
        id: a.id || a.appId || a.bundleId,
        title: a.title || a.label || a.name || a.id,
        icon: a.icon,
        raw: a,
      }));
      setApps(cleaned);
      setFilteredApps(cleaned);
      setMessage((prev) => prev + " Apps loaded.");
    } catch (e) {
      setMessage("Failed to load apps.");
    } finally {
      setFetchingApps(false);
    }
  }

  async function sendCommand(type: string, command?: string, params?: any) {
    if (!selected) return setMessage("Select a TV first.");
    try {
      await fetch("/api/tv/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: selected.address, type, command, params }),
      });
      setMessage(`Sent ${type}:${command || ""}`);
    } catch (e) {
      setMessage("Command failed.");
    }
  }

  function quickAppLaunch(appId?: string, label?: string) {
    if (!selected) return setMessage("Select TV first");
    if (!appId) return setMessage("No appId for this button");
    sendCommand("APP", undefined, { appId, label });
  }

  useEffect(() => {
    // auto-discover once on load
    discover();
  }, []);

  return (
    <div className="min-h-screen bg-black text-white p-4 flex flex-col items-center">
      <h1 className="text-2xl font-semibold mb-3">LG TV Remote</h1>

      {!selected ? (
        <div className="w-full max-w-lg">
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={discover}
              className="px-4 py-2 bg-red-600 rounded-md font-medium"
              disabled={loadingDiscover}
            >
              {loadingDiscover ? "Searching..." : "Discover TVs"}
            </button>
            <div className="text-sm text-gray-300">{message}</div>
          </div>

          <div className="space-y-2">
            {tvs.length === 0 && !loadingDiscover && <div className="text-gray-400">No TVs found yet.</div>}
            {tvs.map((tv, i) => (
              <div
                key={i}
                className="p-3 rounded-md bg-gray-900 flex justify-between items-center hover:bg-gray-800 cursor-pointer"
              >
                <div>
                  <div className="font-medium">{tv.name.split('/')[0]}</div>
                  <div className="text-xs text-gray-400">{tv.address}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => connectTo(tv)}
                    className="px-3 py-1 bg-red-700 rounded text-sm font-semibold"
                  >
                    Connect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-[420px]">
          <div className="flex justify-between items-center mb-3">
            <div>
              <div className="font-semibold">{selected.name.split('/')[0]}</div>
              <div className="text-xs text-gray-400">{selected.address}</div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => { setSelected(null); setApps([]); setSearch(""); setMessage(""); }}
                className="px-3 py-1 bg-red-600 rounded"
              >
                Disconnect
              </button>
              <button onClick={() => fetchApps(selected.address)} className="px-3 py-1 bg-gray-700 rounded">
                Refresh Apps
              </button>
            </div>
          </div>

          {/* Top row: power, back, home, menu, record */}
          <div className="grid grid-cols-3 gap-3 mb-3">
            <button onClick={() => sendCommand("POWER", "OFF")} className="bg-[#1f1f1f] py-3 rounded">
              <div className="text-red-500 text-xl">⏻</div>
            </button>
            <button onClick={() => sendCommand("NAV", "BACK")} className="bg-[#1f1f1f] py-3 rounded">
              ↩
            </button>
            <button onClick={() => sendCommand("NAV", "HOME")} className="bg-[#1f1f1f] py-3 rounded">
              🏠
            </button>
          </div>

          {/* Media controls */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            <button onClick={() => sendCommand("MEDIA", "PREV")} className="py-3 bg-gray-900 rounded">⏮</button>
            <button onClick={() => sendCommand("MEDIA", "PLAY")} className="py-3 bg-gray-900 rounded">⏯</button>
            <button onClick={() => sendCommand("MEDIA", "NEXT")} className="py-3 bg-gray-900 rounded">⏭</button>
          </div>

          {/* App quick buttons */}
          <div className="flex gap-3 mb-4">
            <button onClick={() => quickAppLaunch("com.webos.app.livetv", "APPS")} className="flex-1 py-2 rounded bg-gray-800">APPS</button>
            <button onClick={() => quickAppLaunch("youtube.leanback.v4", "YouTube")} className="flex-1 py-2 rounded bg-black/70 border border-white/10">YouTube</button>
            <button onClick={() => quickAppLaunch("netflix", "Netflix")} className="flex-1 py-2 rounded bg-red-700">NETFLIX</button>
          </div>

          {/* Wheel / navigation block */}
          <div className="flex gap-3 items-center mb-4">
            {/* Left vol */}
            <div className="flex flex-col items-center gap-2">
              <button onClick={() => sendCommand("VOLUME", "UP")} className="py-2 px-3 bg-gray-900 rounded">▲</button>
              <div className="text-xs text-gray-400">VOL</div>
              <button onClick={() => sendCommand("VOLUME", "DOWN")} className="py-2 px-3 bg-gray-900 rounded">▼</button>
            </div>

            {/* circle nav */}
            <div className="bg-[#111] rounded-full w-56 h-56 flex items-center justify-center relative">
              <div className="absolute top-6 left-0 right-0 flex justify-center">
                <button onClick={() => sendCommand("NAV", "UP")} className="bg-gray-800 px-4 py-2 rounded">▲</button>
              </div>

              <div className="absolute left-6 top-0 bottom-0 flex items-center">
                <button onClick={() => sendCommand("NAV", "LEFT")} className="bg-gray-800 px-4 py-2 rounded">◀</button>
              </div>

              <div className="absolute right-6 top-0 bottom-0 flex items-center">
                <button onClick={() => sendCommand("NAV", "RIGHT")} className="bg-gray-800 px-4 py-2 rounded">▶</button>
              </div>

              <div className="absolute bottom-6 left-0 right-0 flex justify-center">
                <button onClick={() => sendCommand("NAV", "DOWN")} className="bg-gray-800 px-4 py-2 rounded">▼</button>
              </div>

              <div className="w-20 h-20 rounded-full bg-gray-700 flex items-center justify-center">
                <button onClick={() => sendCommand("NAV", "OK")} className="py-2 px-3">OK</button>
              </div>
            </div>

            {/* Right ch */}
            <div className="flex flex-col items-center gap-2">
              <button onClick={() => sendCommand("KEY", "CH_UP")} className="py-2 px-3 bg-gray-900 rounded">▲</button>
              <div className="text-xs text-gray-400">CH</div>
              <button onClick={() => sendCommand("KEY", "CH_DOWN")} className="py-2 px-3 bg-gray-900 rounded">▼</button>
            </div>
          </div>

          {/* Search / Apps list */}
          <div className="mb-4">
            <input
              placeholder="Search apps or type to search..."
              className="w-full p-2 rounded bg-gray-900 border border-gray-800"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="mt-2 max-h-40 overflow-auto bg-gray-900 p-2 rounded">
              {fetchingApps && <div className="text-sm text-gray-400">Loading apps...</div>}
              {filteredApps.length === 0 && !fetchingApps && <div className="text-sm text-gray-400">No apps found.</div>}
              {filteredApps.slice(0, 30).map((a, i) => (
                <div key={i} className="flex items-center justify-between p-2 hover:bg-gray-800 rounded">
                  <div>
                    <div className="text-sm">{a.title}</div>
                    <div className="text-xs text-gray-500">{a.id}</div>
                  </div>
                  <div>
                    <button onClick={() => quickAppLaunch(a.id, a.title)} className="px-3 py-1 bg-blue-600 rounded text-sm">
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm text-gray-400">{message}</div>
        </div>
      )}
    </div>
  );
}
