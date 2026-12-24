const TRAP_NAME = "contact_ref";

/**
 * A field people never see, so only a bot fills it in. Hidden from screen
 * readers and the tab order too, and named and flagged so that browser autofill
 * and password managers leave it alone.
 */
export default function SpamTrap() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -left-[9999px] h-px w-px overflow-hidden"
    >
      <input
        type="text"
        name={TRAP_NAME}
        tabIndex={-1}
        autoComplete="off"
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        data-form-type="other"
      />
    </div>
  );
}

/** Fields for the request body, read by `getSpamReasons` in src/lib/spam.ts. */
export function readSpamSignals(form: HTMLFormElement) {
  return {
    trap: String(new FormData(form).get(TRAP_NAME) ?? ""),
    // Time since the page loaded, not since someone started typing: autofill
    // lets a real person complete the form itself in a second or two.
    elapsedMs: Math.round(performance.now()),
  };
}
