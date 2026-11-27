import { ActionButton } from "@/components/admin/ActionButton";
import { PageTitle } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db";
import { env } from "@/server/env";

const STATE: Record<string, string> = { PENDING: "в очереди", SENDING: "отправляется", SENT: "отправлено", FAILED: "ошибки", SKIPPED: "пропущено", UNKNOWN: "статус неизвестен" };
const JOB: Record<string, string> = { PENDING: "в очереди", PROCESSING: "идёт отправка", COMPLETED: "завершена", CANCELLED: "отменена" };

export default async function Notifications() {
  await requireAdminPage();
  const [subscribers, jobs, lastTick] = await Promise.all([
    db.user.count({ where: { notificationsEnabled: true, canMessage: true, isDemo: false } }),
    db.notificationJob.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { release: { select: { title: true } } } }),
    db.setting.findUnique({ where: { key: "lastTick" } }),
  ]);
  const counts = await db.notificationDelivery.groupBy({ by: ["jobId", "status"], where: { jobId: { in: jobs.map((j) => j.id) } }, _count: true });
  return (
    <>
      <PageTitle title="Уведомления"><ActionButton primary body={{ action: "run" }}>Запустить планировщик сейчас</ActionButton></PageTitle>
      <p>Подписчиков: <strong>{subscribers}</strong></p>
      <p className="text-sm text-mute">Последний запуск: {lastTick ? new Date(lastTick.value as string).toLocaleString("ru-RU", { timeZone: "Europe/Warsaw" }) + " (Warsaw)" : "ещё не было"}</p>
      {!env.botToken && <p role="alert" className="mt-3 border-l-2 border-danger pl-3 text-sm">TELEGRAM_BOT_TOKEN не задан: сообщения не отправляются.</p>}
      <p className="mt-3 max-w-2xl text-sm text-mute">На каждый релиз создаётся одна рассылка. Сообщения со статусом «неизвестен» (обрыв связи во время отправки) повторно не отправляются, чтобы не прислать дубль.</p>
      <ul className="mt-6">
        {jobs.map((j) => {
          const mine = counts.filter((c) => c.jobId === j.id);
          return (
            <li key={j.id} className="border-b border-line py-4">
              <p className="font-semibold">{j.release.title} <span className="text-sm font-normal text-mute">{JOB[j.status]}</span></p>
              <p className="text-sm text-mute">{mine.length ? mine.map((c) => `${STATE[c.status]}: ${c._count}`).join(", ") : "получателей не было"}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(j.status === "PENDING" || j.status === "PROCESSING") && <ActionButton body={{ action: "cancel", jobId: j.id }} confirm="Отменить неотправленные сообщения?">Отменить</ActionButton>}
                {j.status !== "CANCELLED" && mine.some((c) => c.status === "FAILED") && <ActionButton body={{ action: "retryFailed", jobId: j.id }}>Повторить неудачные</ActionButton>}
              </div>
            </li>
          );
        })}
      </ul>
      {!jobs.length && <p className="text-mute">Рассылок пока не было.</p>}
    </>
  );
}
