# gh-download · GitHub 下载加速（极简开源版）

只做一件事：**拼接 GitHub 下载链接，直接加速下载。**

没有主页、没有仓库浏览、没有趋势页、没有账号、没有统计、没有广告。
一个 Cloudflare Worker 文件（`src/worker.js`）搞定，免费额度每天 10 万次请求，
个人和公益站都够用。

## 用法

把 GitHub 原下载链接拼在你的域名后面，直接打开就下载（和原站逻辑一致）：

```
https://你的域名/https://github.com/owner/repo/releases/download/v1/file.zip
https://你的域名/owner/repo/releases/download/v1/file.zip
https://你的域名/owner/repo/archive/refs/heads/main.zip
https://你的域名/raw/owner/repo/main/path/to/file.txt
https://你的域名/https://raw.githubusercontent.com/owner/repo/main/file.txt
```

打开根路径 `/` 只有一个拼接框：粘贴链接 → 点「拼接并下载」→ 自动拼好并开始下载。
`blob` 链接（网页里看文件的地址）会自动转成 `raw` 直接下载。

## 下载优化（比原站强的地方）

- **断点续传 / 多线程**：完整透传 `Range` / `If-Range` 请求头，IDM、aria2、迅雷等
  下载工具的多线程分片和断点续传都能正常工作，大文件下到一半断了能接着下
- **流式转发**：响应体不缓冲、直接透传，大文件不占内存，速度不被 Worker 拖慢
- **边缘缓存**：完整下载走 Cloudflare 边缘缓存（1 天），热门文件第二次打开秒下；
  Range 分片请求直通上游，保证每一片字节精确
- **自动重试 + 备用镜像**：上游返回 5xx 自动重试一次；还可配置
  `FALLBACK_PREFIXES` 备用镜像前缀，上游挂了自动切换兜底
- **文件名正确**：保留上游原始文件名，强制附件下载，不会出现下下来叫 `download` 的情况
- **安全**：只允许 `github.com`、`raw.githubusercontent.com`、`codeload.github.com`、
  `objects.githubusercontent.com` 等 GitHub 官方域名，其他一律拒绝，防被当成开放代理滥用

---

## 部署教程（零基础，全部免费）

全程不需要服务器、不需要花钱。准备两个免费账号：Cloudflare 和 DNSHE（免费域名）。

### 第 1 步：注册 Cloudflare 账号

