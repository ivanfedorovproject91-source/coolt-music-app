import { BottomNavigation } from "@/components/BottomNavigation";
import { MiniPlayer } from "@/components/player/MiniPlayer";
import { PlayerProvider } from "@/components/player/PlayerProvider";
import { TelegramProvider } from "@/components/TelegramProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <TelegramProvider demoMode={false} botUsername="">
      <PlayerProvider>
        <main style={{ paddingTop: "var(--safe-top)", paddingBottom: "calc(var(--nav-h) + var(--safe-bottom) + var(--player-h, 0px) + 40px)", minHeight: "var(--tg-viewport-stable-height, 100dvh)" }}>{children}</main>
        <MiniPlayer />
        <BottomNavigation />
      </PlayerProvider>
    </TelegramProvider>
  );
}
