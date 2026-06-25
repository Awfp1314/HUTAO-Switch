# PROMPT: 移除官方/商业相关内容

## 背景

这是从 CC Switch 官方仓库 fork 的个人定制版（HUTAO Switch）。需要删除所有与官方品牌、官网、合作伙伴推广链接相关的内容，保留纯功能代码。

## 删除范围

### 1. 官网域名 `ccswitch.io` 引用（3处）

| 文件 | 行号 | 内容 |
|------|------|------|
| `src/App.tsx` | 1174 | `href="https://ccswitch.io"` |
| `src/components/settings/AboutSection.tsx` | 870 | `onClick={() => settingsApi.openExternal("https://ccswitch.io")}` |
| `src-tauri/src/tray.rs` | 730 | `app.opener().open_url("https://ccswitch.io", ...)` |

方案：删除"访问官网"相关按钮/菜单项，或改为指向 GitHub 仓库。

### 2. 合作伙伴推广链接（7个 Provider Presets 文件，约85处）

在以下文件中的 `apiKeyUrl`、`websiteUrl` 等字段中包含 `aff=cc-switch`、`utm_content=ccswitch`、`?code=CCSWITCH` 等推广参数：

| 文件 | 大致数量 |
|------|----------|
| `src/config/claudeProviderPresets.ts` | ~14处 |
| `src/config/claudeDesktopProviderPresets.ts` | ~14处 |
| `src/config/codexProviderPresets.ts` | ~14处 |
| `src/config/hermesProviderPresets.ts` | ~14处 |
| `src/config/geminiProviderPresets.ts` | ~3处 |
| `src/config/opencodeProviderPresets.ts` | ~14处 |
| `src/config/openclawProviderPresets.ts` | ~14处 |

方案：移除推广参数的 URL 参数（保留 base URL 部分），例如：
```
https://example.com/register?aff=cc-switch
→ https://example.com/register
```

### 3. README 中赞助商板块

**4个 README 文件：**
- `README.md`
- `README_ZH.md`
- `README_JA.md`
- `README_DE.md`

删除 `<details><summary>Click to collapse</summary>...</details>` 内的所有赞助商/合作伙伴表格行。保留"❤️Sponsor"标题到 `</details>` 之间的内容全部移除。

### 4. GitHub 链接中的原作者路径

以下文件中的 `farion1231/cc-switch`（或已改为 `farion1231/hutao-switch`）GitHub 路径：

| 文件 |
|------|
| `src-tauri/Cargo.toml` (repository 字段) |
| `src-tauri/tauri.conf.json` (updater endpoint) |
| `README.md` 等多处文档中的 `github.com/farion1231/...` |
| `CHANGELOG.md` |
| `CONTRIBUTING.md` |
| `SECURITY.md` |
| `SUPPORT.md` |
| `docs/` 下所有文档 |
| `src/components/DatabaseUpgrade.tsx` |

改为个人仓库地址（需用户提供，或暂时改为占位符 `https://github.com/YOUR_USERNAME/hutao-switch`）。

### 5. `deplink.html` 中的官网/品牌引用

`deplink.html` 中可能包含品牌相关的 meta 信息和示例链接，检查并清理。

### 6. Flatpak 文件中的官网链接

`flatpak/com.hutaoswitch.desktop.metainfo.xml` 中的 `<url type="homepage">` 等字段。

### 7. 文档中的 `ccswitch.io` 域名引用

`docs/` 下所有 `.md` 文件中出现的 `ccswitch.io` 链接。

## 不需要删除的内容

- `codex_history_migration.rs` 中的 `"ccswitch"` 字符串 —— 这些是数据迁移的遗留标识符，不是推广内容
- 各 ProviderPresets 中 API 提供商的官方注册链接（如 `https://platform.moonshot.cn/console`）—— 只删推广参数，保留核心 URL
- `ccswitch://` 深链接协议 —— 已改为 `hutaoswitch://`

## 操作建议

1. 先在 `custom/hutao-switch` 分支上操作
2. 逐项处理，每项完成后独立 commit
3. 处理完 Provider Presets 后运行 `pnpm typecheck` 确认无误
4. 最终 commit message: `Cleanup: remove official branding, sponsor links, and promo codes`
