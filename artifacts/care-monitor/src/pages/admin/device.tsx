import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { getAuth } from "@/lib/auth";
import AppShell from "@/components/layout/AppShell";
import { useToast } from "@/hooks/use-toast";
import { Cpu, Save, Wifi, WifiOff, Power, Volume2, Clock, Pin, RefreshCw, Bell, BellOff, RotateCcw } from "lucide-react";

// Device control & sync goes to the DEPLOYED server because that is where
// the physical ESP8266 polls. Other pages can keep talking to the local dev
// API; only this screen needs to be in sync with the live device.
const BASE_URL = "https://client-monitor-system-rsk--eidzal900.replit.app/";

type DeviceSettings = {
  id: number;
  deviceName: string;
  enabled: boolean;
  buzzerPin: number;
  buttonPin: number;
  buzzerFrequencyHz: number;
  beepOnMs: number;
  beepOffMs: number;
  pollIntervalMs: number;
  alertPattern: string;
  lastSeenAt: string | null;
  updatedAt: string;
};

const PIN_LABELS: Record<number, string> = {
  16: "D0 / GPIO16",
  5: "D1 / GPIO5",
  4: "D2 / GPIO4",
  0: "D3 / GPIO0",
  2: "D4 / GPIO2",
  14: "D5 / GPIO14",
  12: "D6 / GPIO12",
  13: "D7 / GPIO13",
  15: "D8 / GPIO15",
};
const PIN_OPTIONS = Object.entries(PIN_LABELS).map(([v, l]) => ({ value: Number(v), label: l }));

