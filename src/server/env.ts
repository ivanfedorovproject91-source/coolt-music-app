import "server-only";

export const env = {
  get isProduction() { return process.env.NODE_ENV === "production"; },
  /** Demo mode can never be switched on in a production build. */
  get demoMode() { return process.env.NODE_ENV !== "production" && process.env.DEMO_MODE === "true"; },
  get appUrl() { return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, ""); },
  get botToken() { return process.env.TELEGRAM_BOT_TOKEN || ""; },
  get botUsername() { return process.env.TELEGRAM_BOT_USERNAME || ""; },
  get webhookSecret() { return process.env.TELEGRAM_WEBHOOK_SECRET || ""; },
  get cronSecret() { return process.env.CRON_SECRET || ""; },
};
