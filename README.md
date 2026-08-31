# WeChat Like Workbench Skill

![点赞工作台界面](assets/preview.png)

一个可开源、可复用的 Codex Skill：生成和维护本地 Chrome / Edge 扩展，把复制出来的微信或其他聊天记录解析成待审核的点赞、投票、助力链接队列。

## 能做什么

- 从粘贴的聊天文字中提取链接和上下文。
- 识别明确的点赞、投票、助力请求，去重后进入审核队列。
- 用户确认并点击“开始”后，逐个打开链接并尝试处理支持的页面。
- 对未知、登录失效、验证码或无法确认结果的页面，标记为手动处理。
- 附带本地 Demo、解析器测试、扩展校验、脚手架和可重复打包脚本。

## 边界

它不会直接读取或控制微信客户端，不上传聊天内容，不导出 Cookie 或 Token，也不会绕过验证码、反爬或网站限制。它不是“全网万能点赞器”：真实网站需要逐站适配，并遵守网站规则和账号权限。

## 安装方式一：作为 Codex Skill 使用

适合希望让 Codex 帮你生成、改造、测试或打包扩展的人。

### 第 1 步：下载 Skill

```bash
git clone https://github.com/yuling170916/wechat-like-workbench.git ~/.codex/skills/wechat-like-workbench
```

如果下载的是 ZIP，解压后把整个 `wechat-like-workbench` 文件夹放到：

```text
~/.codex/skills/wechat-like-workbench
```

### 第 2 步：重新打开 Codex

让 Codex 重新读取本地 Skills。

### 第 3 步：调用 Skill

```text
使用 $wechat-like-workbench 给我生成一个可安装的 Chrome 扩展。
```

还可以这样说：

```text
使用 $wechat-like-workbench 把界面改成暖色，并添加 example.com 的点赞适配器。
```

```text
使用 $wechat-like-workbench 检查这个扩展，然后生成发布 ZIP。
```

## 安装方式二：直接安装附带的 Chrome 扩展

适合只想先体验现成版本的人，不需要先运行 Codex。

### 第 1 步：下载仓库

下载并解压本仓库，找到：

```text
assets/chrome-extension
```

### 第 2 步：加载扩展

1. 在 Chrome 地址栏输入 `chrome://extensions`。
2. 打开右上角“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择 `assets/chrome-extension` 文件夹。
5. 建议把扩展固定到浏览器工具栏。

Edge 用户可在 `edge://extensions` 中使用相同步骤。

## 怎么使用

1. 在微信中复制一段包含聊天文字和链接的聊天记录。
2. 打开扩展的“点赞工作台”。
3. 把聊天记录粘贴到输入框，点击解析。
4. 检查识别出的点赞、投票或助力任务；删除不想处理的项目。
5. 点击“开始”，按提示授予对应网站的临时访问权限。
6. 扩展会逐个打开链接，记录成功、已完成、需手动处理或失败状态。
7. 遇到登录、验证码或无法确认结果的页面时，扩展会停止自动处理并提示手动完成。

建议先打开扩展附带的 `demo.html` 测试流程，再连接真实网站适配器。对外部网站执行点赞属于账号操作，请在启动前检查队列并遵守网站规则。

## 从模板生成一份自己的扩展

```bash
python3 scripts/scaffold_extension.py ./my-like-extension --with-dev-files
```

生成后按照上面的 Chrome 加载步骤，选择 `my-like-extension` 目录。

## 验证与打包

```bash
node scripts/validate_extension.mjs assets/chrome-extension
npm test --prefix assets/chrome-extension
python3 scripts/package_extension.py assets/chrome-extension ./wechat-like-extension.zip
```

## 仓库结构

```text
wechat-like-workbench/
├── SKILL.md
├── agents/openai.yaml
├── assets/
│   ├── chrome-extension/
│   └── preview.png
├── references/
│   ├── architecture.md
│   └── release-checklist.md
├── scripts/
│   ├── scaffold_extension.py
│   ├── package_extension.py
│   └── validate_extension.mjs
└── .github/workflows/validate.yml
```

## 安全原则

- 聊天内容默认只在本地浏览器中处理。
- 安装时不申请全网访问权；执行具体链接时再申请对应来源权限。
- 用户必须先审核队列，再明确启动。
- 只把“可见状态已发生预期变化”视为成功。
- 自动化不确定时停止，并交给用户手动完成。

## License

[MIT](LICENSE)
