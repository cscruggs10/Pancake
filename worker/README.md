# Pancake worker

The worker polls the web app. It does not open the database or the bucket with its own keys.

## Full game video

YouTube games stay on this machine until the family taps **Done with this game**.

- Cache directory: `PANCAKE_CACHE`, default `/workspace/volleyball-agent/pancake-cache`
- File: `$PANCAKE_CACHE/<gameId>/original.mp4`
- Source links: `$PANCAKE_CACHE/sources.json`
- Lookup order in `get_source`: cache, then `sourceUrl` from the claim or bundle, then a legacy `videoUrl` if the server still has a copy
- `release_game` deletes that game's cache folder. Clips already uploaded are not touched.
- Ingest saves five preview frames from 20% to 60% of the video and keeps the one with the most scoreboard-like contrast. `preview_frames` grabs that same set later if a game only has the warmup still.

Set `PANCAKE_CACHE` in the worker environment if the default path is wrong. Restart with `sudo systemctl restart pancake` (or the unit that runs `python -m worker`) after pulling this code. Let the job it is already running finish first. The claim payload is unchanged except for the added `sourceUrl` and `sourceType` fields.
