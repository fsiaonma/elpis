# 维护命令与结果速查

从要解决的问题选择一项。只有 RepoMap 的快照步骤需要保存分析结果。运行证据来自已授权的应用，独立预期由审核人提供。

## Context

[查规则](#guide/context.md)时用 `elpis capability list` 取 ID，再用 `show <id>` 获取 `view`。`verify <id>` 的 `checks` 只核对文件，`acceptance` 保持 `not-run`。参见[声明字段与退出码](#guide/capability-reference.md)。

`analysis.knowledge` 把规则关联到原文。先核对引文能否唯一定位，再复核引用的业务版本。声明不含密钥或生产记录。

## RepoMap

[查影响](#guide/repomap.md)时区分快速核对和重新分析。

| 命令后缀 | 比较范围 | 结果处理 |
| --- | --- | --- |
| `capability snapshot` | 配置了分析的源码与引文 | 只生成候选，先看差异再保存 |
| `capability snapshot --check` | 全部已配置的分析范围 | 不匹配时退出 3 |
| `capability impact <id>` | 已记录的文件 | 返回 0 仍可能过期，无法发现新增调用方 |
| `capability impact <id> --strict` | 选中声明的源码范围 | 未匹配时退出 3。先查 `coverage.rescan`、`scan`、`limits`，再看 `impact.state` |

`stale` 时保留旧文件，核对版本、来源目录和新增引用。动态加载与别名需要人工确认。

## Sandbox

[执行受控任务](#ai/sandbox.md)时，以服务端登记的 `operation` 和受控 `inputRef` 分派。请求中不接受镜像、程序或调用身份。

| 回执 | 首要检查 |
| --- | --- |
| `SANDBOX_FORBIDDEN` | 所有权和数据范围。拒绝后不重试其他身份 |
| `SANDBOX_UNAVAILABLE` | 本机引擎、缓存镜像和资源限制，禁止回退到宿主 |
| `cleanup: unconfirmed` | 用 `executionId` 核对残留。未确认前不交付输出 |

详见[回执与限制](#ai/sandbox.md#核对内置任务的回执)。外部适配器自行负责隔离和回收。

## Observe

[定位一次调用](#guide/observe.md)时先检查 `TraceService.flush(runId)` 的 `execution`、`persistence`。写入失败不能用 SSE 完成事件替代。只加载当前有权读取、标识一致的记录。

`observeCapabilityRun(trace, id)` 的 `attempts` 包含执行时的标记。委派按 `path` 与子运行标识追踪。列表为空先查旧记录是否带标记，禁止从当前注册信息推断历史。

## Eval

[比较修复](#guide/eval.md)时，`compareCapabilityRuns` 接受候选、审核、规则、前后 Trace 和受信取数证据。先查 `not-reviewed` 和 `incomparable`，再看双方 `verdict` 及总结果 `outcome`。

目标或权限范围不匹配时复查实际访问。`result-mismatch` 查完整字段，`answer-mismatch` 查最终回答。只有同一预期下从失败转为通过才算 `fixed`。查看[完整验收练习](#guide/ai-maintenance.md#核对实际访问和回答)。
