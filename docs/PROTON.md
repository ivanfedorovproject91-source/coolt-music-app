# Интеграция с Proton SoundSystem

Дата проверки: 26–27 ноября 2026. Использованы только открытые страницы; в админку Proton доступа не было.

## Что проверено

- [Раздел SoundSystem в справке Proton](https://intercom.help/proton-radio/en/collections/1085603-soundsystem) — просмотрен список статей.
- [SoundSystem FAQ](https://intercom.help/proton-radio/en/articles/3078974-proton-soundsystem-faq)
- [Release Links by Proton](https://intercom.help/proton-radio/en/articles/8653325-release-links-by-proton)
- [Release Links: Where to find them](https://intercom.help/proton-radio/en/articles/8888289-release-links-where-to-find-them)
- [Creating your 1st release](https://intercom.help/proton-radio/en/articles/2637950-creating-your-1st-release-in-soundsystem)
- Веб-поиск по запросам об API, webhooks и экспорте.

Прочитаны перечисленные статьи, а не вся справка. Документ [soundsystem.protonradio.com/docs/soundsystem.html](http://soundsystem.protonradio.com/docs/soundsystem.html) инструмент не смог открыть из-за перенаправления.
[Страница COOLT на Proton](https://www.protonradio.com/labels/3004/coolt-records/releases) без JavaScript не отдаёт содержимое.
[Страница COOLT Records на Beatport](https://www.beatport.com/label/coolt-records/103109) запрещает автоматическое чтение (robots); запрет не обходился.

## Ответы

| Вопрос | Результат |
|---|---|
| Публичный API | Не найден. Это не доказывает, что партнёрского доступа не существует. |
| Webhooks | Не найдены. |
| Получение релизов, обложек, треклистов, дат программно | Официальный способ не найден. В SoundSystem эти данные вводит сам лейбл (название, каталожный номер, обложка 3000×3000, даты, треки, жанр). |
| Ссылки на площадки | Есть Release Links: одна публичная ссылка на релиз. В неё автоматически включаются Beatport, YouTube, Spotify, Apple Music, Amazon Music и Deezer; менеджер лейбла может добавлять свои. Программного доступа к списку ссылок не найдено. |
| Экспорт релизов или Release Links | В прочитанных статьях не описан. |
| Официальная автоматизация | Release Links создаются автоматически после назначения даты; Proton рассылает их менеджеру и артистам в дату предзаказа. Это уведомления людям, а не интеграция. Release Links есть не у всех типов релизов (нет у Streaming Singles). |

## Что уже сделано в приложении

- `src/server/integrations/proton.ts` — интерфейс `ProtonSource` и статусы способов подключения. Выдуманных эндпоинтов нет.
- Импорт CSV и JSON (шаблон COOLT, **не** формат Proton): проверка без записи, защита от дублей по каталожному номеру, только черновики. Пример: `docs/import-example.json`.
- Тип ссылки «Release Link»: ссылку из SoundSystem можно вставить в релиз вручную.
- Раздел «Proton и импорт» в админке для заметок. Пароли и ключи там не хранятся.
- Ручное создание релиза — основной рабочий способ.

## Что нужно от владельца Proton

1. Написать в support@protonradio.com и спросить:
   - есть ли API или webhooks для лейбла COOLT Records, на каких условиях;
   - можно ли выгрузить каталог (CSV, JSON, DDEX или другое);
   - разрешено ли показывать обложки, метаданные и аудиопревью в собственном приложении лейбла.
2. Проверить в SoundSystem, есть ли кнопки экспорта. Если есть, прислать образец файла без финансовых данных и личной информации.
3. Если Proton выдаст доступ, получить документацию и отдельный ключ с минимальными правами. Ключ передаётся только через переменные окружения сервера. Личный пароль не передавать.

После этого достаточно реализовать `ProtonSource` и привести ответ к тому же формату, что использует импорт.

## Шаблон письма

> Hello, we run COOLT Records, distributed through Proton. We are building an official app for our label. Do you offer an API, webhooks or a catalogue export (releases, artwork, tracklists, release dates, store links)? Are we allowed to display this data and our audio previews in our own app? Thank you.
