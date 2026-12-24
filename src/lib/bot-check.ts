import { initBotId } from "botid/client/core";

/**
 * BotID patches `window.fetch` and holds a protected request until its own
 * script answers. If that script is blocked the request fails, and if it stalls
 * the request never leaves, so a real person could not submit the form. This
 * module gives up on the check in both cases and sends the request without it.
 */
const GIVE_UP_MS = 3000;

const ATTEMPT = Symbol("bot-check-attempt");
type Attempt = { state: "waiting" | "sent" | "abandoned" };
type TrackedInit = RequestInit & { [ATTEMPT]?: Attempt };

let plainFetch: typeof fetch | null = null;

/** Called once, from src/instrumentation-client.ts. */
export function installBotCheck() {
  const original = window.fetch.bind(window);

  // Sits underneath BotID's patch, so it sees the moment a request really
  // leaves. That is what stops a slow check from causing a second submission.
  window.fetch = async (input, init) => {
    const attempt = (init as TrackedInit | undefined)?.[ATTEMPT];
    if (attempt?.state === "abandoned") {
      throw new Error("Already sent without the bot check");
    }
    if (attempt) attempt.state = "sent";
    return original(input, init);
  };
  plainFetch = original;

  // Every route that calls `checkBotId()` must be listed here. A route checked
  // on the server but missing here reports every visitor as a bot.
  initBotId({
    protect: [
      { path: "/api/pilot", method: "POST" },
      { path: "/api/waitlist", method: "POST" },
    ],
  });
}

/** POSTs a form as JSON, with the bot check if it is available in time. */
export async function postForm(path: string, body: Record<string, unknown>) {
  const init = (payload: Record<string, unknown>): RequestInit => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!plainFetch) return fetch(path, init(body));

  const attempt: Attempt = { state: "waiting" };
  const checked: TrackedInit = { ...init(body), [ATTEMPT]: attempt };
  const request = fetch(path, checked);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const gaveUp = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      if (attempt.state === "waiting") resolve(null);
    }, GIVE_UP_MS);
  });

  try {
    const res = await Promise.race([request, gaveUp]);
    if (res) return res;
  } catch (err) {
    // The request did leave, so this is a genuine network failure.
    if (attempt.state === "sent") throw err;
  } finally {
    clearTimeout(timer);
  }

  attempt.state = "abandoned";
  request.catch(() => {});
  return plainFetch(path, init({ ...body, botCheckSkipped: true }));
}
