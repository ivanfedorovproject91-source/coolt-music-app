# Развёртывание, Telegram и домен

## Что подключить

1. Сервер или платформа с Node.js 22 (рекомендуется постоянно работающий контейнер).
2. PostgreSQL 14+ (проверено на 16).
3. Хранилище файлов: диск сервера (`STORAGE_DRIVER=local`) или S3-совместимое (AWS S3, Cloudflare R2, MinIO и т. п.).
4. Домен с HTTPS (обязателен для Mini App).
5. Telegram-бот.

Docker-файлы и S3-драйвер в этой поставке **не проверялись на живой инфраструктуре**: прогоните первый запуск на тестовом сервере.

## Вариант A: свой сервер с Docker (рекомендуется)

```bash
git clone https://github.com/ivanfedorovproject91-source/coolt-music-app && cd coolt-music-app
cp .env.example .env     # заполнить, см. ниже
docker compose up -d --build
docker compose run --rm -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='длинный-пароль' web npm run admin:create
docker compose run --rm web npm run bot:setup
```

Compose поднимает базу, применяет миграции, запускает приложение и `worker`, который раз в минуту публикует релизы и отправляет уведомления. Приложение слушает `127.0.0.1:3000`. Пример Caddy (сертификат выпускается автоматически):

```
app.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Резервные копии: тома `pgdata` (или `pg_dump`) и `media`.

## Вариант B: платформа без Docker Compose (Railway, Render, Fly и т. п.)

- Build: `npm ci && npm run build`. Перед стартом: `npm run db:migrate`. Start: `npm start`.
- Второй процесс: `npm run worker` (`APP_URL` или `WORKER_TARGET_URL`, `CRON_SECRET`).
- Диск таких платформ часто временный: используйте S3 или постоянный том.

## Вариант C: Vercel

Работает с внешней PostgreSQL и `STORAGE_DRIVER=s3`, но учтите ограничения:

- Тело запроса к serverless-функции ограничено (около 4,5 МБ), поэтому **крупные обложки и превью через эту админку не загрузятся**. Нужна доработка прямой загрузки в S3 по подписанным ссылкам. Из-за этого Vercel не рекомендуется.
- Частота встроенного cron зависит от тарифа. Используйте внешний планировщик, вызывающий раз в минуту:
  `curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://app.example.com/api/cron/tick`

Проверьте актуальные лимиты в документации Vercel.

## ENV-переменные

| Переменная | Обязательна | Назначение |
|---|---|---|
| `DATABASE_URL` | да | PostgreSQL (в Compose формируется сама) |
| `POSTGRES_PASSWORD` | Compose | пароль базы, только буквы и цифры |
| `APP_URL` | да | `https://app.example.com`, без `/` в конце. Должен совпадать с адресом в браузере, иначе админка отклонит запросы |
| `CRON_SECRET` | да | `openssl rand -hex 32` |
| `TELEGRAM_BOT_TOKEN` | для Telegram | токен от BotFather |
| `TELEGRAM_BOT_USERNAME` | желательно | без `@`, для ссылки «Open in Telegram» |
| `TELEGRAM_WEBHOOK_SECRET` | для Telegram | `openssl rand -hex 32` |
| `STORAGE_DRIVER` | да | `local` или `s3` |
| `LOCAL_STORAGE_DIR` | local | папка файлов |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` | s3 | `S3_PUBLIC_URL` — публичный адрес объектов (CDN) |
| `S3_ENDPOINT`, `S3_REGION`, `S3_FORCE_PATH_STYLE` | по провайдеру | |
| `TRUSTED_PROXY_HOPS` | да | число прокси перед приложением (обычно 1); влияет на ограничение попыток входа |
| `DEMO_MODE` | нет | только для разработки; в production игнорируется |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | разово | только для `admin:create`, пароль от 12 символов |

Секреты хранятся только в `.env` на сервере или в настройках платформы. Репозиторий публичный.

## Telegram-бот и Mini App

1. Откройте [@BotFather](https://t.me/BotFather), отправьте `/newbot`, задайте имя COOLT и username.
2. Токен впишите в `TELEGRAM_BOT_TOKEN`, username — в `TELEGRAM_BOT_USERNAME`.
3. `/setuserpic` — загрузите `public/brand/bot-avatar.png`.
4. После деплоя на HTTPS выполните `npm run bot:setup`: он настроит webhook, команды и кнопку меню.
5. Чтобы работали ссылки `https://t.me/<bot>?startapp=<slug-релиза>`, в BotFather включите Main Mini App (настройки бота → Mini App) и укажите ваш `APP_URL`. Названия пунктов в BotFather могут меняться.
6. Проверьте: `/start` присылает кнопку **OPEN COOLT**; «Get release alerts» и `/unsubscribe` работают; приложение открывается на iOS и Android.

Уведомления получают только те, кто сам подписался (в приложении или в боте) и разрешил боту писать. Блокировка бота отключает подписку.

## Домен

1. Купите домен, создайте поддомен, например `app.example.com`.
2. DNS: запись `A` на IP сервера (или `CNAME` на адрес платформы).
3. Включите HTTPS (Caddy делает это сам).
4. Укажите `APP_URL`, перезапустите приложение, снова выполните `npm run bot:setup`.

## После запуска

- `GET /api/health` → `{"ok":true}`.
- Админка: `/admin`. Заполните «О лейбле» (по умолчанию уже стоят ссылки на Beatport и Proton).
- Если планировщик не работает, на странице релизов появится предупреждение.
- Тестовый релиз со статусом Scheduled на 5 минут вперёд проверит всю цепочку.
- DEMO-данные на production не загружаются.
