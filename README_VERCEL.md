# Pathwise Vercel 部署说明

这个版本适合部署到 Vercel。网页是静态页面，右下角 AI 对话框通过 `api/chat.js` 调用火山引擎方舟。

## 环境变量

在 Vercel 的 Environment Variables 里添加：

```text
ARK_API_KEY=你的火山引擎方舟 API Key
ARK_MODEL=deepseek-v3-2-251201
ARK_RESPONSES_API_URL=https://ark.cn-beijing.volces.com/api/v3/responses
```

这个版本使用火山方舟的 Responses API，并开启 `web_search` 工具。  
如果你在火山方舟控制台创建的是专属接入点，也可以把 `ARK_MODEL` 改成你的接入点 ID，例如：

```text
ep-xxxxxxxxxxxxxxxx
```

部署前请确认这个模型或接入点已经在火山方舟控制台开通，否则接口会返回模型不可用。

## 部署设置

```text
Framework Preset: Other
Build Command: 留空
Output Directory: 留空
Install Command: 留空或默认
Root Directory: ./
```

仓库最外层必须直接包含：

```text
index.html
stage-01.html
stage-10.html
styles.css
app.js
chat-widget.js
holland-data.js
vercel.json
api/
assets/
```

不要把这些文件再套进一个总文件夹。

## 修改环境变量后

每次修改环境变量后，都需要重新部署：

```text
Project → Deployments → Redeploy
```
