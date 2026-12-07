# 🐺 Wolf Pet

A pixel-art desktop wolf (styled after Minecraft's tamed wolf — light-gray blocky fur, protruding snout, thin legs, lowered tail, and the red collar) that **floats on top of every app** on your Mac.

## What it does

- **Everywhere**: transparent, always-on-top overlay over your whole screen. It stays above your apps and follows you across Spaces / Mission Control.
- **Never blocks you**: clicks pass straight through to whatever app is underneath — except the wolf's actual pixels.
- **Pet it**: click the wolf → hearts + a happy bounce + sound. Double-click → sit / stand (like in Minecraft).
- **Drag it**: grab the wolf and drop it anywhere. It blinks, wags its tail, and sometimes sits or howls on its own.
- **Right-click** the wolf (or left-click the tiny tray icon at the top of your screen) for:
  - Sit / Stand, Follow my cursor, Pet sounds, Howl
  - **Feed a bone** 🦴
  - Bigger / Smaller wolf, Move to next screen
  - Float over fullscreen apps (for when a game or video takes over the screen)
  - Quit

## Feeding 🦴

Pick **Feed a bone** from the menu and a bone drops in near the wolf. He stands up,
trots over, munches it into crumbs (crunch sound + hearts), and fills his belly a bit.
He gets hungry again after ~30 minutes, and while he's full the menu item grey-out
with a *"I'm too full 😴"* grumble if you insist. His fullness is saved, so it
survives restarts, and the tray icon shows it (*hungry 🦴* / *full 😋*).

## Requirements

- macOS, Node.js 18+ (`node --version`)
- Internet for the one-time dependency download (~100–150 MB for Electron)

## Install & run

```bash
cd ~/wolf-pet
npm install
npm start
```

Quick boot check (no window needed):

```bash
npm run smoke
# prints: WOLF_SMOKE_OK: main process + renderer booted cleanly
```

## Make it start automatically (optional)

System Settings → General → Login Items → add `Terminal` and the command
`cd ~/wolf-pet && npm start`, or add a small `.app` wrapper later.
To quit the wolf any time: right-click it → **Quit wolf** (or the tray icon → Quit wolf).

## Quitting / troubleshooting

- There's no close button on purpose (it's an overlay). Quit from the right-click menu or the tray icon.
- If clicks still go to the wolf when you don't want them, it will only react while your cursor is directly over its pixels — the rest is click-through.
- Wanted to see the art before installing? Open `preview-sprites.html` in any browser — it renders every sprite frame.
- Settings (sound, follow, size, position, belly fullness) are saved automatically.
- Quick ways to feed: right-click menu → **Feed a bone**, or the tray icon menu.

## Files

| File | Purpose |
|---|---|
| `main.js` | Electron main process: overlay window, tray menu, click-through |
| `preload.js` | Safe bridge between renderer and main |
| `renderer.js` | Wolf AI, drawing, sound, interaction |
| `sprites.js` | Pixel-art data (shared with the tray icon) |
| `preview-sprites.html` | Browser preview of all sprite frames |

## Safety notes

- Runs entirely locally. No network access while the pet is running — nothing is uploaded.
- Does not touch macOS permissions, security settings, keyboard focus (never steals focus from what you're typing), or any of your files except its own settings.