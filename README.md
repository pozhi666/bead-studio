# 豆格工坊 BeadStudio

> 把任意图片一键变成 **MARD 拼豆图纸** 的前端工具。
> 纯本地 Canvas 运算 · 图片不上传 · 零运行时依赖 · 原生 HTML / CSS / JavaScript

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## 在线体验与本地运行

- **在线体验**：<https://4mn1abhpb2svk.doubao.link/app/app_17mp6my96fz>
- **本地运行（无需构建）**：直接克隆或下载本仓库，用浏览器双击打开根目录的 `index.html` 即可。页面使用普通 `<script src>` 按顺序加载，支持 `file://` 离线打开，无需本地服务器。
- **打包成单文件 HTML**：如果你希望把所有 CSS/JS 合并成一个独立 HTML 方便分享给别人，运行：
  ```bash
  python3 build.py
  ```
  会在 `dist/bead-studio-standalone.html` 生成一个完全自包含的单文件版本。
- **部署到 GitHub Pages**：仓库 **Settings → Pages → Build and deployment → Source** 选择 `Deploy from a branch`，分支选 `main`、目录选 `/(root)` 保存即可（根目录 `index.html` 会直接被托管）。

## 功能特性

- **精确的 MARD 零售盒装色卡**：严格按厂家盒装名单匹配 `24 / 48 / 72 / 96 / 120 / 144 / 168 / 192 / 216 / 221 / 240 / 264` 共 12 档盒装 + `291` 全色（不按编号简单累加）；标准 221 色为 A–H、M 全系列（自动配色排除 H1 透明豆）。支持「只用我的豆盒配色」勾选库存色号。
- **多模式配色与精准落色**：
  - 智能自适应（K-means + 感知色距合并）、指定色数、细腻过渡（贪心降低整体误差）、「用满整套」直映射。
  - 双值 Otsu 双峰检测：黑白 Logo / 线稿直接落黑（H7）白（H2），抗锯齿灰边不会被拆成 5 种灰。
  - **CIEDE2000 感知色差**替代 CIE76 蓝色区畸变，并带彩色像素防紫灰豆（如 D16 珍珠灰）与亮白防浅灰保护、纯白锚点（H2 雪顶保护）。
- **清晰色块采样（默认开启）**：每颗豆铺 6×6 高清采样点，各子像素先映射真实豆色再在格内投票取众数，避免黑睫毛 + 蓝瞳孔 + 肤色被均值混成紫褐泥色；可关闭切回平滑均值。支持 Floyd–Steinberg 色彩抖动过渡。
- **修图与省豆工具**：智能裁边（支持透明底、纯色白边、天空/水面渐变背景平面拟合）、手动裁剪、旋转 90°、亮度/对比度/饱和度微调、外边缘漫水去纯色背景、净化碎灰、合并零星色（省豆包）、画笔/橡皮/吸色/左右对称作画、撤销重做。
- **图纸阅读与制作**：圆豆预览 / 平面图纸 / 原图对比；色号 / 符号 / 纯净标注；放大读码；制作打卡进度自动本地保存；15×15 / 29×29 / 50×50 底板分隔线与坐标标尺。
- **导出格式**：高清 PNG 图纸、材料用量 CSV、分块底板图纸 ZIP（纯前端打包）、`.json` 工程文件（可重新导入继续编辑）。

## 目录结构

```text
.
├── index.html                        # 页面结构（link 引用 css，末尾按序引入 js/*.js）
├── css/
│   └── style.css                     # 全部样式
├── js/
│   ├── 01-palette-color.js           # MARD 色卡数据、套装名单、RGB→Lab、CIEDE2000 与选色器
│   ├── 02-samples.js                 # 全局 state 配置与内置示例插画生成
│   ├── 03-pattern-core.js            # 核心图纸算法：超采样、聚类、众数投票、去底、后处理
│   ├── 04-board-materials.js         # 画布绘制、缩放平移、修豆交互、右侧材料清单渲染
│   ├── 05-ui-import.js               # UI 事件绑定、参数同步、图片/JSON 工程导入
│   ├── 06-export-stock-check.js      # 色卡弹窗、PNG/CSV/JSON 导出、豆盒库存、进度打卡
│   └── 07-boards-crop-boot.js        # 分块底板 ZIP 打包、旋转裁剪、智能裁边、零星色合并、启动
├── build.py                          # 把模块化源码合并回单文件 HTML（输出到 dist/）
├── LICENSE                           # MIT License
└── README.md
```

> 说明：多个 JS 文件均为经典 `<script>`（非 ES Module），在同一全局作用域内按编号顺序加载，二次开发时不需要构建工具或打包器。

## 二次开发提示

- 改色卡或套装名单：编辑 `js/01-palette-color.js` 中的 `RAW_PALETTE`、`KIT_CODE_LISTS`。
- 改配色/落色算法：编辑 `js/03-pattern-core.js` 中的 `generatePattern`，色差函数在 `js/01-palette-color.js`。
- 改完后如需单文件版，执行一次 `python3 build.py` 即可（仅依赖 Python 标准库）。

## License 与声明

基于 [MIT License](./LICENSE) 开源，欢迎自由使用、修改与分发。

- MARD 色号与色名仅作为拼豆爱好者的选色匹配参考，本项目与 MARD 品牌官方无隶属或背书关系。
- 用户导入的图片全部在本地浏览器内处理，不上传至任何服务器。
