# 表格与 Agent 回放

下面两段交互使用合成数据，只在浏览器本地展示。可以切换表格配置或重播步骤。需要真实的接口请求时，按[快速开始](#guide/quick-start.md)运行应用。

## 配置如何影响表格

切换搜索栏、价格列或状态列，观察商品列表。这里的查询和编辑只是布局示意，实际读写需要应用提供接口和权限检查。

<div class="demo-box"><div class="demo-body" id="schema-demo-body"></div></div>

查看 [Schema 页面](#frontend/schema-view.md)、[表格参数](#frontend/schema-table.md)和[表单校验](#frontend/schema-form.md)。

## Agent 如何调用工具

这个订单查询示例演示服务端如何规划、调用工具和生成回答。步骤与耗时只用于说明顺序。真实运行需自行配置模型和工具，按受信身份授权。浏览器通过 SSE 只能看到公开摘要和获准展示的回答。

<div class="demo-box"><div class="demo-body"><button type="button" id="replay-trace" class="replay-btn">重播步骤</button><div id="agent-demo-body"></div></div></div>

查看 [Agent 运行循环](#ai/overview.md)、[SSE 的连接与终态](#ai/api.md#连接与终态)和[运行记录](#guide/observe.md)。要用固定模型在本机核对成功、拒绝和答错，试试[库存示例](#guide/ai-maintenance.md)。