1. 打开 [dash.cloudflare.com](https://dash.cloudflare.com)，点「注册」
2. 用邮箱注册（推荐 Gmail / Outlook / QQ 邮箱），去邮箱点验证链接
3. 登录后停在控制台首页即可，先不用添加任何站点

### 第 2 步：部署 Worker（二选一）

**方法 A：控制台粘贴（最简单，不用装任何软件）**

1. Cloudflare 控制台左侧点「Workers 和 Pages」→「创建」→「创建 Worker」
2. 名字随便起，比如 `gh-download`，点「部署」（先部署默认的 Hello World 没关系）
3. 部署完点「编辑代码」，把编辑器里的代码**全部删掉**
4. 打开本仓库的 [`src/worker.js`](src/worker.js)，复制全部内容，粘贴进去
5. 点右上角「部署」，等几秒显示成功
6. 页面上会给一个 `https://gh-download.你的子域.workers.dev` 地址，
   打开它能看到拼接框，就说明部署成功了

**方法 B：命令行部署（适合会用终端的人）**

```bash
git clone https://github.com/baibianCN/gh-download.git
cd gh-download
npm i -g wrangler
wrangler login     # 浏览器里点一下授权
wrangler deploy
```

> 注意：`*.workers.dev` 地址在国内经常打不开，所以一定要继续做第 3、4 步绑自己的域名。

### 第 3 步：去 DNSHE 领一个免费域名

[DNSHE](https://www.dnshe.com) 是免费发二级域名的平台，免实名、免信用卡。
后缀有 `de5.net`、`us.ci`、`cc.cd`、`ccwu.cc` 等，都可以托管到 Cloudflare。

1. 打开 [dnshe.com](https://www.dnshe.com)，右上角点「免费注册」，
   用谷歌 / 微软 / 腾讯 / 网易账号登录即可
2. 登录后左侧菜单点「免费域名」→「注册新域名」
3. 选后缀：优先 `de5.net`（短、验证最多），其次 `us.ci`、`cc.cd`
4. 填前缀，比如 `ghdl`，页面会实时提示有没有被占用；被占了就换一个
   （前缀只能用小写字母、数字、连字符，不要带 `www`）
5. 点提交注册，成功后域名出现在列表里，状态 `active`，有效期 1 年
6. 点这个域名的「管理域名」，确认里面有「DNS 服务器」选项卡和
   「修改 DNS 服务器」按钮——有，才能托管到 Cloudflare；没有就换个后缀重来

> 小提醒：注册和改 NS 时如果开了代理/科学上网工具，容易莫名报错，
> 这两步建议直连操作。

### 第 4 步：把免费域名托管到 Cloudflare

1. 回 Cloudflare 控制台，右上角「添加」→「连接域」（有的界面叫「添加站点」）
2. 输入你刚注册的**完整域名**，比如 `ghdl.de5.net`
   （千万别只填 `de5.net`，那是别人的根域，验证不过）
3. 点「继续」，计划选 **Free（免费）**
4. 一路点继续，最后页面会给你两条专属名称服务器（NS），形如：
   ```
   conrad.ns.cloudflare.com
   danica.ns.cloudflare.com
   ```
   把这两条记下来
5. 回 DNSHE 控制台 →「管理域名」→「DNS 服务器」选项卡 →「修改 DNS 服务器」
6. 把 Cloudflare 给的两条 NS 填进去，一条一行，**替换掉原来的**（不是追加），保存
7. 回 Cloudflare 点「立即检查名称服务器」，等状态从 `Pending` 变成 `Active`
   （通常几分钟，最长几小时）。变成 Active 就托管成功了，
   以后解析、证书、CDN 都在 Cloudflare 这边管，DNSHE 那边只管续期

### 第 5 步：把域名绑到 Worker

1. Cloudflare 控制台 →「Workers 和 Pages」→ 点你的 `gh-download` Worker
2. 点「设置」→「域和路由」→「添加」→「自定义域」
3. 输入你的域名，比如 `ghdl.de5.net`（也可以用子域名，如 `dl.ghdl.de5.net`），点添加
4. Cloudflare 会自动加好 DNS 记录并签发 HTTPS 证书，等一两分钟
5. 打开 `https://ghdl.de5.net`，看到拼接框就是全部完成了

### 第 6 步：验证一下

```bash
# 健康检查，应返回 ok
curl https://ghdl.de5.net/health

# 拼接下载一个真实文件试试（把域名换成你的）
curl -L -o test.zip https://ghdl.de5.net/https://github.com/owner/repo/releases/download/v1/file.zip
```

浏览器里直接打开拼接好的链接，能弹出下载、文件名正确，就成功了。

---

## 可选配置

**备用镜像兜底**：上游 GitHub 抽风时自动切换。Worker 设置 →「变量和机密」里
加一个变量 `FALLBACK_PREFIXES`，值填镜像前缀（多个用英文逗号隔开），例如：

```
https://mirror1.example/,https://mirror2.example/
```

**额度说明**：Cloudflare Workers 免费计划每天 10 万次请求（北京时间早上 8 点重置）。
一次下载 = 一次请求（多线程分片会多几次），个人用绰绰有余；
公益站流量大时注意别被刷爆，可以在 Cloudflare 里给 Worker 加速率限制规则。

**域名续期**：DNSHE 免费域名有效期 1 年，到期前 180 天内回 DNSHE 点
「免费续期」即可，费用 0。忘了续域名会被回收，记得提前续。

## 常见问题

- **打开 workers.dev 地址没反应**：正常，国内打不开，按第 3~5 步绑自己的域名
- **Cloudflare 添加站点时报错「不支持」**：这个后缀不能委派，换 `de5.net` / `us.ci` / `cc.cd` 重新注册
- **改完 NS 一直 Pending**：等一会儿再点检查；超过几小时还不行，
  回 DNSHE 确认两条 NS 填对了、没有多填空格
- **下载到一半断了**：用支持断点续传的下载工具（IDM / aria2 / 迅雷）重新打开同一链接即可接着下
- **提示「只支持 GitHub 下载链接拼接」**：链接格式不对，确认拼的是
  `releases/download`、`archive` 或 `raw` 这类下载链接，不是仓库主页

## 本地测试

```bash
npm test
```

## License

MIT
