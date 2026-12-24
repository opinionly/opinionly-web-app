import { checkBotId } from "botid/server";

/** Prefixed to the notification subject. A mail filter keys on this text. */
export const SPAM_SUBJECT_PREFIX = "[Likely spam] ";

const MIN_ELAPSED_MS = 3000;
const BOT_CHECK_TIMEOUT_MS = 3000;

/**
 * Reasons a form submission looks automated; empty when it looks fine.
 *
 * Callers tag the notification email with these and still send it. Every
 * signal here can misfire on a real person (autofill, a blocked script), so
 * none of them may reject a submission or change what the visitor sees.
 */
export async function getSpamReasons(
  body: unknown,
  email: string,
): Promise<string[]> {
  const { trap, elapsedMs, botCheckSkipped } = (body ?? {}) as {
    trap?: unknown;
    elapsedMs?: unknown;
    botCheckSkipped?: unknown;
  };
  const reasons: string[] = [];

  if (typeof trap === "string" && trap.trim()) {
    reasons.push("Filled in the hidden field");
  }

  if (typeof elapsedMs !== "number") {
    reasons.push("Did not come from the current form");
  } else if (elapsedMs < MIN_ELAPSED_MS) {
    reasons.push("Submitted within 3 seconds of the page loading");
  }

  if (isDotStuffedGmail(email)) {
    reasons.push("Gmail address with 3 or more dots");
  }

  // The form says so when the browser blocked or stalled the check. BotID would
  // call that a bot, but it is just as likely a person with an ad blocker.
  if (botCheckSkipped !== true && (await isBot())) {
    reasons.push("Failed Vercel's bot check");
  }

  return reasons;
}

/**
 * Gmail ignores dots, so spammers scatter them to turn one mailbox into many
 * addresses. Three is the floor because `first.middle.last` is a real pattern.
 */
function isDotStuffedGmail(email: string) {
  const [local, domain] = email.toLowerCase().split("@");
  return (
    (domain === "gmail.com" || domain === "googlemail.com") &&
    local.split(".").length > 3
  );
}

/** Counts an error or a slow answer as "not a bot", so neither costs a lead. */
async function isBot(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      checkBotId().then((result) => result.isBot),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), BOT_CHECK_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    console.error("spam: bot check unavailable", err);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
