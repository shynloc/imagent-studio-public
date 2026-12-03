# Imagent Studio

![Imagent Studio：提示词笔记、灵感收藏与 AI 创作工作台](docs/readme/hero.svg)

[![Release](https://img.shields.io/github/v/release/shynloc/imagent-studio-public?style=flat-square&label=RELEASE)](https://github.com/shynloc/imagent-studio-public/releases) [![CI](https://img.shields.io/github/actions/workflow/status/shynloc/imagent-studio-public/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/shynloc/imagent-studio-public/actions/workflows/ci.yml) [![Docker](https://img.shields.io/badge/Docker-自托管-176B80?style=flat-square)](#quick-start) [![Chrome](https://img.shields.io/badge/Chrome-网页采集-3D6952?style=flat-square)](#chrome-extension) [![Rights](https://img.shields.io/badge/Rights-All_rights_reserved-694239?style=flat-square)](LICENSE)

**存下提示词，读懂喜欢的画面，再把它们变成下一件作品。** Imagent Studio 是可以运行在自己电脑或服务器上的创作工作室。三个板块共享同一个账户和素材库，不需要 WordPress、外部图床或作者提供的账号。只做笔记和整理图片，不需要模型密钥。

[本地启动](#local) · [服务器部署](#server) · [连接 Agent（MCP）](#mcp) · [交给 AI 部署](#ai-deploy) · [下载 Chrome 扩展](#chrome-extension)

| 想做什么 | 去哪里 | 带走什么 |
| --- | --- | --- |
| 找回上次那张图究竟是怎么生成的 | [提示词笔记 · Prompt Notebook](#notebook) | 可搜索、可复用、可分享的提示词笔记 |
| 弄清自己为什么总是收藏某类画面 | [灵感 Bento · Inspiration Bento](#bento) | 色卡、风格提示词和可导出的个人美学档案 |
| 让同一个角色出现在不同场景，比较哪版更好 | [创作工坊 · Creative Workshop](#workshop) | 角色参考图、生成结果和可再次使用的创作记录 |

<a id="notebook"></a>

## 01 / 提示词笔记 · Prompt Notebook

一条笔记不只是一段文字。把正向和负面提示词、生成效果图、来源、标签、项目与关联模特放在一起，日后搜索某个标签，就能对照图片找到当时用的写法。

- **记录与查找：** 多图卡片、全图预览、全文检索、标签集合、项目、归档与回收站。桌面作品库可调整每行卡片数量；手机自动适配。仪表盘可以按标签进入笔记集合。
- **写作与复用：** 从变量模板开始，点击百科词汇插入正文，或让 AI 从长提示词提取候选词组，自己决定收录哪些。AI 优化先给出建议，确认前不会覆盖原文；还可查看版本历史。
- **采集与分享：** 用 Chrome 在原网页选中文字，核对配图后保存。单篇笔记可创建 7 天只读链接，在分享管理中查看有效期、续期或立即关闭。

<a id="bento"></a>

## 02 / 灵感 Bento · Inspiration Bento

遇到一张喜欢的海报，可以上传图片，也可以从自己的笔记或画室作品收进 Bento。打开色卡，记下「我喜欢边缘的暖光」这样的个人观察，再决定哪些东西值得在下次创作里保留。

| 视图 | 用法 |
| --- | --- |
| **灵感收藏** | 浏览所有灵感卡、原图色卡和个人记忆。AI 分析可拆出艺术风格、美学解读、负面提示词，以及两种不同的提示词。**原图提示词**尽量还原观察到的画面，但不保证像素级复刻；**风格提示词**保留画风、媒介和用光，允许替换主体。 |
| **收藏集** | 按主题整理作品。每个集子是一册横放的书脊，可调整书架列数。 |
| **美学 DNA** | 沿共享的美学标签探索作品关系。拖动作品节点、观察霓虹连线，也可以暂停动态墨池。尚无收藏时，选择「先探索示例星图」即可体验。 |
| **美学档案** | 主动发起分析，区分实际色卡数据与 AI 推断的偏好。可编辑报告署名、头像和社媒链接；导出 PNG、PDF、HTML，或把创作指令交给 AI。 |
| **灵感影院** | 以 Cover Flow 浏览藏品，向前、向后或随机切换；支持全屏和 Esc 退出。 |

<a id="workshop"></a>

## 03 / 创作工坊 · Creative Workshop

工坊专指两个入口：**AI 模特**和 **AI 画室**。在默认桌面导航里，它们位于「灵感与创作」分组；Creative Workshop 是两个工具的统称，不是另一个要安装的应用。

| 工具 | 可以做什么 |
| --- | --- |
| **AI 模特 · AI Model** | 给角色起名、记录设定与用途，管理封面、主图和多张备用图。在画室预览并选择本次参考图；在角色档案中回看与它绑定的提示词作品。 |
| **AI 画室 · AI ImageHub** | 文生图、参考图编辑、图片反推、提示词优化。比例、输出分辨率、质量、格式及蒙版编辑按所选模型能力显示，不承诺所有模型都支持 4K 或局部编辑。后台队列可在离开页面后继续运行；结果可直接下载、保存为笔记或收进 Bento。 |

**试一条完整路径：** 在 Bento 选一张作品 → 将**风格提示词**带入画室 → 换一个主体或选择 AI 模特参考图 → 主动点击生成 → 将满意的结果保存为笔记。带入提示词只是创建草稿，不会自动发起付费请求。

![自托管工作室的数据流：浏览器与扩展、实例、可选图床与模型服务](docs/readme/workflow.svg)

<a id="quick-start"></a>

## 安装与第一次使用

<a id="local"></a>

### 在自己的电脑运行

先启动 Docker Desktop（Windows / macOS），或安装 Docker Engine 和 Compose v2（Linux）。下载并解压源码，或克隆仓库：

```sh
git clone https://github.com/shynloc/imagent-studio-public.git
cd imagent-studio-public
```

| 系统 | 在仓库根目录运行 |
| --- | --- |
| Windows PowerShell | `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1` |
| macOS / Linux | `sh ./scripts/start-local.sh` |

浏览器打开 **`http://127.0.0.1:5488`**，注册后即可保存笔记。本地脚本只监听本机，首次生成私密配置，后续启动复用原密钥和数据卷。无需域名、SMTP 或宿主机 Node.js。不要将本地免邮件验证模式直接暴露到公网。

<a id="server"></a>

### 部署到自己的服务器

多人或跨设备使用，请选 **Linux + Docker Compose v2 + 自有 HTTPS 域名 + 可投递的 SMTP**。完整步骤、可复制的命令和反代设置见 **[服务器安装手册](docs/installation.md#server-requirements)**。

1. 克隆仓库；从 `deploy/.env.production.example` 创建仓库外的私密配置。分别生成数据库密码、认证密钥和凭据加密密钥，不能三项复用。
2. 配置 `APP_URL`、SMTP、反向代理与 HTTPS。数据库、Redis 和应用内部端口不直接对公网开放。
3. 指定已有配置运行 `scripts/deploy-production.sh`，检查 `/health/live`、`/health/ready`。再实际完成注册邮件验证、登录和保存笔记；健康检查不能代替邮件验收。
4. 升级已有实例时**保留原配置、Compose 项目名和卷名**。产品更名不是创建新数据库的理由。备份数据库、媒体卷和凭据密钥，并按[备份与恢复指南](docs/backup-and-restore.md)验证可恢复性。不要执行 `docker compose down -v` 或清理持久化卷。

### 登录后需要配置什么？

- **只做笔记：** 直接使用。图片默认可以存到实例自己的持久化媒体卷；已有 Picbed 兼容服务，可在「设置 → 图床设置」切换。[图片存储说明](docs/storage-providers.md)
- **使用 AI：** 在「设置 → AI 助手」保存供应商地址、模型 ID 和密钥，再分别指定提示词优化、图片反推和图片生成的模型。多个用途可以选不同服务。发送分析或生成请求时，所选内容会交给相应供应商，可能产生费用。[配置与支持边界](docs/configuration.md)
- **分享与隐私：** 正式笔记存在自己实例的 PostgreSQL，不是浏览器缓存。公开分享和导出前，核对是否包含原图、署名或社媒信息；私人 API 密钥不应粘贴到笔记、Issue 或 AI 对话中。

<a id="chrome-extension"></a>

### Chrome 网页采集

**[下载最新版扩展 ZIP](https://github.com/shynloc/imagent-studio-public/releases/latest/download/prompt-notebook-chrome.zip)**（免商店安装）。

1. 解压到固定文件夹，进入 `chrome://extensions`，开启「开发者模式」，选择「加载已解压的扩展程序」，选中包含 `manifest.json` 的目录。
2. 输入并验证**自己的实例地址**，登录并批准设备授权。扩展不内置作者站点。
3. 在网页上选中文字，右键「保存到提示词笔记本中」，或按 `Alt + Shift + P`。核对标题、正文、标签和可选图片，再点保存。

<a id="mcp"></a>

## Agent 连接 · Imagent Studio MCP

不用让助手登录网页，也不用交出模型密钥：在 **设置 → Agent 连接 · MCP** 为每个助手单独创建连接。默认只读；「导入图片并保存笔记」和可能付费的「使用画室额度」需要另外勾选。可以分别限制每次张数和每 24 小时任务数，查看最近使用时间，或立即断开。

1. **选地址。** 复制设置页按 `APP_URL` 生成的地址。本机 Docker 默认是 `http://127.0.0.1:5488/mcp`；服务器是 `https://你的域名/mcp`。使用 **Streamable HTTP**，不需要额外的 MCP 容器或端口。云端 Agent 不能访问你电脑的 localhost；不要直接把本地免邮件验证模式暴露到公网。
2. **选连接方式。** 支持请求头的客户端可选择独立令牌，复制设置卡生成的配置。令牌仅显示一次，有效期 90 天；优先存入客户端的密钥管理或环境变量，不要贴到聊天或提交到仓库。支持预登记 OAuth 客户端的助手可改选「浏览器授权」：粘贴它提供的精确回调地址，再把连接地址和生成的 Client ID 填回助手，使用 PKCE S256，在浏览器登录并批准。不使用 client secret；不支持动态注册或仅支持 stdio 的客户端不能只粘贴 URL 直连。
3. **验证连接。** 先说“在 Imagent 里找标签为蓝晒的提示词和灵感”。只读连接不会列出保存和生图工具。不同客户端的配置格式不同；如果界面分字段填写，地址填 URL，令牌放在 `Authorization: Bearer <令牌>` 请求头，不要放进 URL。

| 想做什么 | 可以这样对助手说 |
| --- | --- |
| 搜索或看图 | “在提示词和灵感里找蓝晒主题；打开第二条，给我看参考图。” |
| 图文存档 | “把这张图和你刚才反推的提示词一起存为提示词笔记，加上蓝晒标签。” |
| 保存灵感 | “把图片、风格解读和风格提示词存入灵感 Bento 的印刷收藏集。” |
| 调用画室 | “先查我的画室模型支持哪些尺寸，用刚收藏的图作参考，生成一张横版海报。生成后把实际提示词和成图另存为笔记。” |

附件需要客户端能传递图片数据，或提供可访问的 HTTPS 图片直链（JPEG、PNG、WebP，每张最多 10 MiB）；本机文件路径不是上传。库内图片可以直接引用。使用画室前，先在「模型服务」指定生图模型并启动部署自带的 worker。生成是异步任务，可以稍后查进度；保存和生成重试请沿用同一请求编号，避免生成副本。

<a id="ai-deploy"></a>

## 可交给 AI 助手的部署提示词

复制下面这段，把方括号换成你的场景。**只填部署目标，不填任何真实密钥。**

```text
请协助部署 Imagent Studio。仓库：https://github.com/shynloc/imagent-studio-public
目标：[仅本机使用 / Linux 服务器 + 自有 HTTPS 域名]。先读 README.md 和 docs/installation.md。
先确认系统、Docker Compose v2、磁盘、端口和是否已有实例，列出将执行的步骤。
本机用仓库对应系统的 start-local 脚本，只绑定回环地址。公网用 production 配置、
HTTPS 与可投递 SMTP；数据库和 Redis 不开放公网。请让我在本地私下填写所需凭据。
遇到已有实例，先验证备份，保留环境文件、加密密钥、Compose 项目名和数据卷；
不要覆盖已有密钥、删卷或重置数据库。不要代我调用付费模型。
完成后报告访问地址、版本、容器健康和就绪接口结果，以及我还需手动验证的步骤：
注册登录、保存与重开笔记、图片上传、可选模型连接。不要输出任何密钥。
```

## 版权与反馈

**© 2026 Imagent Studio contributors. All rights reserved.** 允许按文档安装、自托管、运行和备份自己的实例；其他权利保留。这不是对新版授予 MIT 许可。历史 MIT 代码与第三方组件仍遵循原条款，详见 [LICENSE](LICENSE) 与[保留的 MIT 声明](notices/legacy-MIT.txt)。

[版本与下载](https://github.com/shynloc/imagent-studio-public/releases) · [反馈使用问题](https://github.com/shynloc/imagent-studio-public/issues) · [安全问题报告](SECURITY.md)
