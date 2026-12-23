"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { trackEvent } from "@/lib/analytics";

/**
 * The Teams demo on YouTube (https://youtu.be/D_23Qd19XYw). This ID is the one
 * place its address lives; a re-upload means changing it here and replacing
 * the poster in public/teams.
 */
const DEMO_VIDEO_ID = "D_23Qd19XYw";

// youtube-nocookie.com is YouTube's privacy-enhanced player.
const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

// `playsinline` stops iPhones from jumping straight to full screen; `rel=0`
// keeps the suggestions at the end to our own channel.
function playerUrl(params: Record<string, string>) {
  const query = new URLSearchParams({ playsinline: "1", rel: "0", ...params });
  return `${PLAYER_ORIGIN}/embed/${DEMO_VIDEO_ID}?${query.toString()}`;
}

// What YouTube's player listens for from the page that embeds it. These are
// the same messages YouTube's own IFrame API script sends; sending them
// ourselves means that script never has to run on our page.
const ARE_YOU_READY = JSON.stringify({ event: "listening", id: "demo", channel: "widget" });
const PLAY = JSON.stringify({ event: "command", func: "playVideo", args: [], id: "demo", channel: "widget" });

// Every browser on an iPhone or iPad is WebKit underneath, and WebKit only
// lets a tap start sound in a player that had finished loading before the
// tap. An iPad can call itself a Mac, hence the touch check.
function isIPhoneOrIPad() {
  const { maxTouchPoints, platform, userAgent } = navigator;
  return (
    /iP(hone|ad|od)/.test(`${platform} ${userAgent}`) ||
    (platform === "MacIntel" && maxTouchPoints > 1)
  );
}

interface Player {
  src: string;
  /** Loaded ahead of the press, as opposed to by it. */
  early: boolean;
}

/**
 * The demo, as a poster until someone asks for it.
 *
 * Everywhere but iPhone and iPad, nothing is requested from YouTube until the
 * press on play: the poster is our own file, and the press adds the player
 * with autoplay on.
 *
 * On iPhone and iPad that takes two taps, because a player that loads after
 * the tap is not allowed to start sound. So there the player loads behind the
 * poster once the page itself has finished loading, and the tap tells it to
 * play. The cost is that those visitors reach YouTube without pressing
 * anything, so the Cookie and Privacy policies have to describe it.
 *
 * The player sits in a shadow root, and that is deliberate. The early player
 * has to accept commands (`enablejsapi`), and Google Analytics looks through
 * the page for exactly such players: when it finds one it loads YouTube's API
 * script from youtube.com into our page to watch the video, which sets
 * YouTube's visitor cookies and undoes the privacy-enhanced player. A scan of
 * the page does not see inside a shadow root. Do not move the iframe out of it
 * without checking that no youtube.com script or cookie appears.
 */
export default function DemoVideo() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playerRoot, setPlayerRoot] = useState<ShadowRoot | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const earlyPlayerReady = useRef(false);
  const asking = useRef<number | undefined>(undefined);

  const attachPlayerRoot = useCallback((host: HTMLDivElement | null) => {
    if (host) setPlayerRoot(host.shadowRoot ?? host.attachShadow({ mode: "open" }));
  }, []);

  // iPhone and iPad: bring the player in early, but only after the page's own
  // loading is done so it never competes with it.
  useEffect(() => {
    if (!isIPhoneOrIPad()) return;

    const load = () =>
      setPlayer(
        (current) =>
          current ?? {
            src: playerUrl({ enablejsapi: "1", origin: window.location.origin }),
            early: true,
          },
      );

    if (document.readyState === "complete") {
      const soon = window.setTimeout(load, 0);
      return () => window.clearTimeout(soon);
    }
    window.addEventListener("load", load, { once: true });
    return () => window.removeEventListener("load", load);
  }, []);

  // The early player says "onReady" once it can take a command.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== PLAYER_ORIGIN ||
        event.source !== frameRef.current?.contentWindow ||
        typeof event.data !== "string"
      ) {
        return;
      }
      try {
        if (JSON.parse(event.data).event !== "onReady") return;
      } catch {
        return;
      }
      earlyPlayerReady.current = true;
      window.clearInterval(asking.current);
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(asking.current);
    };
  }, []);

  // The player stays silent until it is asked, and it cannot hear the question
  // before its own script has started, so keep asking for up to a minute.
  function askUntilReady() {
    let asked = 0;
    window.clearInterval(asking.current);
    asking.current = window.setInterval(() => {
      frameRef.current?.contentWindow?.postMessage(ARE_YOU_READY, PLAYER_ORIGIN);
      asked += 1;
      if (asked >= 240) window.clearInterval(asking.current);
    }, 250);
  }

  // The button that held focus is gone once the poster is. Hand focus to the
  // player so a keyboard user carries on from where they were instead of being
  // dropped back at the top of the page.
  useEffect(() => {
    if (playing) frameRef.current?.focus({ preventScroll: true });
  }, [playing]);

  function play() {
    trackEvent("demo_video_play", { location: "teams_hero" });

    if (!player) {
      // `autoplay` is safe: this player only exists because of the press.
      setPlayer({ src: playerUrl({ autoplay: "1" }), early: false });
    } else if (earlyPlayerReady.current) {
      // Must be sent from inside the tap itself, or WebKit will not count the
      // tap as permission to start sound.
      frameRef.current?.contentWindow?.postMessage(PLAY, PLAYER_ORIGIN);
    }
    // Otherwise the early player is still loading, and all that is left is to
    // show it: it comes up with YouTube's own play button, as it did before.

    setPlaying(true);
  }

  return (
    // The keyboard focus ring is drawn here, around the whole player: on the
    // button itself it would be painted underneath the poster.
    <div className="relative aspect-video overflow-hidden rounded-[18px] border border-line bg-ink bg-clip-padding shadow-(--shadow-lg) has-[button:focus-visible]:outline-[3px] has-[button:focus-visible]:outline-offset-[3px] has-[button:focus-visible]:outline-blue">
      <div ref={attachPlayerRoot} className="absolute inset-0" />
      {player &&
        playerRoot &&
        createPortal(
          <iframe
            ref={frameRef}
            src={player.src}
            title="Opinionly for Teams demo video"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={player.early ? askUntilReady : undefined}
            // While the poster covers it, the early player is not something to
            // tab into or have read out.
            tabIndex={playing ? undefined : -1}
            aria-hidden={playing ? undefined : true}
            // The page's stylesheet does not reach into a shadow root.
            style={{ border: 0, display: "block", height: "100%", width: "100%" }}
          />,
          playerRoot,
        )}
      {!playing && (
        <button
          type="button"
          aria-label="Play the Opinionly for Teams demo, 1 minute"
          onClick={play}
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
