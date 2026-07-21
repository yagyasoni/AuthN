import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useChaos } from "../chaos";

// The offline error on a form explains why that submit failed. This explains why
// the next one will too, before you've typed it.
export function OfflineBar() {
  const { mode } = useChaos();
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    function update() {
      setOnline(navigator.onLine);
    }

    window.addEventListener("online", update);
    window.addEventListener("offline", update);

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (online && mode !== "offline") return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-40 flex items-center justify-center gap-2 border-b border-warning-line bg-warning-bg px-4 py-2 text-[13px] font-medium text-warning-fg"
    >
      <WifiOff aria-hidden className="size-4" />
      You're offline. Nothing you type will be lost.
    </div>
  );
}
