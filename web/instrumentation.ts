export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { purgeIdleYoutubeOriginals } = await import("./src/lib/purge-originals");
  purgeIdleYoutubeOriginals()
    .then((ids) => {
      if (ids.length) console.log(`purged ${ids.length} idle full-game video(s)`);
    })
    .catch((error) => {
      console.error("purge originals", error);
    });
}