export default function AdminDevicePage() {
  const auth = getAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [settings, setSettings] = useState<DeviceSettings | null>(null);
  const [control, setControl] = useState<{ buzzer: boolean; ack: boolean; updatedAt: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ctrlBusy, setCtrlBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) navigate("/login");
    else if (auth.role !== "admin") navigate("/worker");
  }, [auth]);

  async function load() {
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        fetch(`${BASE_URL}api/device/settings`, { cache: "no-store" }),
        fetch(`${BASE_URL}api/device/control`, { cache: "no-store" }),
      ]);
      if (sRes.ok) setSettings(await sRes.json());
      if (cRes.ok) setControl(await cRes.json());
    } finally {
      setLoading(false);
    }
  }

  async function refreshControl() {
    try {
      const r = await fetch(`${BASE_URL}api/device/control`, { cache: "no-store" });
      if (r.ok) setControl(await r.json());
      const s = await fetch(`${BASE_URL}api/device/settings`, { cache: "no-store" });
      if (s.ok) setSettings(await s.json());
    } catch {}
  }

  useEffect(() => {
    load();
    const t = setInterval(refreshControl, 3000);
    return () => clearInterval(t);
  }, []);

  function update<K extends keyof DeviceSettings>(key: K, value: DeviceSettings[K]) {
    if (!settings) return;
    setSettings({ ...settings, [key]: value });
  }

  async function handleSave() {
    if (!settings || !auth) return;
    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}api/device/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-username": auth.username ?? "admin",
        },
        body: JSON.stringify({
          deviceName: settings.deviceName,
          enabled: settings.enabled,
          buzzerPin: settings.buzzerPin,
          buttonPin: settings.buttonPin,
          buzzerFrequencyHz: settings.buzzerFrequencyHz,
          beepOnMs: settings.beepOnMs,
          beepOffMs: settings.beepOffMs,
          pollIntervalMs: settings.pollIntervalMs,
          alertPattern: settings.alertPattern,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal simpan", description: data?.error ?? "Sila semak nilai dan cuba lagi", variant: "destructive" });
        return;
      }
      setSettings(data);
      toast({ title: "Tetapan disimpan", description: "Peranti akan menarik perubahan pada polling seterusnya." });
    } catch {
      toast({ title: "Gagal simpan", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function callControl(action: "ring" | "ack" | "reset", title: string) {
    setCtrlBusy(action);
    try {
      const res = await fetch(`${BASE_URL}api/device/control/${action}`, {
        method: "POST",
        headers: { "x-admin-username": auth?.username ?? "admin" },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal");
      setControl(data);
      toast({ title });
    } catch (e: any) {
      toast({ title: "Gagal hantar isyarat", description: e?.message, variant: "destructive" });
    } finally { setCtrlBusy(null); }
  }

  if (loading || !settings) {
    return (
      <AppShell>
        <div className="p-6 text-sm text-muted-foreground">Memuatkan tetapan peranti...</div>
      </AppShell>
    );
  }

  const lastSeenMs = settings.lastSeenAt ? Date.now() - new Date(settings.lastSeenAt).getTime() : null;
  const online = lastSeenMs !== null && lastSeenMs < 30_000;
  const lastSeenText = settings.lastSeenAt
    ? new Date(settings.lastSeenAt).toLocaleString("ms-MY")
    : "Belum pernah berhubung";

  return (
    <AppShell>
      <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#54b620]/10 text-[#54b620] flex items-center justify-center">
            <Cpu size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold">Peranti Penggera</h1>
            <p className="text-xs text-muted-foreground">Kawalan dan tetapan ESP8266</p>
          </div>
          <button
            onClick={load}
            className="ml-auto p-2 rounded-lg border hover:bg-muted/40"
            title="Muat semula"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        {/* Status card */}
        <div className="rounded-2xl border bg-card p-4 flex items-center gap-3">
          {online ? <Wifi size={20} className="text-green-600" /> : <WifiOff size={20} className="text-muted-foreground" />}
          <div className="flex-1">
            <p className="text-sm font-semibold">{online ? "Peranti dalam talian" : "Peranti tidak aktif"}</p>
            <p className="text-xs text-muted-foreground">Komunikasi terakhir: {lastSeenText}</p>
          </div>
        </div>

        {/* Buzzer control card */}
        <div className={`rounded-2xl border p-4 ${control?.buzzer ? "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900" : "bg-card"}`}>
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${control?.buzzer ? "bg-red-500/15 text-red-600" : "bg-muted text-muted-foreground"}`}>
              {control?.buzzer ? <Bell size={20} className="animate-pulse" /> : <BellOff size={20} />}
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold">Kawalan Loceng</p>
              <p className={`text-xs ${control?.buzzer ? "text-red-600 font-semibold" : "text-muted-foreground"}`}>
                {control?.buzzer ? "🔔 Loceng sedang berbunyi" : control?.ack ? "✓ Loceng disenyapkan" : "Loceng senyap"}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => callControl("ring", "Loceng dibunyikan")}
              disabled={ctrlBusy !== null}
              className="px-3 py-2 rounded-lg bg-[#54b620] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
            >
              <Bell size={14} /> Bunyi
            </button>
            <button
              onClick={() => callControl("ack", "Loceng disenyapkan")}
              disabled={ctrlBusy !== null}
              className="px-3 py-2 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
            >
              <BellOff size={14} /> Senyapkan
            </button>
            <button
              onClick={() => callControl("reset", "Reset")}
              disabled={ctrlBusy !== null}
              className="px-3 py-2 rounded-lg border text-xs font-semibold hover:bg-muted/40 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>

        {/* General */}
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 className="font-semibold text-sm">Maklumat Am</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Nama peranti</label>
            <input
              type="text"
              value={settings.deviceName}
              onChange={(e) => update("deviceName", e.target.value)}
              maxLength={60}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
            />
          </div>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2">
              <Power size={16} className="text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Aktifkan penggera</p>
                <p className="text-xs text-muted-foreground">Jika dimatikan, peranti tidak akan berbunyi walaupun ada amaran.</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => update("enabled", e.target.checked)}
              className="w-5 h-5 accent-[#54b620]"
            />
          </label>
        </div>

        {/* Pin config */}
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 className="font-semibold text-sm flex items-center gap-2"><Pin size={14} /> Konfigurasi Pin (NodeMCU/ESP8266)</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Pin Buzzer</label>
              <select
                value={settings.buzzerPin}
                onChange={(e) => update("buzzerPin", Number(e.target.value))}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
              >
                {PIN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pin Butang</label>
              <select
                value={settings.buttonPin}
                onChange={(e) => update("buttonPin", Number(e.target.value))}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
              >
                {PIN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Nombor di atas adalah GPIO. Lalai: Buzzer pada D5/GPIO14, Butang pada D3/GPIO0.</p>
        </div>

        {/* Sound */}
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 className="font-semibold text-sm flex items-center gap-2"><Volume2 size={14} /> Bunyi Penggera</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Frekuensi (Hz) — {settings.buzzerFrequencyHz} Hz</label>
            <input
              type="range"
              min={200} max={5000} step={50}
              value={settings.buzzerFrequencyHz}
              onChange={(e) => update("buzzerFrequencyHz", Number(e.target.value))}
              className="w-full accent-[#54b620]"
            />
            <p className="text-xs text-muted-foreground">Lebih tinggi = lebih nyaring. Cuba 800–2500 Hz untuk buzzer biasa.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Tempoh berbunyi (ms)</label>
              <input
                type="number" min={30} max={5000}
                value={settings.beepOnMs}
                onChange={(e) => update("beepOnMs", Number(e.target.value))}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tempoh senyap (ms)</label>
              <input
                type="number" min={30} max={5000}
                value={settings.beepOffMs}
                onChange={(e) => update("beepOffMs", Number(e.target.value))}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Corak penggera</label>
            <select
              value={settings.alertPattern}
              onChange={(e) => update("alertPattern", e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
            >
              <option value="continuous">Berterusan (bip seragam)</option>
              <option value="double">Bip-bunyi-bip (dua bip)</option>
              <option value="sos">SOS (... --- ...)</option>
            </select>
          </div>
        </div>

        {/* Polling */}
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 className="font-semibold text-sm flex items-center gap-2"><Clock size={14} /> Selang Polling</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Selang (ms) — {settings.pollIntervalMs} ms</label>
            <input
              type="range"
              min={500} max={10000} step={100}
              value={settings.pollIntervalMs}
              onChange={(e) => update("pollIntervalMs", Number(e.target.value))}
              className="w-full accent-[#54b620]"
            />
            <p className="text-xs text-muted-foreground">Lebih kecil = respons cepat tetapi lebih banyak trafik. Lalai: 1500 ms.</p>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full bg-[#54b620] text-white rounded-xl py-3 font-semibold text-sm hover:opacity-90 disabled:opacity-40 inline-flex items-center justify-center gap-2"
        >
          <Save size={16} /> {saving ? "Menyimpan..." : "Simpan tetapan"}
        </button>

        <p className="text-xs text-muted-foreground text-center pt-2">
          Tetapan baharu akan diambil oleh peranti pada polling berikutnya (dalam {Math.round(settings.pollIntervalMs / 1000)} saat).
        </p>
      </div>
    </AppShell>
  );
}
