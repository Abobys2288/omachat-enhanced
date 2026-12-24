<div align="center">

# 🖥️ OmaChat Enhanced

**Un potenciador de Tampermonkey para el chat de terminal [OmaChat](https://chat.omachat.workers.dev/).**

[![version](https://img.shields.io/badge/version-1.2.14-brightgreen?style=flat-square)](#)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![platform](https://img.shields.io/badge/Tampermonkey-userscript-black?style=flat-square)](https://www.tampermonkey.net/)
[![browsers](https://img.shields.io/badge/Firefox%20%7C%20Chromium-supported-orange?style=flat-square)](#)

[English](README.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Português](README.pt.md) · [中文](README.zh.md)

</div>

---

OmaChat es un chat de terminal minimalista y solo texto alojado en un Cloudflare Worker. Hace bien lo esencial: WebSocket, 100 mensajes de historial, comandos estilo IRC. Este userscript añade las comodidades alrededor, sin tocar el servidor.

## ✨ Funciones

| | Función | Qué hace |
| --- | --- | --- |
| 🔔 | **Alertas de menciones** | Resalta los mensajes con tu nick o tus palabras clave, suena y lanza una notificación de escritorio cuando la pestaña no tiene foco, y guarda un contador de no leídos en el título. El historial repetido nunca vuelve a molestar. |
| 🎨 | **Temas** | `Green Terminal` (por defecto), `Amber CRT`, `Ice`, `Sakura` y `Paper` claro. |
| 💾 | **Historial guardado** | Cada mensaje se guarda localmente (hasta 2000). El servidor solo sirve los últimos 100, así que `LOAD OLDER FROM LOG` recupera el resto. Exporta en `.txt` / `.json`. |
| 🔎 | **Búsqueda** | Búsqueda en el chat con resaltado y salto entre coincidencias (`Enter` / `Shift+Enter`). |
| ⬇️ | **Ir a lo nuevo** | Aparece una píldora `↓ N NEW` cuando subes y siguen llegando mensajes. |
| ⌨️ | **Ayudas de entrada** | `Tab` autocompleta nicks, `↑`/`↓` recorren lo enviado, el borrador sobrevive a las recargas y el nick guardado se reaplica al conectar. |
| 💬 | **Citas** | Haz clic en cualquier mensaje para citarlo: `> <nick>: texto`, truncado al límite de 500 caracteres. |
| 🔗 | **Enlaces clicables** | Las URLs de los mensajes se vuelven enlaces reales. |
| 📊 | **Estadísticas** | Total de mensajes y el top-3 de nicks más activos, en vivo. |
| 🙈 | **Lista de ignorados** | Oculta mensajes por nick o palabra. |
| 🏷️ | **Fusión de renombres** | Tras `X is now known as Y`, estadísticas y autocompletado los tratan como una sola persona. |
| 🌍 | **Traducción automática** | Los mensajes entrantes reciben una línea tenue `↳ traducción` debajo. |
| 🔊 | **Texto a voz** | Un pequeño chip ▶ junto a cada mensaje lo lee en voz alta con la voz del navegador; otro clic detiene. |
| ☺️ | **Selector de emojis** | Un botón ☺ junto a SEND abre una rejilla de 48 emojis; se insertan en el cursor. |
| 🖼 | **Vista previa de imágenes** | Los mensajes con URL png/jpg/gif/webp muestran un botón «ver imagen»; la imagen carga al hacer clic vía GM_addElement (compatible con CSP, sin referrer). |
| 🎄 | **Ambiente navideño** | Guirnaldas parpadeantes en la barra superior y el compositor, nieve en tres capas, esquinas escarchadas, estrellas titilantes, logo decorado y cuenta atrás en vivo en el panel; se alterna en el panel, activado por defecto en diciembre. |
| 🔄 | **Autoactualización** | `@updateURL` descarga nuevas versiones desde este repo; el panel también tiene `RELOAD FROM GITHUB` para intentar un intercambio en caliente (`eval`, luego `GM_addElement` si el CSP lo bloquea), con vuelta atrás a recargar la página. |
| 📱 | **Diseño móvil** | En pantallas estrechas la barra lateral se convierte en un cajón deslizante (botón ☰), y el chat usa todo el ancho del teléfono. |

## ⌨️ Atajos

| Atajo | Acción |
| --- | --- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> | Cambiar tema |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Sonido on/off |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Abrir/cerrar panel |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> | Buscar |

## 🚀 Instalación

1. Instala [Tampermonkey](https://www.tampermonkey.net/) en Firefox / Chrome / Edge.
2. Abre `omachat-enhanced.user.js` y pega su contenido en Tampermonkey: **Crear un script nuevo** → pegar → **Guardar** (<kbd>Ctrl</kbd>+<kbd>S</kbd>).
3. Entra en https://chat.omachat.workers.dev/ y pulsa `OMA TOOLS` en la barra lateral derecha.

## 🌍 Traducción

| Navegador | Motor | Privacidad |
| --- | --- | --- |
| Chromium 138+ | `Translator API` integrada | 🔒 Totalmente local, sin red |
| Firefox y otros | `GM_xmlhttpRequest` + Google Translate | ⚠️ El texto se envía a `translate.googleapis.com` |

> ¿Lo quieres totalmente local también en Firefox? Levanta [LibreTranslate](https://libretranslate.com/) y apunta el endpoint ahí.

## 🛠️ Cómo funciona

El sitio tiene un CSP estricto (`default-src 'nonce-…' 'self'`), así que el script juega con sus reglas:

- **estilos** vía `adoptedStyleSheets` (CSSOM) en vez de un `<style>`;
- **red** vía `GM_xmlhttpRequest` desde el contexto de Tampermonkey;
- **el parseo del chat** se apoya en un `MutationObserver` sobre `#transcript`, no en las tripas de `app.js`.

## 📁 Estructura

```
omachat-enhanced/
├── omachat-enhanced.user.js   # el userscript
├── README.md                  # English
├── README.ru.md               # Русский
├── README.es.md               # Español
├── README.pt.md               # Português
├── README.zh.md               # 中文
└── LICENSE                    # MIT
```

<div align="center">

**[⬆ volver arriba](#-omachat-enhanced)**

Hecho por diversión · licencia MIT

</div>
