# 快速开始

从空目录做一个会打招呼的页面。打开首页会看到 **Hello, Elpis**。把名字改成 `Mina`，点击「打招呼」，页面会显示接口返回的 **Hello, Mina**。这条路径用到 Vue、Vite 和 NestJS，无需模型密钥、数据库或 Docker。

给编程助手的第一条需求可以写成「请使用 Elpis（@fsiaonma/elpis）从空目录创建一个问候页面并验证签名请求」。按[创建传统应用的两轮对话](#guide/collaboration.md#创建传统应用)，先核对目录、安装命令和端口，确认后再让它创建应用并用浏览器验收。

## 1. 安装框架

先用 `npm view @fsiaonma/elpis name version repository.url homepage` 核对[官方仓库](https://github.com/fsiaonma/elpis)和[官网](https://fsiaonma.github.io/elpis/)。包名含组织前缀，搜索同名结果时以来源为准。已有应用先读 `package-lock.json`，核对来源与完整性。来源不符先停止，恢复已核准的锁文件并用 `npm ci` 回装。版本号相同的本地预览归档也要单独核对。

核对正式归档时，运行 `npm view @fsiaonma/elpis@3.1.0 dist.integrity`。将结果与 [v3.1.0 的归档摘要](https://github.com/fsiaonma/elpis/releases/tag/v3.1.0) 和应用锁核对。仅在回退到 3.0.0 时使用旧值 `sha512-NhUyRGwgxxNjacjYIQH9z+yP+zODzCkn1PReWbopBBJdcNjjNwlu9ZdAAY+CK8jCPxHSY+dIcbQSvOHqaGV8iw==`。与锁文件的 integrity 不一致时停止，先查明来源。正式版安装后可在空应用根目录将 `node_modules/@fsiaonma/elpis/examples/stock` 复制到未占用的 `stock` 目录，在其中运行 `node check.js` 和 `node agent.js`。应看到 `stock.read OK` 和 `answer-mismatch -> passed`。3.1.0 还提供[起步模板和交接说明](https://fsiaonma.github.io/elpis/#guide/codex-3.1.md)。

准备 Node.js 22.12.0 或以上版本和 npm 9 或以上版本。以下命令和 npm 脚本使用 macOS、Linux 或 WSL 的 shell。从 npm 安装 [Elpis 3.1.0](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.1.0) 和开发工具，无需下载框架仓库。

```bash
mkdir my-app && cd my-app
npm init -y
npm install --save-exact @fsiaonma/elpis@3.1.0
npm install -D typescript@6 @types/node@22 @types/express@5 nodemon
mkdir -p app/modules/hello app/pages/project-list config
touch config/config.default.js config/config.local.js config/config.prod.js
```

## 2. 最小目录

接下来的路径都相对于 `my-app/`。上一步已建好空配置文件，沿用框架默认配置。接下来写 7 个文件，再更新 npm 已生成的 `package.json`。不用手写生成目录 `dist/` 或 `app/public/dist/`。

```text
my-app/
├── app/
│   ├── modules/hello/
│   │   ├── hello.module.ts
│   │   └── hello.controller.ts
│   └── pages/project-list/
│       ├── entry.project-list.js
│       └── project-list.vue
├── config/                 # 已创建，先留空
├── server.js
├── build.js
├── tsconfig.json
└── package.json
```

## 3. 入口文件

`server.js`

```js
const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
  aiRuntime: false,
});
```

这里关闭应用内的 AI 运行时。编程助手仍可开发这个项目。`homePage` 指向第 6 步创建的页面。

`build.js`

```js
const { frontendBuild } = require('@fsiaonma/elpis');

frontendBuild(process.env._ENV);
```

## 4. TypeScript 配置

`tsconfig.json` 将 `app/modules` 下的 TypeScript 编译到框架会扫描的 `dist/modules`。页面交给 Vite 构建。

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2021",
    "lib": ["ES2021"],
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "outDir": "./dist",
    "rootDir": "./app",
    "strictNullChecks": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "moduleResolution": "node",
    "ignoreDeprecations": "6.0",
    "types": ["node"]
  },
  "include": [
    "app/**/*.ts",
    "node_modules/@fsiaonma/elpis/app/types/express.d.ts"
  ]
}
```

## 5. scripts

将下面的 `scripts` 合并到 `package.json` 顶层。只替换原有的 `scripts` 字段，保留 `dependencies`、`devDependencies` 和其他字段。

```json
{
  "scripts": {
    "build:modules": "tsc -p tsconfig.json",
    "dev": "_ENV=local nodemon --watch app --ext ts --exec 'npm run build:modules && node' server.js",
    "build:dev": "_ENV='local' node ./build.js",
    "build:prod": "_ENV='production' node ./build.js",
    "prod": "npm run build:modules && _ENV='production' node ./server.js"
  }
}
```

## 6. 写第一个接口

`app/modules/hello/hello.module.ts`

```ts
import { Module } from '@nestjs/common';
import { HelloController } from './hello.controller';

@Module({ controllers: [HelloController] })
export class HelloModule {}
```

`app/modules/hello/hello.controller.ts`

```ts
import { Controller, Get, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';

@Controller('api/hello')
export class HelloController extends BaseController {
  @Get()
  hello(@Query('name') name = 'Elpis') {
    return this.success({ text: `Hello, ${name}` });
  }
}
```

### 创建第一个页面

`/view/project-list` 由文件名 `entry.project-list.js` 决定。框架内置 `dashboard`，这个首页需要应用自己提供。下面两个文件都要在启动 Vite 前保存。

`app/pages/project-list/entry.project-list.js`

```js
import boot from '$elpisBoot';
import ProjectList from './project-list.vue';

boot(ProjectList);
```

`app/pages/project-list/project-list.vue`

```vue
<script setup>
import { onMounted, ref } from 'vue';
import $curl from '$elpisCurl';

const name = ref('Elpis');
const message = ref('');
const busy = ref(false);

async function greet() {
  if (busy.value) return;
  busy.value = true;
  message.value = '正在请求…';
  try {
    const result = await $curl({
      method: 'get',
      url: '/api/hello',
      query: { name: name.value },
    });
    message.value = result.success
      ? result.data.text
      : `请求失败（${result.code ?? '网络错误'}），请重试`;
  } finally {
    busy.value = false;
  }
}

onMounted(greet);
</script>

<template>
  <main>
    <code>GET /api/hello</code>
    <h1 aria-live="polite">{{ message }}</h1>
    <form @submit.prevent="greet">
      <label>名字 <input v-model.trim="name" :disabled="busy" required /></label>
      <button :disabled="busy || !name">打招呼</button>
    </form>
  </main>
</template>

<style scoped>
main { max-width: 26rem; margin: 12vh auto; padding: 1.5rem; font-family: system-ui, sans-serif; }
code { color: #60a5fa; }
h1 { margin: .6rem 0 1.5rem; overflow-wrap: anywhere; }
form { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; }
input, button { font: inherit; padding: .6rem; border: 1px solid #94a3b8; border-radius: .5rem; }
button { color: white; background: #2454cf; border-color: #2454cf; cursor: pointer; }
</style>
```

[`$curl`](#frontend/curl.md) 自动添加签名。页面用 `result.success` 判断请求是否成功，问候来自 `result.data.text`。

## 7. 启动

在 `my-app/` 打开两个终端。先确认 8080 和 9002 端口可用。

**终端 1** 启动 Vite。等看到 `http://127.0.0.1:9002` 后保持运行。这个端口提供开发资源。

```bash
npm run build:dev
```

**终端 2** 编译模块并启动服务。等服务开始监听 8080。

```bash
npm run dev
```

### 验证结果

1. 打开 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。浏览器跳转到 `/view/project-list`，显示 **Hello, Elpis**。
2. 在开发者工具中打开「网络」，将名字改成 `Mina`，点击「打招呼」。找到 `GET /api/hello?name=Mina`，确认响应中 `success` 为 `true`、`data.text` 为 `Hello, Mina`，与页面一致。
3. 在新标签页直接打开 `http://127.0.0.1:8080/api/hello?name=Mina`。这个请求没有签名，预期 HTTP 200，正文中 `success` 为 `false`、`code` 为 `445`。回到页面再提交即可正常访问。保留签名校验，不要将此接口加入白名单。

结束时在两个终端分别按 `Ctrl+C`。

### 如果没看到问候

| 现象 | 先检查什么 |
| --- | --- |
| 首页返回 500，提示找不到模板 | 核对入口文件名和 `homePage`。新增入口后重启终端 1，确认生成 `app/public/dist/entry.project-list.tpl`。 |
| 页面空白或资源请求失败 | 终端 1 必须保持运行。确认 9002 端口未被占用，浏览器访问的是 8080。 |
| 点击按钮仍然显示 445 | 检查页面是否使用 `$curl`、请求是否携带 `s_t` 与 `s_sign`、本机时钟是否正确。无需把签名值贴到日志或对话里。 |
| 找不到接口 | 检查终端 2 是否编译成功，`dist/modules/hello/hello.module.js` 是否存在，确认两个终端都在 `my-app/`。 |

## 下一步

- 了解[项目结构](#guide/structure.md)、[页面入口](#frontend/entry.md)或用 [schema-view](#frontend/schema-view.md) 创建管理页。
- 接入[应用内 Agent](#ai/overview.md) 时，移除 `aiRuntime: false` 并重启服务。已有系统可先看[业务规则](#guide/context.md)与[调用影响](#guide/repomap.md)。
- [开发与部署](#guide/dev-deploy.md)说明生产构建和本地联调。只有构建框架源码时才建议使用 22.22.3 起的 Node 22.x 或 24.15.0 起的 Node 24.x。
- 从 2.2 迁移先读[升级与回退](#guide/upgrade-3.0.md)。只想体验免密钥示例可从[实践指南](#guide/ai-maintenance.md)开始。
