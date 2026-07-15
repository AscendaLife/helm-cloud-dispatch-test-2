# 代码审查记录（04.3）

> 原则：**Agent 写的代码必须有机制审。** 本模块由 AI 编写，故在合并前经过「机器闸门 + 独立 Agent 对抗式复审」两道把关，记录如下。人工可在 PR 中做最终确认。

## 审查范围

| 文件 | 说明 |
| --- | --- |
| `src/dispatch.ts` | 派工引擎核心（类型、输入校验、best-fit 算法） |
| `src/index.ts` | 公共 API 出口 |
| `src/demo.ts` | 端到端演示脚本 |
| `test/dispatch.test.ts` | 单元测试 |

## 把关机制一：编译期类型闸门

- `tsconfig.json` 开启 `strict` 全家桶，另加 `noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`noImplicitReturns`、`noUnusedLocals/Parameters`、`noFallthroughCasesInSwitch`。
- 全仓库 **零 `any`**。
- 结果：`npm run typecheck` → **0 error**。

## 把关机制二：独立 Agent 对抗式复审

由一个独立子 Agent（不参与编写）对 `dispatch.ts` 做逐行、构造对抗输入的复审，聚焦「确定性、平局处理、边界、算法正确性」。

**结论：未发现正确性缺陷。** 复审逐项确认：

1. **任务排序** `priority desc → cost desc → id asc` 构成全序；因 id 已校验唯一，排序完全确定；不同有限 double 相减不会误舍入为 0。
2. **best-fit 选择** 仅在严格 `left < chosenRemaining` 时更新，正确取「能装下的最小剩余容量」，平局取先遇到者（即 id 最小）；最小化 `remaining` 等价于最小化 `remaining - cost`。
3. **可行性判定** 技能不匹配、容量不足均正确跳过；`cost=0` 对 `capacity=0` 正确放行（`0 < 0` 为假）。
4. **`chosenRemaining` 初值 `+Infinity`** 安全，因所有容量已校验为有限数。
5. **确定性**：排序前复制入参（不改动入参），无随机、无时间依赖，Map 迭代顺序确定。
6. **校验**：重复 id、`isNonNegativeFinite`（拒 `NaN`/`-Infinity`/负数）、有限 priority；5 个错误码均可达且有测试覆盖。
7. **输出** `remainingCapacity` 覆盖全部工人（含未被指派者）；空工人 / 空任务返回结构正确。

> 复审同时指出：该算法为贪心 best-fit-decreasing，**不保证全局最优**——这是**约定行为**（文档已声明），非缺陷。

## 复查清单（code-review-checklist）

- [x] 输入校验完整，非法输入以带 code 的类型错误显式抛出，无静默吞错。
- [x] 无副作用：不修改入参（有 `structuredClone` 对比测试兜底）。
- [x] 确定性：无 `Math.random()` / 时间依赖。
- [x] 边界覆盖：空集合、容量不足、技能不匹配、`cost=0`、无技能要求。
- [x] 无运行时依赖，无敏感信息 / 密钥，无 `eval` / 动态执行。
- [x] 主路径 + 关键边界 **真实跑过**（`npm test` + `npm run demo`）。

## 结论

两道机制把关均通过，无未决问题。剩余为人工在 PR 中的最终 review。
