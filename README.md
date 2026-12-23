# OmaChat Enhanced

[English](README.md) | [Русский](README.ru.md)

A Tampermonkey userscript that upgrades the web client of [OmaChat](https://chat.omachat.workers.dev/) — a minimalist terminal-style chat running on Cloudflare Workers.

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) (Firefox / Chrome / Edge).
2. Open `omachat-enhanced.user.js` and paste its contents into Tampermonkey: **Create a new script** → paste → **Save** (Ctrl+S).
3. Go to https://chat.omachat.workers.dev/ and press the `OMA TOOLS` button in the right sidebar.

## Features

**Mention alerts**
- highlights messages that contain your nick or custom keywords;
- sound alert and desktop notifications while the tab is unfocused;
- unread counter in the tab title;
- replayed history does not spam you with repeated notifications.

**Themes**
- Green Terminal (default), Amber CRT, Ice, Sakura, Paper (light).

**Saved history & archive**
- the chat log is kept locally (up to 2000 messages);
- `LOAD OLDER FROM LOG` brings back messages the server no longer serves (it sends only the last 100);
- export the log as `.txt` / `.json`.

**Search & navigation**
- in-chat search with highlighting and match cycling (`Enter` / `Shift+Enter`);
- a "jump to new messages" pill when you scroll up.

**Input helpers**
- nick autocomplete on `Tab`;
- sent-message history with `↑` / `↓`;
- quote a message by clicking it (`> <nick>: text`, truncated to the 500-char limit);
- draft autosave.

**Extras**
- clickable links;
- stats: total messages and top-3 active nicks;
- ignore list by nick or word;
- nick aliases merged after renames (`X is now known as Y`);
- auto-translation of incoming messages.

## Hotkeys

| Shortcut | Action |
| --- | --- |
| `Alt+Shift+T` | cycle theme |
| `Alt+Shift+S` | toggle sound |
| `Alt+Shift+P` | toggle panel |
| `Alt+Shift+F` | focus search |

## Translation

- **Chromium (Chrome/Edge 138+)**: the built-in `Translator API` is used — local translation, no network.
- **Firefox / others**: `GM_xmlhttpRequest` + Google Translate (`translate.googleapis.com`), bypassing the site's CSP. Note: message text is sent to Google's servers in this mode. For fully local translation, run LibreTranslate and change the endpoint.

## How it works

The site is strict about security: its CSP looks like `default-src 'nonce-…' 'self'`, therefore:

- styles are applied through `adoptedStyleSheets` (CSSOM) instead of a `<style>` element;
- outbound requests go through `GM_xmlhttpRequest` from the Tampermonkey context.

The script watches the chat DOM (`#transcript`) with a `MutationObserver`, so it does not depend on `app.js` internals more than necessary.

## License

MIT.
