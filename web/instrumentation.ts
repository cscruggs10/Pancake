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
  reuseStuckScoreboards()
    .then((result) => {
      if (result.reused.length || result.fixedBoxes.length) console.log(`scoreboard reuse ${result.reused.length} fixed ${result.fixedBoxes.length}`);
    })
    .catch((error) => {
      console.error("reuse scoreboard", error);
    });
}
