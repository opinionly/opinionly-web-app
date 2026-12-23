import DemoVideo from "./DemoVideo";
import SetupCompanyCta from "./SetupCompanyCta";

export default function TeamsHero() {
  return (
    <section
      className="relative overflow-hidden"
      style={{
        background: `
          radial-gradient(ellipse 1200px 600px at 25% 0%, rgba(227, 237, 251, 0.85) 0%, transparent 60%),
          radial-gradient(ellipse 800px 500px at 85% 40%, rgba(43, 126, 245, 0.10) 0%, transparent 60%),
          var(--cream)
        `,
      }}
    >
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-5 pt-8 pb-20 lg:min-h-[600px] lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:px-8 lg:pt-12 lg:pb-28">
        {/* Left: copy */}
        <div className="min-w-0">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-[7px] text-[13px] font-medium text-ink-soft shadow-(--shadow-sm) backdrop-blur-[8px]">
            <span className="inline-block size-1.5 shrink-0 rounded-full bg-blue" />
            Free for teams · through 2027
          </div>

          <h1 className="mb-5 max-w-[560px] text-[clamp(42px,5.5vw,68px)] leading-[1.02] font-bold tracking-[-0.035em] text-ink">
            An honest read on your team.
          </h1>

          <p className="mb-9 max-w-[480px] text-lg leading-[1.4] font-normal text-ink-soft lg:text-[22px]">
            Surfaced from how they already work, not from another survey no one wants to fill out.
          </p>

          <SetupCompanyCta finePrint="Free, no commitment. A work email is all it takes, and your team joins from the app." />
        </div>

        {/* Right: the demo. It shows the real dashboard with a made-up
            company, which is what the line under it says. */}
        <figure className="m-0 w-full max-w-[520px] min-w-0 lg:ml-auto">
          <p className="mb-3 text-xs font-bold tracking-[0.12em] text-blue uppercase">
            Watch the 1-minute demo
          </p>
          <DemoVideo />
          <figcaption className="mt-3 text-[13px] text-ink-faint">
            Sample company, sample data.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
