# 业务能力 · Capability

**一项业务能力描述应用可以为谁做什么、允许返回什么、怎样算做对。** 在 Elpis 中，Capability 用一个稳定的 ID 把这些约定和代码、测试关联起来。改动接口时，编程助手可以沿 ID 找到依据。

## 维护已有项目

先选一项已有操作，找到负责它的 Controller 或 Service 和对应测试。已有项目可以保留原有框架，只在开发环境安装 Elpis。若仓库没有能力声明，先向业务负责人核实规则，不能把当前输出直接当成正确答案。

| 你想知道 | 去哪里看 | 还需要确认 |
| --- | --- | --- |
| 应该怎么做 | [Context](#guide/context.md) 查 `elpis.capabilities.json` 引用的规则与测试 | 规则是否仍适用 |
| 谁会受影响 | [RepoMap](#guide/repomap.md) 查声明范围内的调用方 | 动态调用和未覆盖的文件 |
| 怎样复用实现 | [Core 执行绑定](#guide/core.md) 连接输入解析、授权、执行和返回字段筛选 | 入口是否实际调用绑定，身份是否来自可信来源 |
| 运行是否正确 | [Observe](#guide/observe.md) 查实际步骤，[Eval](#guide/eval.md) 对照独立预期 | 操作对象、返回数据和最终回答是否各自符合要求 |

## 选择接入深度

只查规则和调用关系时，无需启动服务或模型。要让普通接口和 Agent 共用执行逻辑时，可以让 Service 和 [Skill](#ai/skill.md) 显式调用同一份绑定。业务身份、权限与数据始终由应用提供。登记声明不会自动生成接口，也不会授权访问。

[如何把任务交给编程助手](#guide/collaboration.md) · [动手验证一项业务](#guide/ai-maintenance.md)
