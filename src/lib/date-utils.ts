/**
 * Date utility functions for dashboard greetings and date range stats
 */
export function getGreeting(t?: (key: string) => string): string {
  const hour = new Date().getHours();
  if (hour < 12) return t ? t("dates.goodMorning") : "Good morning";
  if (hour < 17) return t ? t("dates.goodAfternoon") : "Good afternoon";
  return t ? t("dates.goodEvening") : "Good evening";
}

export interface DayStat {
  date: string;
  cardsStudied: number;
}

export interface ChartDay {
  date: string;
  label: string;
  cardsStudied: number;
}

export function getLast7Days(stats: DayStat[], t?: (key: string) => string): ChartDay[] {
  const statsMap = new Map(stats.map((s) => [s.date, s.cardsStudied]));
  const days: ChartDay[] = [];
  const dayNames = t
    ? [
        t("dates.sun"),
        t("dates.mon"),
        t("dates.tue"),
        t("dates.wed"),
        t("dates.thu"),
        t("dates.fri"),
        t("dates.sat"),
      ]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    days.push({
      date: dateStr,
      label: i === 0 ? (t ? t("dates.today") : "Today") : dayNames[d.getDay()],
      cardsStudied: statsMap.get(dateStr) ?? 0,
    });
  }

  return days;
}
