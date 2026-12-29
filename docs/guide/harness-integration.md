# 2.2 历史演示 · 五项目联动

> 仅供查阅旧版。独立 Harness 项目已停止维护。Elpis 3.0 由一个 npm 包提供维护工具。新项目请看[业务能力](#guide/capability.md)和[单包示例](#guide/ai-maintenance.md)。

## 五个项目各做什么

旧版分别用 RepoMap 查调用关系、Context 查规则、Sandbox 运行检查、Observe 查记录、Eval 比较结果。今天可按需要单独选择[开发与维护工具](#index.md#maintenance-title)。

## 一个例子讲清楚

旧版演示用一次耗时统计解释为什么检查结果可能不可信。打开[规则与依据](./harness/index.html#/zh/after/rule)，再对照[修复前后的结果](./harness/index.html#/zh/after/compare)。

## 两种体验方式

[中文回放](./harness/index.html#/zh) · [English replay](./harness/index.html#/en)。浏览器读取固定的合成记录，不会启动容器、运行检查或写入后端。

## 本地运行

旧实验使用当时的五个工程。以下保留原章节定位，复核细节请查[当时的说明与记录](https://github.com/fsiaonma/elpis/blob/3055d193a6be54108af8dc3563ed7ae3915d5dc8/docs/guide/harness-integration.md#本地运行)。

### 第一步：准备环境

历史运行环境仅适用于原实验。当前的[快速开始](#guide/quick-start.md)只需 Node.js 和 npm。

### 第二步：建一个实验室并自检

旧版在临时副本中执行任务。[查看当时的代码关系](./harness/index.html#/zh/after/code)。

### 第三步：跑完整条链路

[查看一次历史运行](./harness/index.html#/zh/after/run)，了解输入和执行结果的关系。

### 第四步：读结果

[运行记录](./harness/index.html#/zh/after/observe)与[人工复核](./harness/index.html#/zh/after/review)分开呈现。

### 第五步：清理

静态演示不创建本地实验目录。旧实验的清理方式仅见原版说明。

## 出问题时会怎样

试试[缺少运行记录](./harness/index.html#/zh/missing/observe)和[判据变化](./harness/index.html#/zh/changed/compare)两种对照。

## 名词解释

旧演示中的五个工程属于 2.2。3.0 的 Core 提供[声明加载与执行绑定](#guide/core.md)，由应用提供自己的业务规则。

## 现在如何验证

按[无密钥实践](#guide/ai-maintenance.md)在空目录运行单包示例。需要受控执行时再看 [Sandbox](#ai/sandbox.md)。
