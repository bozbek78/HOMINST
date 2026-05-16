/** Yerel takvim gününün başlangıcı (00:00) */
export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return startOfLocalDay(a).getTime() === startOfLocalDay(b).getTime();
}

/** Bugün ile paylaşım günü arasındaki tam gün farkı (0 = bugün) */
export function calendarDaysAgo(iso: string, now = new Date()): number {
  const post = new Date(iso);
  const postDay = startOfLocalDay(post);
  const today = startOfLocalDay(now);
  return Math.round((today.getTime() - postDay.getTime()) / 86_400_000);
}

/** Bu haftanın Pazartesi 00:00 (yerel) */
export function startOfLocalWeekMonday(now = new Date()): Date {
  const d = startOfLocalDay(now);
  const day = d.getDay(); // 0 = Pazar
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export type FeedSectionKey =
  | { kind: "today" }
  | { kind: "yesterday" }
  | { kind: "this_week" }
  | { kind: "month"; year: number; month: number };

export function getFeedSectionKey(iso: string, now = new Date()): FeedSectionKey {
  const post = new Date(iso);
  const days = calendarDaysAgo(iso, now);
  if (days === 0) return { kind: "today" };
  if (days === 1) return { kind: "yesterday" };

  const weekStart = startOfLocalWeekMonday(now);
  const todayStart = startOfLocalDay(now);
  if (post >= weekStart && post < todayStart) {
    return { kind: "this_week" };
  }

  return { kind: "month", year: post.getFullYear(), month: post.getMonth() + 1 };
}

export function feedSectionLabel(key: FeedSectionKey): string {
  switch (key.kind) {
    case "today":
      return "BUGÜN";
    case "yesterday":
      return "DÜN";
    case "this_week":
      return "BU HAFTA";
    case "month": {
      const d = new Date(key.year, key.month - 1, 1);
      return d.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
    }
    default:
      return "";
  }
}

export function feedSectionKeyEquals(a: FeedSectionKey, b: FeedSectionKey): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "month" && b.kind === "month") {
    return a.year === b.year && a.month === b.month;
  }
  return true;
}

/** Kart üstü: kısa satır (saat / göreli) */
export function formatPostTimeShort(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = calendarDaysAgo(iso, now);
  const diffMs = now.getTime() - d.getTime();
  const minutes = Math.floor(diffMs / 60_000);

  if (minutes < 1) return "Az önce";
  if (minutes < 60) return `${minutes} dk önce`;
  if (days === 0) {
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }
  if (days === 1) return `Dün ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
  if (days < 7) return `${days} gün önce`;
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

/** Kart altı: tam tarih + gün önce (erişilebilirlik için title'da da kullanılabilir) */
export function formatPostTimeDetail(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const days = calendarDaysAgo(iso, now);
  const full = d.toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (days === 0) return full;
  if (days === 1) return `${full} · 1 gün önce`;
  if (days <= 30) return `${full} · ${days} gün önce`;
  return `${full} · ${days} gün önce`;
}
