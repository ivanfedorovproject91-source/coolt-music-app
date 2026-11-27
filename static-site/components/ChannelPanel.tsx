import { ExternalLink } from "@/components/ExternalLink";

/** Without a server, alerts go through the label's Telegram channel. */
export function ChannelPanel({ channel }: { channel: string }) {
  if (!/^[A-Za-z0-9_]{5,32}$/.test(channel)) return null;
  return (
    <section aria-label="Release alerts" className="bg-panel p-4">
      <h2 className="h-section">Release alerts</h2>
      <p className="mt-1 text-sm text-mute">Join the COOLT channel to hear about new music first.</p>
      <ExternalLink href={`https://t.me/${channel}`} className="btn btn-acid cut mt-3">Join the channel</ExternalLink>
    </section>
  );
}
