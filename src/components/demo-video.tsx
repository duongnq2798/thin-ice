/** public/demo.mp4 is 176.3 s long (ffprobe, 4 Dec 2026). */
export const DEMO_DURATION = "2:56";

/**
 * The product demo, on the page itself. Nothing plays or downloads until the viewer presses play
 * (preload="none"); the poster is a frame taken from the same video with ffmpeg.
 * `duration` must be the file's real length: probe it (ffprobe public/demo.mp4) whenever the file is replaced.
 */
export function DemoVideo({
  id = "demo",
  src = "/demo.mp4",
  poster = "/demo-poster.jpg",
  duration = DEMO_DURATION,
  title = "Watch the 3-minute demo",
  className = "",
}: {
  id?: string;
  src?: string;
  poster?: string;
  duration?: string;
  title?: string;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-6 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b border-line pb-3">
        <h2 id={`${id}-title`} className="font-display text-h2">
          {title}
        </h2>
        <p className="ledger text-caption text-muted">{duration} · plays only when you press play</p>
      </div>
      <div className="mt-5 max-w-4xl overflow-hidden rounded-card border border-line bg-ink">
        <video
          controls
          preload="none"
          playsInline
          poster={poster}
          src={src}
          width={1280}
          height={720}
          className="block aspect-video h-auto w-full"
        >
          <a href={src}>Download the demo video (MP4, {duration})</a>
        </video>
      </div>
      <p className="mt-2 max-w-4xl text-caption text-muted">
        The numbers in the video were live when it was recorded; today&apos;s will differ.
      </p>
    </section>
  );
}
