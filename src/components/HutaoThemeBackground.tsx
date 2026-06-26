import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import hutaoGhost from "@/assets/backgrounds/hutao-default-ghost.png";
import hutaoHatTip from "@/assets/backgrounds/hutao-default-hat-tip.png";
import hutaoLantern from "@/assets/backgrounds/hutao-default-lantern.png";
import hutaoShush from "@/assets/backgrounds/hutao-default-shush.png";

const BACKGROUND_CHANGE_INTERVAL_MS = 18_000;

const HUTAO_BACKGROUNDS = [hutaoLantern, hutaoHatTip, hutaoGhost, hutaoShush];

export function HutaoThemeBackground() {
  const [backgroundIndex, setBackgroundIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBackgroundIndex((index) => (index + 1) % HUTAO_BACKGROUNDS.length);
    }, BACKGROUND_CHANGE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  const currentBackground = HUTAO_BACKGROUNDS[backgroundIndex];

  return (
    <div className="hutao-theme-background" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.div
          key={currentBackground}
          className="hutao-theme-background-image"
          style={{ backgroundImage: `url(${currentBackground})` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.4, ease: "easeInOut" }}
        />
      </AnimatePresence>
    </div>
  );
}
