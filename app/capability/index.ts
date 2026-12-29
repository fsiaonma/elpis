// 传统应用只需要声明和授权调用。保持此入口独立于 Nest、Agent 和分析器。
export type { CapabilityDefinition } from './definition';
export { loadCapabilityDefinition } from './manifest';
export {
  bindCapability, CapabilityError, type CapabilityErrorCode, type CapabilityHandlers,
} from './execution';
