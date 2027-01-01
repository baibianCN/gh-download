# gh-download · GitHub 下载加速（极简开源版）

只做一件事：**拼接 GitHub 下载链接，直接加速下载。**
没有主页、没有仓库浏览、没有账号、没有统计。一个 Cloudflare Worker 文件搞定。

## 用法

把原链接拼在域名后面即可（和原站逻辑一致）：

```
https://你的域名/https://github.com/owner/repo/releases/download/v1/file.zip
https://你的域名/owner/repo/releases/download/v1/file.zip
https://你的域名/owner/repo/archive/refs/heads/main.zip
https://你的域名/raw/owner/repo/main/path/to/file
```

打开根路径 `/` 只有一个拼接框：粘贴链接 → 自动拼接 → 直接下载。

## 下载优化

- **断点续传 / 多线程**：完整透传 `Range` / `If-Range`，IDM、aria2、迅雷多线程和断点续传都能用
- **流式转发**：响应体不缓冲、直接透传，大文件不占内存、速度拉满
- **边缘缓存**：完整下载走 Cloudflare 边缘缓存（1 天），热门文件第二次秒开；Range 请求直通保证分片精确
- **自动重试 + 备用镜像**：上游 5xx 自动重试一次，还可配 `FALLBACK_PREFIXES` 备用镜像前缀兜底
- **文件名正确**：保留上游文件名并强制附件下载；`blob` 链接自动转 `raw`
- **安全**：只允许 github.com / raw / codeload / objects 等官方域名，防 SSRF 滥用

## 部署

```bash
npm i -g wrangler
wrangler deploy
```

或在 Cloudflare 控制台新建 Worker，把 `src/worker.js` 全部粘贴进去部署，再绑定自己的域名。

## 测试

```bash
npm test
```

MIT License
