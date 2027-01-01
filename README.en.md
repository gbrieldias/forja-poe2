<p align="center"><img src="renderer/public/arte/marca/logo.svg" width="440" alt="Forja"></p>

# Forja PoE2

[Português](README.md)

Your Path of Exile 2 build on top of the game, calculated by Path of Building. It tells you how much an item would change your character before you buy it, what it is worth, and what can still be crafted on it. Works for any class and playstyle.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

> **Status:** in development, version 0.34.1. [Download](https://github.com/gbrieldias/forja-poe2/releases/latest). The interface is in Brazilian Portuguese only.

![Build summary](docs/imagens/resumo.png)

## Features

- **Two ways to start:** with your own items, one by one (class, ascendancy, level and passives come from the log the game writes on your PC; items and skills go in with Ctrl+C in game and Ctrl+V in Forja), or by importing a ready build at once: poe.ninja, Path of Building, Maxroll, Mobalytics, pobb.in, pastebin and poe2db. Forja lets you know when the build changes in Path of Building.
- **The guide you follow:** Mobalytics, Maxroll and the sources above, with the author's stages, next to your own build.
- **Advisor:** set your budget and get up to three swaps to make now, with the gain, the price and the reason.
- **Upgrader:** Path of Building's "Find best", with the same options, weights and sorting, and nothing extra to install. One click per slot, and the listings show up in Forja with the gain for each one.
- **Upgrade advice:** tells you which item to replace first and what to look for. Uniques on sale and listings from the trade site are calculated in full on your build and ranked by your own goal.
- **Compare:** the new item next to the equipped one, with every damage and defence change.
- **Prices:** currency, runes, essences and gems from the hourly trades GGG publishes, uniques from poe.ninja, plus a prefilled search on the official trade site for any item.
- **In game:** overlay panels and passive tree with hotkeys.
- **Goals:** damage, survival, resistances, speed, item rarity and more, or your own weights and minimums.
- **Protected resistances:** fire, cold and lightning stay at 75% or more, and chaos can have its own minimum. Applies to recommendations and to the trade search.

![Upgrade list](docs/imagens/melhorar.png)

The screenshots use a public character from poe.ninja. The ring in the comparison is a handwritten example.

## Requirements

Windows 10 or 11, 64-bit (tested on Windows 11). About 500 MB of disk and 500 MB of memory with a build loaded, more while many listings are being calculated. The game must run windowed or borderless. Path of Building does not need to be installed.

## Install

Get the installer or the portable zip from [Releases](https://github.com/gbrieldias/forja-poe2/releases/latest). The program is not code-signed, so Windows warns about it; check the SHA-256 file.

To build it from source, see [docs/BUILD.md](docs/BUILD.md) (Portuguese). In short, with Node.js 24, Rust and the Visual Studio C++ build tools:

```powershell
npm ci
npm run build:ajudante
npm run dist
```

## Usage

1. Click **Usar os meus itens, um a um** and pick your character from the game log. Copy items and skills in game, paste them in Forja, and choose the supports. Or click **Importar uma build pronta** and paste a link or code. A guide brings its author's items, not yours.
2. In **Melhorar equipamento**, pick a goal and a budget. Uniques are calculated automatically.
3. For rares, click **Buscar melhorias**. The listings come from the official trade site into Forja and each one is calculated on your build. Sign in on the site if it asks you to. To browse the list yourself, use **Ver no mercado**. The price check (**Ctrl+D**) works the same way and adds an estimated value.
4. In game, hover over an item and press **Ctrl+Shift+C** to compare or **Ctrl+D** for its price. **Alt+B** opens your build, **Alt+T** the passive tree.

## Known limitations

- **Rare listings do not load by themselves.** Grinding Gear Games has not opened a Path of Exile 2 listing API to third parties, and Forja does not call the website's internal endpoints. That is why they only come when you click, once per click. See [docs/API_GGG.md](docs/API_GGG.md).
- Reading the copied listings page was tested with samples, not yet with a real copy from the site.
- DPS was checked against the in-game sheet on one build (0.32% difference).
- Not tested on Windows 10, multiple monitors or low-end machines.

## Privacy

No account, no telemetry, no server. Builds stay on your PC. The app does not read game memory, inject code, play or buy for you. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

## Credits and licence

Calculations by [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2). Parts adapted from [Guia do Exilado](https://github.com/zahduk/guia-do-exilado). Full list in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Game images, names and texts belong to Grinding Gear Games.

Forja's own code is under the [MIT licence](LICENSE). Third-party parts keep their own licences, and game content is not covered. Details, in Portuguese: [docs/LICENSING.md](docs/LICENSING.md).
