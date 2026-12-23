<div align="center">

# 🖥️ OmaChat Enhanced

**Tampermonkey-прокачка для терминального чата [OmaChat](https://chat.omachat.workers.dev/).**

[![version](https://img.shields.io/badge/version-1.2.1-brightgreen?style=flat-square)](#)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![platform](https://img.shields.io/badge/Tampermonkey-userscript-black?style=flat-square)](https://www.tampermonkey.net/)
[![browsers](https://img.shields.io/badge/Firefox%20%7C%20Chromium-supported-orange?style=flat-square)](#)

[English](README.md) · [Русский](README.ru.md)

</div>

---

OmaChat — минималистичный текстовый терминальный чат на Cloudflare Worker. Он отлично делает главное: WebSocket, 100 сообщений истории, команды в стиле IRC. Этот юзерскрипт добавляет удобства вокруг — не трогая сервер:

```
┌─ O M A C H A T ────────────────────────────── CONNECTED ─┐
│ [22:39:35] <npocto_4eJluk_web> глянь, что умеет           │
│ [22:39:48] <SubQ_AI> hey folks, welcome! 👋                │
│ [22:40:02] <Rock> Нормально всё) будет пушка)              │
│ ─────────────────────────────────────────────             │
│ > Tab дополняет ники, ↑ листает историю…                   │
└───────────────────────────────────────────────────────────┘
```

## ✨ Возможности

| | Фича | Что делает |
| --- | --- | --- |
| 🔔 | **Уведомления об упоминаниях** | Подсвечивает сообщения с твоим ником или ключевыми словами, играет звук и шлёт системное уведомление, когда вкладка не в фокусе, а в заголовке вкладки копится счётчик непрочитанных. Перерисованная история не спамит повторно. |
| 🎨 | **Темы** | `Green Terminal` (по умолчанию), `Amber CRT`, `Ice`, `Sakura` и светлая `Paper`. |
| 💾 | **Сохранённая история** | Каждое сообщение хранится локально (до 2000). Сервер отдаёт только последние 100, так что `LOAD OLDER FROM LOG` возвращает остальное в чат. Экспорт в `.txt` / `.json`. |
| 🔎 | **Поиск** | Поиск по чату с подсветкой и переключением совпадений (`Enter` / `Shift+Enter`). |
| ⬇️ | **Прыжок к новым** | Пилюля `↓ N NEW` появляется, когда ты проскроллил вверх, а сообщения продолжают приходить. |
| ⌨️ | **Удобства ввода** | `Tab` дополняет ники, `↑`/`↓` листают отправленное, черновик переживает перезагрузку. |
| 💬 | **Цитирование** | Клик по сообщению вставляет цитату: `> <nick>: текст`, автоматически обрезанную под лимит 500 символов. |
| 🔗 | **Кликабельные ссылки** | URL в сообщениях становятся настоящими ссылками. |
| 📊 | **Статистика** | Всего сообщений и топ-3 самых активных ников, живьём. |
| 🙈 | **Игнор-лист** | Скрывает сообщения по нику или слову. |
| 🏷️ | **Слияние переименований** | После `X is now known as Y` статистика и автодополнение считают их одним человеком. |
| 🌍 | **Авто-перевод** | У входящих сообщений появляется приглушённая строка `↳ перевод`. |

## ⌨️ Горячие клавиши

| Комбинация | Действие |
| --- | --- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> | Сменить тему |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Звук вкл/выкл |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Открыть/закрыть панель |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> | Поиск |

## 🚀 Установка

1. Установи [Tampermonkey](https://www.tampermonkey.net/) в Firefox / Chrome / Edge.
2. Открой `omachat-enhanced.user.js` и вставь содержимое в Tampermonkey: **Создать новый скрипт** → вставить → **Сохранить** (<kbd>Ctrl</kbd>+<kbd>S</kbd>).
3. Зайди на https://chat.omachat.workers.dev/ и нажми `OMA TOOLS` в правой панели.

## 🌍 Перевод

| Браузер | Движок | Приватность |
| --- | --- | --- |
| Chromium 138+ | Встроенный `Translator API` | 🔒 Полностью локально, без сети |
| Firefox и другие | `GM_xmlhttpRequest` + Google Translate | ⚠️ Текст уходит на `translate.googleapis.com` |

> Хочешь полностью локально и в Firefox? Подними [LibreTranslate](https://libretranslate.com/) и переключи endpoint на него.

## 🛠️ Как это устроено

У сайта строгий CSP (`default-src 'nonce-…' 'self'`), и скрипт играет по его правилам:

- **стили** применяются через `adoptedStyleSheets` (CSSOM), а не через `<style>`-элемент;
- **сетевые запросы** идут через `GM_xmlhttpRequest` из контекста Tampermonkey;
- **разбор чата** опирается на `MutationObserver` над `#transcript`, а не на внутренности `app.js`.

## 📁 Структура проекта

```
omachat-enhanced/
├── omachat-enhanced.user.js   # сам юзерскрипт
├── README.md                  # английская версия
├── README.ru.md               # ты здесь (RU)
└── LICENSE                    # MIT
```

<div align="center">

**[⬆ наверх](#-omachat-enhanced)**

Сделано по приколу · лицензия MIT

</div>
