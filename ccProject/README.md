# 《驿站大整理》快递归纳三消小游戏（Cocos Creator 2.4.x）

面向 **微信小游戏 / 抖音小游戏** 的 2D 竖屏（`720 × 1280`）快递归纳货架三消小游戏。

完整策划案与技术架构文档请见：[docs/DESIGN_AND_ARCHITECTURE.md](docs/DESIGN_AND_ARCHITECTURE.md)。

## 快速启动（Cocos Creator 2.4.x）

1. 打开 **Cocos Dashboard**，选择 `Cocos Creator 2.4.x`（推荐 `2.4.11` ~ `2.4.15`），点击 **打开项目** 并选择本目录 `game3`。
2. 首次打开后，Cocos Creator 会自动导入 `assets/resources/` 下的贴图与音效并生成 `.meta` 文件。
3. 在资源管理器中双击打开入口场景 `assets/scenes/Main.fire`，点击顶部 **运行（浏览器预览 / 模拟器）** 即可直接试玩。

## 打包微信 / 抖音小游戏

1. 在 Cocos Creator 顶部菜单选择 **项目 → 构建发布**。
2. 选择发布平台：**微信小游戏** 或 **字节跳动小游戏（抖音）**，确认设备方向为 **Portrait（竖屏）**，首场景为 `Main.fire`。
3. 正式上线前：
   - 在 `assets/scripts/platform/WeChatAdapter.ts` 或 `DouyinAdapter.ts` 中填入真实激励视频 `adUnitId`。
   - 将 `assets/scripts/platform/PlatformManager.ts` 中的 `DEV_MOCK_AD` 改为 `false`。
   - 全部程序化贴图与音效总计仅 **~166 KB**，且 `settings/project.json` 已裁剪未使用的 3D/物理/骨骼模块，轻松满足 4 MB 首包限制。

## 自动化测试与资源重生成

- **运行纯逻辑核心单元测试**（校验 1~20 关保底可解性、三消、补位、锁格、盲盒、撤回、洗牌、自动打包、死锁复活）：
  ```bash
  python3 tools/run_tests_jsc.py
  ```
- **重新生成 16 种 2.5D 快递 PNG 贴图与 WAV 音效**：
  ```bash
  python3 tools/generate_assets.py
  ```
- **无痛换皮**：所有图片与音效路径集中在 `assets/scripts/config/AssetConfig.ts`，后续有专业美术出图时，按同名替换 `assets/resources/textures/` 下的 PNG 即可生效。
