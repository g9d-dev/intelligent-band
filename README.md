# G9D Intelligent Band (React Edition)

[![Socket](https://badge.socket.dev/npm/package/intelligent-band/latest)](https://socket.dev/npm/package/intelligent-band)
[![GitHub last commit](https://img.shields.io/github/last-commit/g9d-dev/intelligent-band?label=Latest%20Commit&logo=git&logoColor=white)](https://github.com/g9d-dev/intelligent-band/commits/main/)
[![GitHub Repo stars](https://img.shields.io/github/stars/g9d-dev/intelligent-band?style=flat&label=Stars&logo=github&logoColor=white)](https://github.com/g9d-dev/intelligent-band)
[![NPM Version](https://img.shields.io/npm/v/intelligent-band?label=Package%20Version&logo=npm&logoColor=white)](https://www.npmjs.com/package/intelligent-band?activeTab=versions)


G9D Intelligent Band（简称为 IBand）是基于 Web 应用的智能钢琴编辑器，支持乐段、音符、乐器、音量、速度、音色等编辑，支持 MIDI 导入/导出，支持 Web Audio 合成播放。

G9D Intelligent Band (React Edition)（简称为 IBand RE）是 IBand 的 React 架构重写，逻辑更鲜明，开发更简易。

G9D Intelligent Band 传统 HTML 版本已停更，新版本更新均在 React 中实现，支持组件库使用。如果还有使用旧版本的需要，请访问 [IBand 远古版本分发](https://itbd.g9d.com.cn/old.html)。

## 1. G9D Intelligent Band 介绍

具体的介绍详见 [IBand 教程](https://itbd.g9d.com.cn/tutorial.html)。

当前版本实现了：

- 多乐器轨道、乐段和音符的编辑。
- 乐段/音符的单选、多选、时移、缩放。
- 乐器选择：点击“+”打开，支持拖拽插入到缝隙、拖拽到乐器上替换类型，替换时保留原乐段。
- 音符编辑器的画笔、选择、音量侧栏。
- Web Audio 合成播放，支持主音、和声、贝斯、鼓组、钢琴、笛子。
- MIDI 导入/导出，工程文件保存/读取。
- 撤销/重做、复制/剪切/粘贴、删除、全选等快捷键和菜单操作。
- 界面偏好持久化：预览开关、透明度、重叠模式、图标库等。

### 版本管理

#### 社区版（v x.x.x）

小型版本更新（末位数字的更改）表示 bug 的修复或新功能的测试；

中型更新（中间数字的更改）表示新功能的确凿添加；

可能会提供打包分发，并添加进 [IBand 版本分发](https://itbd.g9d.com.cn/all.html) 和 Release 列表中；

#### 稳定版（v X）

重大版本更新（首位数字的更改）表示架构重构或大型优化等。

一定会有分发。

### 版本示例

比如，IBand 的版本历史形式可能如下所示：

```plain
v0.0.1
v0.0.2
v0.1.0
v0.1.1
v0.1.2
v1
v1.0.1
v1.0.2
v1.1.0
v2
v2.0.1
...
（此处为假数据，仅供形式参考）
```


### 主要快捷键

| 快捷键 | 功能 |
| --- | --- |
| `Ctrl/⌘ + A` | 按当前悬停区域全选乐段或音符 |
| `Ctrl/⌘ + C` | 复制选中的乐段或音符 |
| `Ctrl/⌘ + X` | 剪切 |
| `Ctrl/⌘ + V` | 粘贴到当前区域 |
| `Ctrl/⌘ + Z` | 撤销 |
| `Ctrl/⌘ + Y` | 重做 |
| `Delete` / `Backspace` | 删除选择 |
| `Escape` | 关闭菜单、设置窗口或乐器抽屉 |

## 2. 开发方法

### 环境要求

建议使用 Node.js 20 LTS 或更高版本，并使用 npm 10+。

### 下载项目

[Github 链接](https://github.com/g9d-dev/intelligent-band)，给个 Star 求求了。

如果使用 git 命令行工具：

```bash
git clone https://github.com/g9d-dev/intelligent-band.git
```

### 下载旧版本（可选）

可以在 [Github 链接](https://github.com/g9d-dev/intelligent-band/commits/main) 中获得历史版本的仓库链接。

如果您是用户或想访问远古版本，请访问 [IBand 版本分发](https://itbd.g9d.com.cn/all.html)。

### 安装依赖

```bash
cd intelligent-band
npm install
```

### 常用命令

```bash
npm run dev        # 启动开发服务器，默认 http://127.0.0.1:5173，并自动打开浏览器
npm run build      # 构建应用，输出 dist/app
npm run build:lib  # 构建组件库，输出 dist/lib
npm run test       # 依次执行应用构建和组件库构建
```

`npm run start` 等价于 `npm run dev`。

如果需要指定端口，例如 `5174`：

```bash
npm run dev -- --port 5174
```


### 作为包导入

**作为包导入的示例在 test-package 目录中，您可以直接复制目录以直接完成 webpack、react以及本项目的基本配置。**

基本方法：

```js
import IntelligentBand from 'intelligent-band';

export default function App() {
  return <IntelligentBand />;
}
```

组件库 JS 已内置样式注入逻辑，不再需要单独 `import 'intelligent-band/styles.css'`。

`React`、`react-dom`、`react-redux`、`@reduxjs/toolkit` 和 `redux` 作为 externals / peer dependencies 处理，使用前需要由宿主项目安装。

**字体资源说明：**

组件库构建时，Font Awesome、Bootstrap Icons、Material Symbols 等字体资源已通过 `url-loader` 内联进 JS，宿主项目无需再为包内字体做额外资源解析。

如果宿主项目自己还要导入图片、字体或音频素材，建议直接复用本项目的 `webpack.config.js` 资源规则，并配置 `url-loader`：

推荐配置：

```js
{
  test: /\.(png|jpe?g|gif|svg|webp|ico|woff2?|eot|ttf|otf|mp3|wav|ogg|m4a|pdf)$/i,
  type: 'javascript/auto',
  use: [
    {
      loader: 'url-loader',
      options: {
        limit: 8192,
        name: 'assets/[name].[hash:8].[ext]',
        esModule: false,
      },
    },
  ],
}
```

额外注意 `url-loader` 依赖 `file-loader`。

### 核心 props

| prop | 默认值 | 说明 |
| --- | --- | --- |
| `width` / `height` | CSS 默认 | 编辑器尺寸，数字按 px 处理，字符串原样透传 |
| `enableFileImport` | `true` | 是否显示“导入工程 JSON”菜单项 |
| `enableFileExport` | `true` | 是否显示“导出工程 JSON”菜单项 |
| `enableMidiImport` | `true` | 是否显示 MIDI 导入入口 |
| `enableMidiExport` | `true` | 是否显示 MIDI 导出入口 |
| `enableCancel` | `true` | 是否启用撤销/重做菜单项及快捷键 |
| `extraInstruments` | `[]` | 额外乐器列表，形如 `[{ name: '小提琴 violin', play(params) {} }]`；小提琴已作为默认乐器内置 |
| `workspace` | 未设置 | 工作区 JSON 对象；设置后组件为受控模式 |
| `onWorkspaceChange` | 无 | 工作区变化时回调，参数为工作区 JSON 对象；非受控模式下同样生效 |

## 3. 部署方法

### 部署独立应用

```bash
npm install
npm run build
```

构建产物位于 `dist/app/`：

- `index.html`
- JS 文件
- CSS 文件
- 字体和静态资源目录 `assets/`

将 `dist/app/` 整个目录部署到任意静态文件服务器即可，例如 Nginx、Apache、GitHub Pages、Netlify、Vercel 等。

如果使用 Nginx，确保单页路由可回退到 `index.html`。当前应用主要使用本地状态，不需要后端接口。

### 部署组件库

```bash
npm run build:lib
```

产物位于 `dist/lib/`：

- `intelligent-band.js`：UMD 组件库，包含运行时样式注入。
- `assets/`：字体与素材资源。
- source map 文件。

`package.json` 已声明：

- `main` / `exports` 指向 `dist/lib/intelligent-band.js`。
- `files` 包含 `dist/lib` 与 `src`。
- 不再暴露 `./styles.css` 子路径。

发布 npm 包前可运行：

```bash
npm run test
npm pack
```

## 4. 常见依赖安装/服务器启动失败解决方法

### 依赖安装失败

1. 确认 Node.js 版本：

   ```bash
   node -v
   npm -v
   ```

   推荐使用 Node.js 20 LTS。Babel 8、Webpack Dev Server 6 对 Node 版本较新。

2. 清理后重装：

   ```bash
   rm -rf node_modules package-lock.json
   npm cache clean --force
   npm install
   ```

   Windows PowerShell 可使用：

   ```powershell
   Remove-Item -Recurse -Force node_modules, package-lock.json
   npm cache clean --force
   npm install
   ```

3. 检查 npm 源：

   ```bash
   npm config get registry
   npm config set registry https://registry.npmjs.org/
   ```

4. 不要使用 `npm install --production` 后再构建，Webpack、Babel、Sass 等工具都在 `devDependencies` 中。

### 服务器启动失败或 `ERR_CONNECTION_REFUSED`

默认端口是 `5173`。如果用其他进程占用了该端口：

```powershell
netstat -ano | findstr :5173
taskkill /PID <进程ID> /F
```

或改端口：

```bash
npm run dev -- --port 5174
```

然后访问 `http://127.0.0.1:5174/`。

如果页面打开但空白，先查看终端是否有编译错误，再查看浏览器控制台。可执行：

```bash
npm run build
```

确认应用代码能正常编译。

### Webpack / CommonJS 模块解析错误

`package.json` 中 `"type": "commonjs"`，因此：

- `webpack.config.js` 使用 CommonJS。
- Babel 和 PostCSS 配置使用 `.cjs` 后缀。
- `webpack.config.js` 中对 JS/JSX 规则显式设置了 `type: 'javascript/auto'`。

如果移除该配置，可能出现 ES module 无法解析的错误，请不要删除。

### Sass / PostCSS loader 报错

确认以下开发依赖存在：

```bash
npm install
```

相关依赖包括 `sass`、`sass-loader`、`postcss`、`postcss-loader`、`autoprefixer` 和 `css-loader`。

### 图标字体不显示

图标字体为本地依赖，不依赖 CDN：

- `@fortawesome/fontawesome-free`
- `bootstrap-icons`
- `@fontsource/material-symbols-rounded`

如果图标空白，请确认 `src/index.js` 和 `src/playground/index.jsx` 中的三处字体 CSS import 存在，并执行 `npm install`。

### 字体资源体积警告

构建时可能出现字体资源超过 Webpack 默认大小限制的警告。这是本地字体体积较大导致的提示，不影响构建结果。如需消除警告，可按需裁剪字体子集或在 Webpack 中调整 `performance.maxAssetSize`。

### 其他使用 bug 或报错

欢迎为本项目提交 issue。

## 5. 项目结构

- 默认入口是 `src/playground/index.jsx`，用于本地开发预览；组件库入口是 `src/index.js`。
- props 组件放在 `src/components/<ComponentName>/`。
- Redux wrapper 放在 `src/containers/`。
- 全局状态放在 `src/reducers/`，由 `src/store/index.js` 组装。
- 纯工具逻辑放在 `src/lib/`，例如音频引擎、MIDI、普通 JSON 工作区、拖拽辅助。
- 样式使用组件目录内的 CSS 和 `src/styles/global.scss`。
- Babel 配置在 `babel.config.cjs`，PostCSS 配置在 `postcss.config.cjs`，Webpack 配置在 `webpack.config.js`。

以下目录结构是 2026/11/25 的快照，可能过时，仅供参考：
```text
intelligent-band/
├── babel.config.cjs
├── postcss.config.cjs
├── webpack.config.js
├── package.json
├── package-lock.json
├── index.html                  # 只读参考实现，未改动
├── public/
│   └── index.html              # playground HTML 模板
├── examples/                   # 示例 MIDI 等资源
└── src/
    ├── index.js                # 组件库入口
    ├── playground/
    │   └── index.jsx           # 开发预览入口
    ├── styles/
    │   └── global.scss         # 全局样式
    ├── components/
    │   ├── AppIcon/            # 多图标库图标组件
    │   ├── DropdownMenu/       # 文件/编辑菜单
    │   ├── HintToast/          # 底部蓝色操作提示
    │   ├── InstrumentDrawer/   # 左侧乐器选择抽屉
    │   ├── IntelligentBand/    # 根布局组件
    │   ├── NoteEditor/         # 音符卷帘编辑器
    │   ├── TimelineRuler/      # 小节标尺
    │   ├── Toolbar/            # 顶栏
    │   ├── TrackList/          # 乐器轨道与乐段区
    │   └── UiSettingsModal/    # 界面设置窗口
    ├── containers/
    │   ├── IntelligentBandContainer.jsx
    │   ├── ToolbarContainer.jsx
    │   ├── TrackListContainer.jsx
    │   ├── NoteEditorContainer.jsx
    │   ├── UiSettingsModalContainer.jsx
    │   └── HintToastContainer.jsx
    ├── reducers/
    │   ├── index.js
    │   ├── rootReducer.js
    │   ├── projectReducer.js   # 乐器、乐段、音符、选择与小节
    │   ├── playbackReducer.js  # 播放状态与工具
    │   ├── uiReducer.js        # 偏好、菜单、抽屉、提示
    │   └── history.js          # 撤销/重做中间件
    ├── store/
    │   └── index.js            # store 工厂与默认 store
    └── lib/
        ├── audioEngine.js      # Web Audio 合成与调度（含自定义乐器 play）
        ├── instruments.js      # 基础/额外乐器注册表
        ├── interaction.js      # 光标锁定、框选裁剪、边缘滚动
        ├── workspace.js        # 普通 JSON 工作区序列化/解析/规范化
        ├── midi.js             # MIDI 解析与生成
        ├── trackDrag.js        # 乐器拖拽共享状态
        └── violin.js           # 默认乐器：小提琴合成音色
```

构建输出：

```text
dist/
├── app/    # npm run build 生成，可静态部署
└── lib/    # npm run build:lib 生成，可发布为组件库
```



## 6. 鸣谢/资源使用声明

- 项目的交互逻辑、视觉布局和示例结构参考自仓库根目录的 `index.html`。该文件作为只读参考保留。
- 使用 React、Redux Toolkit、Redux、React Redux 构建界面和状态层。
- 使用 Webpack、Babel、Webpack Dev Server、Sass、PostCSS 和 Autoprefixer 构建与开发。
- 使用 Web Audio API 实现浏览器端音频合成，无后端音频服务。
- 图标字体来自本地依赖：
  - Font Awesome Free
  - Bootstrap Icons
  - Material Symbols Rounded
- 字体与图标资源按各自开源许可证使用；项目代码许可声明见 `package.json`（ISC）。
- `examples/` 下的示例文件仅用于功能验证和导入测试。
