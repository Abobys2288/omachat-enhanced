<div align="center">

# 🖥️ OmaChat Enhanced

**基于 Tampermonkey 的 [OmaChat](https://chat.omachat.workers.dev/) 终端聊天增强脚本。**

[![version](https://img.shields.io/badge/version-1.2.14-brightgreen?style=flat-square)](#)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![platform](https://img.shields.io/badge/Tampermonkey-userscript-black?style=flat-square)](https://www.tampermonkey.net/)
[![browsers](https://img.shields.io/badge/Firefox%20%7C%20Chromium-supported-orange?style=flat-square)](#)

[English](README.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Português](README.pt.md) · [中文](README.zh.md)

</div>

---

OmaChat 是一个运行在 Cloudflare Worker 上的极简纯文字终端聊天室。基础功能已经不错：WebSocket、100 条历史消息、IRC 风格命令。这个 userscript 在不改动服务器的前提下补齐周边体验。

## ✨ 功能

| | 功能 | 说明 |
| --- | --- | --- |
| 🔔 | **提及提醒** | 高亮包含你的昵称或关键词的消息；标签页失去焦点时播放提示音并弹出桌面通知；在标题栏显示未读数。重放的历史消息不会重复打扰。 |
| 🎨 | **主题** | `Green Terminal`（默认）、`Amber CRT`、`Ice`、`Sakura` 以及浅色 `Paper`。 |
| 💾 | **本地历史** | 每条消息都保存在本地（最多 2000 条）。服务器只提供最近 100 条，`LOAD OLDER FROM LOG` 可以把其余历史重新载入。可导出 `.txt` / `.json`。 |
| 🔎 | **搜索** | 聊天内搜索，高亮结果并在匹配之间跳转（`Enter` / `Shift+Enter`）。 |
| ⬇️ | **跳到最新** | 向上滚动时如有新消息，会出现 `↓ N NEW` 按钮。 |
| ⌨️ | **输入辅助** | `Tab` 补全昵称，`↑`/`↓` 浏览已发送内容，草稿在刷新后保留，保存的昵称会在连接后自动应用。 |
| 💬 | **引用** | 点击任意消息即可引用：`> <昵称>: 内容`，自动截断到 500 字符上限。 |
| 🔗 | **可点击链接** | 消息中的网址会变成真正的链接。 |
| 📊 | **统计** | 实时显示消息总数和最活跃的前 3 个昵称。 |
| 🙈 | **屏蔽列表** | 按昵称或关键词隐藏消息。 |
| 🏷️ | **改名合并** | 收到 `X is now known as Y` 后，统计和补全把它们当成同一个人。 |
| 🌍 | **自动翻译** | 收到的消息下方会附一行暗淡的 `↳ 翻译`。 |
| 🔊 | **语音朗读** | 每条消息旁的 ▶ 小按钮用浏览器内置语音朗读；再次点击停止。 |
| ☺️ | **表情选择器** | SEND 旁边的 ☺ 按钮打开 48 个表情的网格，插入到光标处。 |
| 🖼 | **图片链接预览** | 含 png/jpg/gif/webp 链接的消息会出现「查看图片」按钮，点击后经 GM_addElement 加载（绕过 CSP，不带 referrer）。 |
| 🎄 | **新年氛围** | 顶栏和输入框上的闪烁彩灯、三层飘雪、屏幕四角冰霜、闪烁星光、带装饰的 logo，以及面板里的新年实时倒计时；可在面板开关，12 月默认开启。 |
| 🔄 | **自动更新** | `@updateURL` 从本仓库拉取新版本；面板里还有 `RELOAD FROM GITHUB` 按钮尝试热替换（先 `eval`，被 CSP 拦截时改用 `GM_addElement`），失败则回退到刷新页面。 |
| 📱 | **移动端布局** | 窄屏时侧栏变成抽屉（☰ 按钮），聊天占满手机全宽。 |

## ⌨️ 快捷键

| 快捷键 | 操作 |
| --- | --- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> | 切换主题 |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | 声音开/关 |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | 打开/关闭面板 |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> | 搜索 |

## 🚀 安装

1. 在 Firefox / Chrome / Edge 中安装 [Tampermonkey](https://www.tampermonkey.net/)。
2. 打开 `omachat-enhanced.user.js` 并把内容粘贴进 Tampermonkey：**新建脚本** → 粘贴 → **保存**（<kbd>Ctrl</kbd>+<kbd>S</kbd>）。
3. 打开 https://chat.omachat.workers.dev/，点右侧栏的 `OMA TOOLS`。

## 🌍 翻译

| 浏览器 | 引擎 | 隐私 |
| --- | --- | --- |
| Chromium 138+ | 内置 `Translator API` | 🔒 完全本地，不走网络 |
| Firefox 等 | `GM_xmlhttpRequest` + Google Translate | ⚠️ 消息文本会发送到 `translate.googleapis.com` |

> 想在 Firefox 上也完全本地？部署 [LibreTranslate](https://libretranslate.com/) 并修改 endpoint。

## 🛠️ 实现原理

网站有严格的 CSP（`default-src 'nonce-…' 'self'`），因此脚本遵守它的规则：

- **样式**通过 `adoptedStyleSheets`（CSSOM）注入，而不是 `<style>` 元素；
- **网络请求**通过 Tampermonkey 上下文中的 `GM_xmlhttpRequest`；
- **聊天解析**基于 `#transcript` 上的 `MutationObserver`，尽量不依赖 `app.js` 内部实现。

## 📁 项目结构

```
omachat-enhanced/
├── omachat-enhanced.user.js   # userscript 本体
├── README.md                  # English
├── README.ru.md               # Русский
├── README.es.md               # Español
├── README.pt.md               # Português
├── README.zh.md               # 中文
└── LICENSE                    # MIT
```

<div align="center">

**[⬆ 回到顶部](#-omachat-enhanced)**

纯属娱乐 · MIT 许可

</div>
