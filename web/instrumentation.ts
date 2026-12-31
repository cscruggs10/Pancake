export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { purgeIdleYoutubeOriginals } = await import("./src/lib/purge-originals");
  const { reuseStuckScoreboards } = await import("./src/lib/scoreboard-reuse");
  const { queueMissingPosters } = await import("./src/lib/clip-posters");
  purgeIdleYoutubeOriginals()
    .then((ids) => {
      if (ids.length) console.log(`purged ${ids.length} idle full-game video(s)`);
    })
    .catch((error) => {
      console.error("purge originals", error);
    });
  queueMissingPosters()
    .then((ids) => {
      if (ids.length) console.log(`queued ${ids.length} clip poster(s)`);
    })
    .catch((error) => {
      console.error("clip posters", error);
    });
  const beat = globalThis as typeof globalThis & { pancakeReclaim?: boolean };
  if (!beat.pancakeReclaim) {
    beat.pancakeReclaim = true;
    const { reclaimStaleJobs } = await import("./src/lib/jobs");
    const tick = () => {
      reclaimStaleJobs()
        .then((result) => {
          if (result.requeued || result.failed) console.log(`reclaimed jobs ${result.requeued} requeued ${result.failed} failed`);
        })
        .catch((error) => console.error("reclaim jobs", error));
    };
    tick();
    setInterval(tick, 60_000);
  }
  process.on("uncaughtException", (error) => {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ERR_INVALID_STATE" && /Controller is already closed/.test(error.message)) {
      console.error("ignored a closed response stream", error.message);
      return;
    }
    console.error(error);
    process.exit(1);
  });
  reuseStuckScoreboards()
    .then((result) => {
      if (result.reused.length || result.fixedBoxes.length) console.log(`scoreboard reuse ${result.reused.length} fixed ${result.fixedBoxes.length}`);
    })
    .catch((error) => {
      console.error("reuse scoreboard", error);
    });
}
