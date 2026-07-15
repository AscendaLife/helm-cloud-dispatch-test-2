/**
 * 公共 API 入口。对外只暴露派工引擎的类型与函数。
 */
export {
  dispatch,
  DispatchValidationError,
} from "./dispatch.ts";

export type {
  Worker,
  Task,
  Assignment,
  DispatchResult,
  DispatchValidationCode,
} from "./dispatch.ts";
