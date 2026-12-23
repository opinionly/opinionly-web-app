"use client";

import Image from "next/image";
import { useState } from "react";
import { trackEvent } from "@/lib/analytics";

/**
 * The Teams demo on YouTube (https://youtu.be/D_23Qd19XYw). This ID is the one
 * place its address lives; a re-upload means changing it here and replacing
 * the poster in public/teams.
 */
const DEMO_VIDEO_ID = "D_23Qd19XYw";

// youtube-nocookie.com is YouTube's privacy-enhanced player. `autoplay` is
// safe here because the player only exists after a press on our own button;
// `playsinline` stops iPhones from jumping straight to full screen; `rel=0`
// keeps the suggestions at the end to our own channel.
const EMBED_URL = `https://www.youtube-nocookie.com/embed/${DEMO_VIDEO_ID}?${new URLSearchParams(
  { autoplay: "1", playsinline: "1", rel: "0" },
).toString()}`;

// The button that held focus is gone once the player replaces it. Hand focus
// to the player so a keyboard user carries on from where they were instead of
// being dropped back at the top of the page.
function focusPlayer(frame: HTMLIFrameElement | null) {
  frame?.focus({ preventScroll: true });
}

/**
 * The demo, as a poster until someone asks for it. Nothing is requested from
 * YouTube on page load: the poster is our own file, and the player (with
 * everything it stores in the browser) is only added by the press on play.
 */
export default function DemoVideo() {
  const [playing, setPlaying] = useState(false);

  return (
    // The keyboard focus ring is drawn here, around the whole player: on the
    // button itself it would be painted underneath the poster.
    <div className="relative aspect-video overflow-hidden rounded-[18px] border border-line bg-ink bg-clip-padding shadow-(--shadow-lg) has-[button:focus-visible]:outline-[3px] has-[button:focus-visible]:outline-offset-[3px] has-[button:focus-visible]:outline-blue">
      {playing ? (
        <iframe
          ref={focusPlayer}
          src={EMBED_URL}
          title="Opinionly for Teams demo video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button
          type="button"
          aria-label="Play the Opinionly for Teams demo, 1 minute"
          onClick={() => {
            trackEvent("demo_video_play", { location: "teams_hero" });
            setPlaying(true);
          }}
          className="group absolute inset-0 size-full cursor-pointer outline-none"
        >
          <Image
            src="/teams/demo-poster.jpg"
            alt=""
            fill
            loading="eager"
            sizes="(min-width: 560px) 520px, calc(100vw - 40px)"
            className="object-cover"
          />
          {/* Sits below the middle so it lands on the presenter's shirt, not
              across her face. */}
          <span className="absolute top-[63%] left-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink/90 shadow-(--shadow-lg) duration-150 group-hover:bg-ink motion-safe:transition-transform motion-safe:group-hover:scale-105 sm:size-[68px]">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="ml-1 size-6 fill-white sm:size-7"
            >
              <path d="M8 5.14v13.72a1 1 0 0 0 1.52.86l11.2-6.86a1 1 0 0 0 0-1.72L9.52 4.28A1 1 0 0 0 8 5.14Z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
