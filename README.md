# Blocky Shorts Factory

Short 3D comedy stories rendered by code: an episode JSON plus voices becomes a vertical video.

- `core.js`: timeline built from the voice files, subtitles, audio mix, recording.
- `lib/director.js`, `lib/kit.js`, `lib/pixel.js`: plays an episode from its data ([format](docs/stage-format.md)).
- `episodes/`, `voices/<episode>/<lang>/`: scripts with translations, and their voices.
- `tools/voices.mjs` and `voices.yml`: voices with Gemini TTS.
- `ci.mjs` and `.github/workflows/render.yml`: offline render in GitHub Actions, no GPU needed.

Original characters and assets. Not an official Minecraft or Roblox product, and not approved by or associated with
Mojang, Microsoft or Roblox Corporation.
