export const ADL_SCHEDULE = [
  { time: "06:30", label: "Mandi + Solat Subuh", type: "adl" },
  { time: "07:30", label: "Sarapan", type: "adl" },
  { time: "08:00", label: "Senaman", type: "adl" },
  { time: "09:00", label: "Aktiviti", type: "adl" },
  { time: "12:00", label: "Makan Tengah Hari", type: "adl" },
  { time: "14:00", label: "Solat Zohor", type: "adl" },
  { time: "14:30", label: "Rehat", type: "adl" },
  { time: "17:00", label: "Solat Asar", type: "adl" },
  { time: "18:00", label: "Riadah", type: "adl" },
  { time: "19:00", label: "Makan Malam + Ibadah", type: "adl" },
  { time: "21:00", label: "Tidur", type: "adl" },
];

export const MEDICATION_SCHEDULES: Record<string, { time: string; label: string }[]> = {
  option1: [{ time: "08:00", label: "Ubat Pagi" }],
  option2: [{ time: "08:00", label: "Ubat Pagi" }, { time: "20:00", label: "Ubat Malam" }],
  option3: [{ time: "07:00", label: "Ubat Pagi" }, { time: "15:00", label: "Ubat Petang" }, { time: "23:00", label: "Ubat Malam" }],
};

export const A2PI_HOURS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
