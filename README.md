# 恐龙绘图站 · Klong Draw Studio（复刻版）

对 `https://draw.klong.lat/#/draw` 的完整前端复刻：一套可直接推送到 GitHub、部署到任意静态托管的 AI 绘图工作台。React 19 + Vite 6 + TypeScript，无后端，密钥只存在浏览器本地。

> 本项目仅用于学习与个人自建，界面结构、文案与视觉风格来自原站，相关素材与品牌归原作者所有；请勿用于商业冒充或对外售卖。

## 功能

- **登录 / 密钥页**：绿色纸感左栏 + 表单卡，支持 `?apiKey=` 预填；密钥校验时拉取模型目录，成功后进入工作台。
- **绘图站**（`#/draw`）：搜索、状态筛选、只看收藏；网格 1–4 列；生成 / 停止 / 重试 / 复用配置 / 编辑输出（遮罩改图）/ 详情查看 / 打包下载；卡片左右滑动多选、Shift/Ctrl 点选、空白拖拽框选；底部批量收藏、下载、全选、删除；拖拽排序。
- **提示词优化器**（`#/prompt`）：7 套模板（通用、中文美学、摄影、创意解构、JSON 结构化、漫剧分镜、电商商品图）+ 自定义指令；参考图输入；双栏编辑，结果可替换 / 追加回绘图站输入框。
- **对话**（`#/chat`）：会话列表（重命名 / 删除 / 搜索）、流式输出、Markdown 与代码块复制、停止生成、重试、图片附件、模型切换。
- **画布**（`#/canvas`）：占位页，与原站一致。
- **主题系统**：浅色 / 深色 / 系统跟随；`默认` 与 `磨砂玻璃` 两种质感；6 套配色（黑白、青色、靛蓝、玫瑰、松绿、暖橙）。
- **弹窗**：购买套餐、联系客服（QQ 群 / 微信二维码）、操作指南、设置（习惯配置 / 密钥 / 使用记录 / 数据管理）。
- **本地数据**：生成记录与对话存 IndexedDB，设置与密钥存 localStorage（zustand persist），支持导出 / 导入 JSON 备份。

## 技术栈

| 项 | 说明 |
| --- | --- |
| 框架 | React 19 + TypeScript 5 |
| 构建 | Vite 6 |
| 状态 | zustand 5（persist 只持久化 settings / channels / activeChannelId） |
| 样式 | 原站编译后的 Tailwind CSS（`src/styles/klong.css`）+ 自建工具类（Tailwind 3 仅输出 utilities）+ `custom.css` |
| 图标 | lucide-react |
| 存储 | localStorage + IndexedDB（库 `klong-draw` / store `kv`） |

## 快速开始

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
npm run preview  # 本地预览构建产物
```

进入工作台需要一个可用的 OpenAI 兼容密钥（默认接口 `https://api.klong.lat`）。也可以在 `.env` 或 `public/runtime-config.js` 里改成你自己的服务地址：

```js
window.__DRAW_KLONG_RUNTIME_CONFIG__ = {
  VITE_DEFAULT_API_URL: 'https://your-api.example.com',
  VITE_GET_KEY_URL: 'https://your-api.example.com',
  VITE_PROMPT_OPTIMIZER_MODEL: 'gpt-5.5',
}
```

`.env` 变量：

| 变量 | 作用 |
| --- | --- |
| `VITE_DEFAULT_API_URL` | 默认接口地址（运行时配置优先） |
| `VITE_BASE_PATH` | 部署子路径，默认 `./` 相对路径，适合 GitHub Pages |
| `VITE_API_PROXY_TARGET` | 仅开发期使用，`/api-proxy` 代理目标，解决跨域 |

## 接口约定

工作台按 OpenAI 兼容协议调用，支持三种模式：

- `POST /v1/images/generations`（JSON）
- `POST /v1/images/edits`（FormData：`model`、`prompt`、`size`、`output_format`、`moderation`、`n`、`quality`、`output_compression` + `image[]` + `mask`）
- `POST /v1/responses`（`tools: [{ type: 'image_generation', action: 'edit' | 'generate' }]`，`tool_choice: 'required'`）
- 另兼容 Gemini：`POST /v1beta/models/{model}:generateContent`（`responseModalities: ['IMAGE']`）

模型目录来自 `GET /v1/models`：`gpt-image-*`（排除 `-codex`）与 `nano-banana` 视为图片模型，`gemini-*image*` 走 Gemini 分支，其余作为文本模型。

## 目录结构

```
src/
├─ components/
│  ├─ AppShell.tsx              # 顶栏、页签、主题菜单、弹窗入口
│  ├─ draw/                     # 记录卡、输入卡、参考图托盘
│  ├─ dialogs/                  # 尺寸、遮罩、详情、购买、客服、指南、设置
│  └─ ui/                       # Button / Modal / Select / Field / Toast
├─ lib/
│  ├─ api.ts                    # 请求封装与流式对话
│  ├─ sizes.ts                  # 1K/2K/4K 尺寸表与 16 对齐算法
│  ├─ models.ts                 # 模型识别与默认值
│  ├─ promptTemplates.ts        # 7 套优化模板 System Prompt
│  ├─ db.ts / router.ts / utils.ts
├─ pages/                       # 登录、绘图、提示词、对话、画布
├─ store/appStore.ts            # zustand store
└─ styles/                      # klong.css（原站）、tailwind.css、custom.css
```

## 部署

静态托管即可，注意 hash 路由不需要额外 rewrite：

```bash
npm run build
# 将 dist/ 上传到任意静态站点
```

GitHub Pages：仓库 Settings → Pages → Source 选择 GitHub Actions，`.github/workflows/deploy.yml` 已配置好构建与发布流程。

Docker：

```bash
docker build -t klong-draw .
docker run -p 8080:80 klong-draw
```

## 与原站的差异

- 仅重建前端，不含原站的付费、额度与账号后端；购买套餐里的“购买”跳转到配置的 Key 站点。
- 客服二维码沿用原站示例图，`src/assets/qq-qrcode.webp`、`wechat-qrcode.webp` 可替换成你自己的。
- 分享对话为“复制全文”，不做服务端短链。
- 画布页保留“功能准备中”，与原站现状一致。

## 许可

代码以 MIT 发布，见 `LICENSE`。原站 UI 设计、文案与图片素材版权归原作者，若需商用请自行取得授权。
