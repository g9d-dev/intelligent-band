# intelligent-band 包导入测试

该目录是一个独立的空白 Webpack + React 项目，用于验证 `intelligent-band` 作为 npm 包被正常导入。

项目直接通过 npm registry 安装依赖，不使用 `npm link`：

```bash
npm install intelligent-band@latest
```

页面上方提供两个开关：

- 文件导入导出：控制 `enableFileImport` 与 `enableFileExport`
- MIDI 功能：控制 `enableMidiImport` 与 `enableMidiExport`

编辑器组件直接使用：

```jsx
import IntelligentBand from 'intelligent-band';

<IntelligentBand width="100%" height="100%" />;
```

组件库会在 JS 运行时自动注入样式，无需单独引入 `styles.css`。

启动：

```bash
npm run dev
```

开发服务器默认监听：

```text
http://127.0.0.1:8874/
```

构建：

```bash
npm run build
```
