# 第一个清单应用

在[快速开始](#guide/quick-start.md)的问候页上练习增删改查。浏览器刷新后仍能看到记录，重启服务后记录清空。无需数据库、模型或密钥。

## 交给编程助手

```text
只在新建的快速开始副本里操作。先确认首页问候可用、aiRuntime 已关闭、没有未保存改动，停止该副本的服务。按本页只替换两个文件。用浏览器新增“整理书架”，刷新后改成“整理桌面”，再删除。核对真实响应，检查空标题是否被拒绝，不关闭签名。
```

沿用 Node.js 22.12+、`@fsiaonma/elpis@3.1.0` 和 `server.js` 中的 `aiRuntime: false`。保留模块、入口、配置和 npm 脚本。这个单进程练习的列表由所有访问者共享，只适合本机合成数据。上线前要补身份认证、逐条授权、持久化和并发控制。

## 让服务保存清单

替换 `app/modules/hello/hello.controller.ts`。保留类名便于模块继续引用。服务端分配 ID，修改与删除使用同一 ID。

```ts
import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';

@Controller('api/notes')
export class HelloController extends BaseController {
  private notes = new Map<string, string>();
  private next = 1;

  @Get()
  list() {
    return this.success(Array.from(this.notes, ([id, title]) => ({ id, title })));
  }

  @Post()
  add(@Body('title') title: unknown) {
    return this.save(String(this.next++), title);
  }

  @Put(':id')
  edit(@Param('id') id: string, @Body('title') title: unknown) {
    if (!this.notes.has(id)) return this.fail('记录不存在', 40401);
    return this.save(id, title);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    if (!this.notes.delete(id)) return this.fail('记录不存在', 40401);
    return this.list();
  }

  private save(id: string, value: unknown) {
    const title = typeof value === 'string' ? value.trim() : '';
    if (!title || title.length > 60) return this.fail('请输入 1 至 60 个字符', 442);
    this.notes.set(id, title);
    return this.list();
  }
}
```

## 让页面使用服务端结果

替换 `app/pages/project-list/project-list.vue`。只有请求成功才替换列表，失败时保留输入，便于修正。用 Vue 文本插值显示标题。

```vue
<script setup>
import { onMounted, ref } from 'vue';
import $curl from '$elpisCurl';

const notes = ref([]);
const draft = ref('');
const editing = ref('');
const busy = ref(false);
const message = ref('');

async function send(method, id = '') {
  if (busy.value) return;
  busy.value = true;
  try {
    const result = await $curl({
      method, url: '/api/notes' + (id ? '/' + id : ''),
      data: ['post', 'put'].includes(method) ? { title: draft.value } : {},
    });
    if (!result.success) {
      message.value = result.message || '请求失败，请重试';
      return;
    }
    notes.value = result.data;
    message.value = '共 ' + notes.value.length + ' 条';
    draft.value = editing.value = '';
  } finally {
    busy.value = false;
  }
}

onMounted(() => send('get'));
</script>

<template>
  <main>
    <h1>我的清单</h1>
    <form @submit.prevent="send(editing ? 'put' : 'post', editing)">
      <input aria-label="标题" v-model="draft" :disabled="busy" maxlength="60">
      <button :disabled="busy">{{ editing ? '保存' : '新增' }}</button>
      <button v-if="editing" type="button" :disabled="busy"
        @click="draft = editing = ''">取消</button>
    </form>
    <p role="status">{{ message }}</p>
    <ul>
      <li v-for="note in notes" :key="note.id">
        {{ note.title }}
        <button :disabled="busy" @click="editing = note.id; draft = note.title">修改</button>
        <button :disabled="busy" @click="send('delete', note.id)">删除</button>
      </li>
    </ul>
  </main>
</template>

<style scoped>
main { max-width: 34rem; margin: 6vh auto; padding: 1rem; overflow-wrap: anywhere; }
button, input { padding: .5rem; margin: .25rem; }
</style>
```

## 从空列表到删除

在应用目录运行生产构建，再启动服务。

```sh
npm run build:prod
npm run prod
```

打开 `http://127.0.0.1:8080/`，用开发者工具的网络面板逐项比对。

| 操作 | 请求与结果 |
| --- | --- |
| 打开页面 | `GET /api/notes` 返回空列表，页面显示“共 0 条” |
| 输入空格并新增 | `POST` 返回业务码 442，列表仍空。改为“整理书架”后重试 |
| 新增成功再刷新 | `POST` 和随后的 `GET` 返回相同 ID，只有一条记录 |
| 点击修改，改成“整理桌面”并保存 | `PUT /api/notes/:id` 保留 ID，只更新标题 |
| 删除并刷新 | `DELETE /api/notes/:id` 和 `GET` 都返回空列表 |

收到 445 先检查是否通过 [$curl](#frontend/curl.md) 发请求。提示不存在时刷新确认服务是否重启。最后按 Ctrl+C 停止服务。要撤销练习，恢复快速开始的两个文件并重新构建。
