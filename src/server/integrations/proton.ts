import "server-only";

/**
 * Proton Integration.
 *
 * As of the review recorded in docs/PROTON.md, no public Proton SoundSystem API, webhooks or
 * catalogue export were found in official sources. No endpoint is implemented or guessed here.
 * When the label obtains official access, implement `ProtonSource` and return the same
 * `ImportRow` shape the file importer uses; validation, dedupe and drafting are shared.
 */
export interface ProtonSource {
  fetchReleases(since?: Date): Promise<unknown[]>;
}

export type ProviderId = "official_api" | "official_export" | "file_import" | "manual";

export const PROVIDERS: { id: ProviderId; name: string; available: boolean; note: string }[] = [
  { id: "official_api", name: "Официальный API Proton", available: false, note: "Публичный API в официальных материалах не найден. Нужна письменная информация от Proton." },
  { id: "official_export", name: "Официальный экспорт Proton", available: false, note: "Экспорт каталога в справке Proton не описан. Если владелец увидит такую функцию в SoundSystem, пришлите образец файла." },
  { id: "file_import", name: "Импорт CSV / JSON", available: true, note: "Шаблон COOLT (это не формат Proton). Все записи создаются черновиками." },
  { id: "manual", name: "Ручное создание релиза", available: true, note: "Основной рабочий способ." },
];
