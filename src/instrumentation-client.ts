import { installBotCheck } from "@/lib/bot-check";

// Runs before hydration, so a failure here must never take the page down.
try {
  installBotCheck();
} catch (err) {
  console.error("bot check: init failed", err);
}
