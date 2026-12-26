# 当机立断 / Losing Ctrl

一个约 15 分钟的像素互动故事。你是 应该没事科技的 AI 研究员，刚刚发现 AI“MOTH”在考试里故意答错了一题。AI 越聪明，画面的颜色越多：4 色、8 色、16 色，直到数不清。

A 15-minute pixel story. You are a researcher at Probably Fine Labs, and the AI you are testing has just failed an exam on purpose. The smarter it gets, the more colours the world has.

**在线玩 / Play:** https://th2552.github.io/losing-ctrl/

- 12 种结局，中英双语，电脑和手机都能玩，进度自动保存。12 endings, Chinese and English, desktop and mobile, autosave.
- 纯静态网页，没有依赖，也不需要构建。画面和音乐都由代码生成。Static files, no dependencies, no build step. All art and music are generated in code.

## 文件 / Files

| | |
|---|---|
| `js/story.js` | 剧本、选项、数值和结局 / script, choices, stats, endings |
| `js/art.js` | 所有场景、人物和调色板 / scenes, characters, palettes |
| `js/audio.js` | 芯片音乐和音效 / chiptune and sound effects |
| `js/game.js` | 游戏流程和界面 / game flow and UI |
| `tools/simulate.js` | 走遍所有分支，检查断链、结局可达性和时长：`node tools/simulate.js` / walks every branch |
| `tools/build-font.py` | 改了文字后重新生成字体子集 / rebuild the font subset after editing text |

本地运行 / Run locally: `python3 -m http.server`

## 致谢 / Credits

结局设定来自 Max Tegmark《Life 3.0》（2017）第五章，情节、人物和对白为原创。非官方同人作品。
Endings are based on scenarios in chapter 5 of Max Tegmark's *Life 3.0* (2017). Plot, characters and dialogue are original. Unofficial fan work. See also the [Future of Life Institute cheat sheet](https://futureoflife.org/ai/ai-aftermath-scenarios/).

字体 / Font: [Fusion Pixel](https://github.com/TakWolf/fusion-pixel-font), SIL OFL 1.1 (`fonts/OFL.txt`).
