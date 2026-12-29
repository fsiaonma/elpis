# 开发与部署

## 本地开发

先按[快速开始](#guide/quick-start.md)创建入口和 npm 脚本。在应用根目录打开两个终端。

终端 1 启动前端开发服务。看到 `http://127.0.0.1:9002` 后保持运行。

```bash
npm run build:dev
```

终端 2 编译模块并启动服务。使用默认端口时，从 `http://127.0.0.1:8080/` 访问应用。

```bash
npm run dev
```

开发模式下，框架会为每个 `entry.<page>.js` 在业务仓库的 `app/public/dist/` 写入 `entry.<page>.tpl`，模板里的脚本指向 Vite dev server，因此改页面代码无需重启服务。

快速开始的 `npm run dev` 使用 `nodemon` 监听 `app/` 下的 TypeScript 源码。首次启动和之后每次源码变更时，先用 `npm run build:modules` 编译，再以 `_ENV=local` 启动 `server.js`。编译失败时修正源码并保存，等服务重新监听 8080 后再刷新。不要再开一份 `tsc -w` 监听同一批文件。

## 联调框架源码

只使用 npm 正式包时跳过本节。需要修改框架源码时，先在框架目录装好依赖。使用 `npm link` 时，应用与框架需共用同一份 Nest 和校验库，避免装饰器元数据不互通。假设两者位于同一级目录，在应用的 `tsconfig.json` 中合并以下配置。

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@nestjs/common": ["../elpis/node_modules/@nestjs/common"],
      "@nestjs/core": ["../elpis/node_modules/@nestjs/core"],
      "@nestjs/platform-express": ["../elpis/node_modules/@nestjs/platform-express"],
      "class-validator": ["../elpis/node_modules/class-validator"],
      "class-transformer": ["../elpis/node_modules/class-transformer"]
    }
  }
}
```

```bash
# elpis 框架
npm run build:watch      # nest build --watch
npm link

# 业务仓库
npm link @fsiaonma/elpis
npm run dev
```

取消联调：

```bash
npm unlink @fsiaonma/elpis && npm install
```

## 生产构建与启动

```bash
npm run build:prod       # 前端生产构建，模板写入 app/public/dist，静态资源以 /dist/prod/ 为前缀
npm run prod             # 编译业务 TS 后以 _ENV=production 启动
```

生产构建失败时，`build.js` 会输出错误并以非零状态退出。部署脚本应检查退出码，构建失败时停止部署，避免沿用旧模板。

`_ENV=production` 时：

- 读取 `config/config.prod.js`
- 日志由 log4js 输出到控制台与 `./logs/application.log`（按天切分）
- 未捕获异常统一返回 `50000 网络异常 请稍后重试`

## 预发环境

```bash
_ENV='beta' PORT=8081 node ./server.js
```

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 首页 500，提示找不到页面模板 | 未创建匹配的入口或尚未构建 | `/view/project-list` 对应 `entry.project-list.js`。新增入口后重启 `npm run build:dev`，检查 `app/public/dist/entry.project-list.tpl` |
| 页面空白，9002 无法连接 | 开发资源未加载 | 保持前端服务运行，排查端口占用，从 8080 访问页面 |
| HTTP 200，正文 `success: false`、`code: 445` | 签名缺失、错误或时间戳过期 | 从页面使用 [`$curl`](#frontend/curl.md)，检查签名头和本机时钟。地址栏直接访问接口会缺少签名 |
| 接口返回 `446` | `/api/proj/*` 缺少 `proj_key` 头 | 页面 URL 带上 `proj_key`，或手动传 header |
| 新模块不生效 | 文件名不是 `*.module.ts` 或类名不以 `Module` 结尾 | 按约定命名并重新编译 |
| 装饰器 / DTO 校验不生效 | `npm link` 后 Nest 包有两份 | 配置 `tsconfig.paths` 指向框架那一份 |
| Agent 报 `apiKey` 错误 | 使用了占位值 `xxxx` | 在配置中填入真实 key |
