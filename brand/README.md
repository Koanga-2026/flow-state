# Flowstate brand files

Master copies of the logo. Nothing in this folder is served by the app; the files
the website uses live in `public/` and `client/components/LogoMark.tsx`.

The name is written **Flowstate** (lowercase s) everywhere.

## Colours

| Use                     | Hex       |
| ----------------------- | --------- |
| Background (dark green) | `#101e1d` |
| Logo on dark (cream)    | `#f4f0e8` |

## Files

| File                    | What it is                                     | Use it for                                            |
| ----------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| `logo-mark-light.svg`   | The wave F in cream, no background             | Dark slides, posters, docs                            |
| `logo-mark-dark.svg`    | The wave F in dark green, no background        | Light slides, posters, docs                           |
| `app-icon.svg`          | Square app icon, F on dark green               | Source for every app icon below                       |
| `app-icon-maskable.svg` | Same, with extra padding                       | Source for Android icons that get cropped to a circle |
| `app-icon-1024.png`     | 1024×1024 PNG, square corners, no transparency | App Store / Google Play listing when we publish       |

## Where the app uses them

| File in `public/`                          | Who reads it                                     |
| ------------------------------------------ | ------------------------------------------------ |
| `favicon.svg`                              | Browser tab                                      |
| `apple-touch-icon.png` (180×180)           | iPhone "Add to Home Screen"                      |
| `icons/icon-192.png`, `icons/icon-512.png` | Android home screen (via `manifest.webmanifest`) |
| `icons/icon-maskable-512.png`              | Android phones that crop icons to a shape        |

## Making new sizes

Export from `app-icon.svg` (or `app-icon-maskable.svg` for maskable icons) at the
size you need. Keep the corners square: phones and app stores round them
themselves. App Store icons must not have transparency.
