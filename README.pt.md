<div align="center">

# 🖥️ OmaChat Enhanced

**Um upgrade de Tampermonkey para o chat de terminal [OmaChat](https://chat.omachat.workers.dev/).**

[![version](https://img.shields.io/badge/version-1.2.14-brightgreen?style=flat-square)](#)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![platform](https://img.shields.io/badge/Tampermonkey-userscript-black?style=flat-square)](https://www.tampermonkey.net/)
[![browsers](https://img.shields.io/badge/Firefox%20%7C%20Chromium-supported-orange?style=flat-square)](#)

[English](README.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Português](README.pt.md) · [中文](README.zh.md)

</div>

---

OmaChat é um chat de terminal minimalista, só texto, rodando em um Cloudflare Worker. Ele faz bem o essencial: WebSocket, 100 mensagens de histórico, comandos no estilo IRC. Este userscript adiciona o conforto em volta, sem tocar no servidor.

## ✨ Recursos

| | Recurso | O que faz |
| --- | --- | --- |
| 🔔 | **Alertas de menção** | Destaca mensagens com seu nick ou palavras-chave, toca som e dispara notificação de desktop quando a aba está sem foco, e mantém um contador de não lidos no título. O histórico repetido nunca incomoda de novo. |
| 🎨 | **Temas** | `Green Terminal` (padrão), `Amber CRT`, `Ice`, `Sakura` e `Paper` claro. |
| 💾 | **Histórico salvo** | Cada mensagem é guardada localmente (até 2000). O servidor só entrega as últimas 100, então `LOAD OLDER FROM LOG` traz o resto de volta. Exporta em `.txt` / `.json`. |
| 🔎 | **Busca** | Busca no chat com destaque e salto entre ocorrências (`Enter` / `Shift+Enter`). |
| ⬇️ | **Ir para o novo** | Uma pílula `↓ N NEW` aparece quando você rola para cima e chegam mensagens novas. |
| ⌨️ | **Ajudas de entrada** | `Tab` completa nicks, `↑`/`↓` percorrem o enviado, o rascunho sobrevive a recarregamentos e o nick salvo é reaplicado ao conectar. |
| 💬 | **Citação** | Clique em qualquer mensagem para citar: `> <nick>: texto`, truncado no limite de 500 caracteres. |
| 🔗 | **Links clicáveis** | URLs nas mensagens viram links de verdade. |
| 📊 | **Estatísticas** | Total de mensagens e o top-3 de nicks mais ativos, ao vivo. |
| 🙈 | **Lista de ignorados** | Esconde mensagens por nick ou palavra. |
| 🏷️ | **Fusão de renomeações** | Depois de `X is now known as Y`, estatísticas e autocompletar tratam os dois como uma pessoa só. |
| 🌍 | **Tradução automática** | Mensagens recebidas ganham uma linha apagada `↳ tradução` embaixo. |
| 🔊 | **Texto para fala** | Um pequeno chip ▶ ao lado de cada mensagem lê em voz alta com a voz do navegador; clique de novo para parar. |
| ☺️ | **Seletor de emojis** | Um botão ☺ ao lado de SEND abre uma grade de 48 emojis; são inseridos no cursor. |
| 🖼 | **Prévia de imagens** | Mensagens com URL png/jpg/gif/webp mostram um botão «ver imagem»; a imagem carrega ao clicar via GM_addElement (compatível com CSP, sem referrer). |
| 🎄 | **Clima de Ano Novo** | Guirlandas piscando na barra superior e no campo de texto, neve em três camadas, cantos congelados, estrelas cintilantes, logo decorado e contagem regressiva ao vivo no painel; alternável no painel, ligado por padrão em dezembro. |
| 🔄 | **Atualização automática** | `@updateURL` puxa novas versões deste repo; o painel também tem `RELOAD FROM GITHUB` para tentar troca a quente (`eval`, depois `GM_addElement` se o CSP bloquear), com fallback para recarregar a página. |
| 📱 | **Layout móvel** | Em telas estreitas a barra lateral vira uma gaveta deslizante (botão ☰), e o chat ocupa a largura toda do celular. |

## ⌨️ Atalhos

| Atalho | Ação |
| --- | --- |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> | Trocar tema |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Som on/off |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> | Abrir/fechar painel |
| <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> | Buscar |

## 🚀 Instalação

1. Instale o [Tampermonkey](https://www.tampermonkey.net/) no Firefox / Chrome / Edge.
2. Abra `omachat-enhanced.user.js` e cole o conteúdo no Tampermonkey: **Criar novo script** → colar → **Salvar** (<kbd>Ctrl</kbd>+<kbd>S</kbd>).
3. Entre em https://chat.omachat.workers.dev/ e aperte `OMA TOOLS` na barra lateral direita.

## 🌍 Tradução

| Navegador | Motor | Privacidade |
| --- | --- | --- |
| Chromium 138+ | `Translator API` embutida | 🔒 Totalmente local, sem rede |
| Firefox e outros | `GM_xmlhttpRequest` + Google Translate | ⚠️ O texto é enviado para `translate.googleapis.com` |

> Quer tudo local também no Firefox? Suba o [LibreTranslate](https://libretranslate.com/) e aponte o endpoint para ele.

## 🛠️ Como funciona

O site tem um CSP rígido (`default-src 'nonce-…' 'self'`), então o script joga pelas regras dele:

- **estilos** via `adoptedStyleSheets` (CSSOM) em vez de um `<style>`;
- **rede** via `GM_xmlhttpRequest` a partir do contexto do Tampermonkey;
- **leitura do chat** em cima de um `MutationObserver` no `#transcript`, sem depender das tripas do `app.js`.

## 📁 Estrutura

```
omachat-enhanced/
├── omachat-enhanced.user.js   # o userscript
├── README.md                  # English
├── README.ru.md               # Русский
├── README.es.md               # Español
├── README.pt.md               # Português
├── README.zh.md               # 中文
└── LICENSE                    # MIT
```

<div align="center">

**[⬆ voltar ao topo](#-omachat-enhanced)**

Feito por diversão · licença MIT

</div>
