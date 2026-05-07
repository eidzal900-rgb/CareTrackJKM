import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import AppShell from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAuth } from "@/lib/auth";
import { Clock, Save, Sunrise, Sun, Moon } from "lucide-react";

interface ShiftSettings {
  morningStart: string;
  morningEnd: string;
  afternoonStart: string;
  afternoonEnd: string;
  nightStart: string;
  nightEnd: string;
}

export default function ShiftSettingsPage() {
  const { toast } = useToast();
  const auth = getAuth();
  const [settings, setSettings] = useState<ShiftSettings>({
    morningStart: "07:00",
    morningEnd: "16:00",
    afternoonStart: "13:00",
    afternoonEnd: "22:00",
    nightStart: "22:00",
    nightEnd: "07:00",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}api/shift-settings`)
      .then(r => r.json())
      .then(data => {
        setSettings({
          morningStart: data.morningStart,
          morningEnd: data.morningEnd,
          afternoonStart: data.afternoonStart,
          afternoonEnd: data.afternoonEnd,
          nightStart: data.nightStart,
          nightEnd: data.nightEnd,
        });
      })
      .catch(() => toast({ title: "Gagal muatkan tetapan syif", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (auth?.role === "admin") headers["x-admin-username"] = auth.username ?? "admin";
      if (auth?.workerId) headers["x-worker-id"] = String(auth.workerId);
      const res = await fetch(`${import.meta.env.BASE_URL}api/shift-settings`, {
        method: "PUT",
        headers,
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error("Gagal simpan");
      toast({ title: "Tetapan syif disimpan" });
    } catch {
      toast({ title: "Gagal simpan tetapan syif", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  function update(key: keyof ShiftSettings, value: string) {
    setSettings(prev => ({ ...prev, [key]: value }));
  }

  const shifts = [
    {
      key: "pagi",
      label: "Syif Pagi",
      icon: <Sunrise size={18} className="text-yellow-500" />,
      startKey: "morningStart" as keyof ShiftSettings,
      endKey: "morningEnd" as keyof ShiftSettings,
      color: "border-yellow-200 bg-yellow-50",
    },
    {
      key: "petang",
      label: "Syif Petang",
      icon: <Sun size={18} className="text-orange-500" />,
      startKey: "afternoonStart" as keyof ShiftSettings,
      endKey: "afternoonEnd" as keyof ShiftSettings,
      color: "border-orange-200 bg-orange-50",
    },
    {
      key: "malam",
      label: "Syif Malam",
      icon: <Moon size={18} className="text-indigo-500" />,
      startKey: "nightStart" as keyof ShiftSettings,
      endKey: "nightEnd" as keyof ShiftSettings,
      color: "border-indigo-200 bg-indigo-50",
    },
  ];

  return (
    <AppShell>
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Clock size={22} className="text-primary" />
          <div>
            <h1 className="text-xl font-bold">Pengurusan Masa Pekerja</h1>
            <p className="text-sm text-muted-foreground">Tetapkan masa mula dan tamat untuk setiap syif</p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Memuatkan...</div>
        ) : (
          <>
            <div className="space-y-4">
              {shifts.map(shift => (
                <Card key={shift.key} className={`border ${shift.color}`}>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      {shift.icon}
                      {shift.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">Masa Mula</Label>
                        <Input
                          type="time"
                          value={settings[shift.startKey]}
                          onChange={e => update(shift.startKey, e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">Masa Tamat</Label>
                        <Input
                          type="time"
                          value={settings[shift.endKey]}
                          onChange={e => update(shift.endKey, e.target.value)}
                        />
                      </div>
                    </div>
                    {shift.key === "malam" && (
                      <p className="text-xs text-muted-foreground mt-2">
                        Syif malam merentasi tengah malam (bermula petang hari ini hingga pagi esok)
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="bg-muted/40 border-dashed">
              <CardContent className="pt-4 pb-4">
                <p className="text-sm text-muted-foreground">
                  <strong>Cara pengesanan syif:</strong> Apabila pekerja menekan <em>Masuk Syif</em>, sistem akan
                  mengesan syif berdasarkan waktu semasa dan menunjukkan hanya tugasan dalam tempoh syif tersebut.
                  Nurse tidak terlibat dalam sistem syif ini.
                </p>
              </CardContent>
            </Card>

            <Button onClick={handleSave} disabled={saving} className="w-full">
              <Save size={16} className="mr-2" />
              {saving ? "Menyimpan..." : "Simpan Tetapan Syif"}
            </Button>
          </>
        )}
      </div>
    </AppShell>
  );
}
