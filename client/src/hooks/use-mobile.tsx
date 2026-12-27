import * as React from "react"
import { appareilTactile, versionOrdi } from "@/lib/telephone"

const MOBILE_BREAKPOINT = 768

// Appli du CRM : sur téléphone et tablette (même en grand, demande de Jonas du 27/12), sauf si « Version ordinateur » est choisie.
const estAppli = () => {
  if (typeof window === "undefined" || versionOrdi()) return false;
  if (appareilTactile()) return true;
  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  return window.innerWidth < MOBILE_BREAKPOINT && isTouch;
};

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean>(estAppli);

  React.useEffect(() => {
    const check = () => setIsMobile(estAppli());
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [])

  return isMobile
}
