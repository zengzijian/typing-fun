# Typing Fun

中文拼音和英文单词的打字练习站，线上地址：<https://typing.qwerfun.com>

## 功能

- 中文拼音、英文单词两种模式，每局 15 / 30 / 60 / 90 秒
- 结算页有速度曲线、按键热力图和错词列表
- 排行榜：提交成绩、查看名次、挑战榜上的人
- IDE 伪装模式、专注模式、多套主题
- 界面语言：简体中文、繁體中文、English

| 快捷键 | 作用 |
| --- | --- |
| `Tab` + `Enter` | 重来一局 |
| `F1`，或 `Ctrl` / `⌘` + `\` | IDE 伪装 |
| `F2` | 专注模式 |

## 本地开发

需要 [Bun](https://bun.sh)。

```bash
bun install
cp .env.example .env.local   # 填上 Supabase 的地址和 publishable key
bun run dev
```

不配 Supabase 也能打字，只是排行榜和提交成绩不可用。

| 命令 | 作用 |
| --- | --- |
| `bun run dev` | 启动开发服务器 |
| `bun run build` | 类型检查并构建到 `dist/` |
| `bun run lint` | 代码检查 |
| `bun run preview` | 预览构建结果 |
| `bun run deploy:cloudflare` | 构建并部署到 typing.qwerfun.com |

## 目录

```
src/
├── pages/        # 打字页、排行榜
├── components/   # 界面组件
├── hooks/        # 主题、本地开关等
├── lib/          # 出词、计分、排行榜读写
├── data/         # 词库、主题
└── locales/      # 三种语言的文案
worker/           # Cloudflare Worker，给缺失的静态文件返回 404
```

技术栈：React 18、TypeScript、Vite、Tailwind CSS、Recharts、Supabase。

## 部署

- **typing.qwerfun.com**：Cloudflare Workers，配置在 `wrangler.jsonc`，手动运行 `bun run deploy:cloudflare`。
- **GitHub Pages**：推送 `main` 时由 `.github/workflows/deploy.yml` 自动部署，域名写在 `public/CNAME`。
