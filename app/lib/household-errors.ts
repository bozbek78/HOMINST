const MESSAGES: Record<string, string> = {
  code_not_found: "Davet kodu bulunamadı.",
  household_full: "Bu ev dolu (en fazla 2 kişi).",
  already_in_household: "Zaten bir eve üyesin.",
  display_name_mismatch: "İsim, profildeki adınla aynı olmalı.",
  pending_exists: "Bekleyen bir talebin var.",
  invalid_code: "Geçersiz davet kodu.",
  invalid_name: "İsim gerekli.",
  not_authenticated: "Oturum gerekli.",
  request_not_found: "Talep bulunamadı.",
  not_authorized: "Bu işlem için yetkin yok.",
  join_failed: "İşlem başarısız.",
};

export function householdErrorMessage(code?: string | null): string {
  if (!code) return MESSAGES.join_failed;
  return MESSAGES[code] ?? code;
}
