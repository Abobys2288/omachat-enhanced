<div align="center">

# 🖥️ OmaChat Enhanced

**A Tampermonkey power-up for the [OmaChat](https://chat.omachat.workers.dev/) terminal chat.**

[![version](https://img.shields.io/badge/version-1.2.14-brightgreen?style=flat-square)](#)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![platform](https://img.shields.io/badge/Tampermonkey-userscript-black?style=flat-square)](https://www.tampermonkey.net/)
[![browsers](https://img.shields.io/badge/Firefox%20%7C%20Chromium-supported-orange?style=flat-square)](#)

[English](README.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Português](README.pt.md) · [中文](README.zh.md)

</div>

---

OmaChat is a minimal, text-only terminal chat living on a Cloudflare Worker. It does the essentials well: a WebSocket feed, 100 messages of history, IRC-style commands. This userscript adds the creature comforts around it — without touching the server:

```
┌─ O M A C H A T ────────────────────────────── CONNECTED ─┐
│ [22:39:35] <npocto_4eJluk_web> глянь, что умеет           │
│ [22:39:48] <SubQ_AI> hey folks, welcome! 👋                │
│ [22:40:02] <Rock> Нормально всё) будет пушка)              │
│ ─────────────────────────────────────────────             │
│ > Tab completes nicks, ↑ recalls history…                  │
└───────────────────────────────────────────────────────────┘
```

## ✨ Features

| | Feature | What it does |
| --- | --- | --- |
| 🔔 | **Mention alerts** | Highlights messages that mention you or your keywords, plays a sound and fires a desktop notification when the tab is unfocused, keeps an unread counter in the tab title. Replayed history never re-spams you. |
| 🎨 | **Themes** | `Green Terminal` (default), `Amber CRT`, `Ice`, `Sakura` and a light `Paper`. |
| 💾 | **Saved history** | Every message is kept locally (up to 2000). The server only serves the last 100, so `LOAD OLDER FROM LOG` brings the rest back into view. Export as `.txt` / `.json`. |
| 🔎 | **Search** | In-chat search with highlighting and match cycling (`Enter` / `Shift+Enter`). |
| ⬇️ | **Jump to new** | A `↓ N NEW` pill appears when you scroll up and messages keep arriving. |
| ⌨️ | **Input helpers** | `Tab` autocompletes nicks, `↑`/`↓` walk your sent history, drafts survive reloads, and a saved nick is re-applied after connect. |
| 💬 | **Quoting** | Click any message to quote it: `> <nick>: text`, auto-truncated to the 500-char limit. |
| 🔗 | **Clickable links** | URLs in messages become real links. |
| 📊 | **Stats** | Total messages and the top-3 busiest nicks, live. |
| 🙈 | **Ignore list** | Hide messages by nick or word. |
| 🏷️ | **Rename merging** | After `X is now known as Y`, stats and autocomplete treat them as one person. |
| 🌍 | **Auto-translation** | Incoming messages get a dim `↳ translation` line underneath. |
| 🔊 | **Text-to-speech** | A tiny ▶ chip next to every message reads it aloud with the browser's built-in voice; click again to stop. |
| ☺️ | **Emoji picker** | A ☺ button next to SEND opens a 48-emoji grid; picks are inserted at the caret. |
| 🖼 | **Image link preview** | Messages with a png/jpg/gif/webp URL get a "show image" button; the picture loads on click via GM_addElement (CSP-safe, no referrer). |
| 🎄 | **New Year vibe** | Twinkling garlands on the topbar and composer, three layers of drifting snow, frosty screen corners, twinkling stars, a decorated logo and a live countdown in the panel; toggle in the panel, on by default in December. |
| 🔄 | **Self-updating** | `@updateURL` pulls new builds straight from this repo; the panel also has `RELOAD FROM GITHUB` to try a hot-swap in place (`eval`, then `GM_addElement` if the browser CSP blocks it), falling back to a page reload. |
| 📱 | **Mobile layout** | On narrow screens the sidebar becomes a slide-over drawer (☰ button), so the chat gets the full phone width. |

## ⌨️ Hotkeys

| Shortcut | Action |
| --- | --- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> | Cycle theme |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Toggle sound |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Toggle panel |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> | Focus search |

## 🚀 Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) in Firefox / Chrome / Edge.
2. Open `omachat-enhanced.user.js`, copy its contents into Tampermonkey: **Create a new script** → paste → **Save** (<kbd>Ctrl</kbd>+<kbd>S</kbd>).
3. Visit https://chat.omachat.workers.dev/ and hit `OMA TOOLS` in the right sidebar.

## 🌍 Translation

| Browser | Engine | Privacy |
| --- | --- | --- |
| Chromium 138+ | Built-in `Translator API` | 🔒 Fully local, no network |
| Firefox & others | `GM_xmlhttpRequest` + Google Translate | ⚠️ Message text is sent to `translate.googleapis.com` |

> Want it fully local on Firefox too? Run [LibreTranslate](https://libretranslate.com/) and point the endpoint at it.

## 🛠️ How it works

The site ships a strict CSP (`default-src 'nonce-…' 'self'`), so the script plays by its rules:

- **styles** are applied through `adoptedStyleSheets` (CSSOM) instead of a `<style>` element;
- **network** requests go through `GM_xmlhttpRequest` from the Tampermonkey context;
- **chat parsing** relies on a `MutationObserver` over `#transcript`, not on `app.js` internals.

## 📁 Project structure

```
omachat-enhanced/
├── omachat-enhanced.user.js   # the userscript
├── README.md                  # you are here (EN)
├── README.ru.md               # Russian version
└── LICENSE                    # MIT
```

<div align="center">

**[⬆ back to top](#-omachat-enhanced)**

Made for fun · MIT licensed

</div>
