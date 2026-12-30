# Zombi3 Music - easy setup

What you get: type a song name, a YouTube link or a Spotify track/album/playlist link in your request channel (or use /play) and the bot plays it in your voice channel, with a control panel (pause, skip, stop, shuffle, loop, volume, queue), DJ role, loop, saved playlists, and a 5-minute auto-leave (or stays 24/7 in your home voice channel).

IMPORTANT (read once):
- Spotify does not let bots stream its audio. Zombi3 Music reads Spotify links, finds the same song on YouTube and plays that. "Linking Spotify" means giving it a free Spotify developer key so it can read links and playlists. It does not log into your personal account.
- Because the audio comes from YouTube, YouTube can block your server's IP or change things without notice, and YouTube's terms of service do not allow this kind of use. If YouTube stops working, use /play with source:soundcloud, update the Lavalink plugins, or keep a licensed music bot as a backup. This is your call as the server owner.

## One-time setup (on your VPS, about 20 minutes)
You need a VPS with at least 2 GB RAM (music is heavier than the rest of the bot).

1. Install Docker: `curl -fsSL https://get.docker.com | sh`
2. Make a free Spotify key: https://developer.spotify.com/dashboard -> Create app -> copy Client ID and Client Secret.
3. Open `lavalink/application.yml` and fill in: the password, the Spotify Client ID and Client Secret, and update the two plugin version numbers to the latest releases (links are at the top of the file).
4. Start Lavalink: `cd lavalink && docker compose up -d`
   Check it: `docker logs -f lavalink` and wait for a line saying it is ready to accept connections.
5. In the bot's `.env` set: LAVALINK_HOST=127.0.0.1 and LAVALINK_PORT=2333 and LAVALINK_PASSWORD=(same password as step 3).
6. `npm install` then `pm2 restart zombi3-bot`. The log should say "Lavalink node ready".

## In Discord
1. Make a text channel (#song-requests) and a voice channel (#music).
2. Run: `/music setup requests:#song-requests voice:#music dj:@DJ` (dj is optional).
3. Join the voice channel and type a song name or Spotify link in #song-requests. Use the buttons on the player.
4. Boost perk: with Level 3 you can raise the voice channel bitrate to the maximum (384 kbps) in Edit Channel -> Bitrate.

Tip: no Spotify key yet? Song names and YouTube links still work; only Spotify links need the key.


**Restart note:** Lavalink playback sessions and active queues are not restored after a bot restart. Saved playlists are persisted in the bot data file. Keep Lavalink and the bot on private networking; do not expose port 2333 publicly.
