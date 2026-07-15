# 测试报告（04.4）

## 运行环境

- Node.js 22（原生 TypeScript type-stripping + `node:test`）
- 命令：`npm test`（等价 `node --test`）
- 类型闸门：`npm run typecheck` → **0 error**

## 汇总

| 指标 | 结果 |
| --- | --- |
| 用例总数 | 16 |
| 通过 | **16** |
| 失败 | 0 |
| 耗时 | ~0.14s |

> 「完成」硬定义达成：**主路径 + 边界 + 端到端演示均真实跑过**（非纸面）。

## 用例清单

### 主路径（4）

| 用例 | 验证点 |
| --- | --- |
| 按优先级派发，容量与技能都满足 | 正常派发、剩余容量正确 |
| 高优先级任务先占用容量 | 优先级排序生效，低优先级落空 |
| best-fit：优先塞进剩余容量最小的可行工人 | 算法选择策略 |
| 确定性：相同输入两次结果一致 | 无随机 / 时间依赖 |

### 边界（6）

| 用例 | 验证点 |
| --- | --- |
| 空工人 | 全部任务未派发，`remainingCapacity` 为空 |
| 空任务 | 无派发，容量原样返回 |
| cost 超过任何工人容量 | 计入 `unassigned` |
| 技能不匹配 | 计入 `unassigned` |
| `cost=0` 且 `capacity=0` | 正确放行派发 |
| 无技能要求的任务 | 任何工人可接 |

### 输入校验 / 错误路径（5）

| 用例 | 错误码 |
| --- | --- |
| 工人 id 重复 | `DUPLICATE_WORKER_ID` |
| 任务 id 重复 | `DUPLICATE_TASK_ID` |
| 负容量 | `INVALID_CAPACITY` |
| 非有限 cost（NaN） | `INVALID_COST` |
| 非有限 priority（Infinity） | `INVALID_PRIORITY` |

### 纯函数保证（1）

| 用例 | 验证点 |
| --- | --- |
| 不改动传入的 workers / tasks | 用 `structuredClone` 对比前后一致 |

## 端到端演示实跑输出（`npm run demo`）

```
=== 云端派工引擎 · 端到端演示 ===

指派结果：
  • db-migration -> bob
  • api-endpoint -> carol
  • landing-page -> alice
  • logo -> alice

未能指派： huge-batch

各工人剩余容量：
  • alice: 1
  • bob: 1
  • carol: 1
```

手工核对：`huge-batch`(cost 99) 超过所有容量 → 落空；`db-migration`(backend, cost 7) 唯一可行工人 bob；`api-endpoint`(backend, cost 4) 落到 carol；`landing-page`(frontend, cost 6) 落到 alice；`logo`(design, cost 3) 落到 alice。结果与预期一致 ✅

## 覆盖缺口（诚实声明）

- 未做大规模输入的性能 / 压测（当前为 O(tasks × workers) 贪心，MVP 阶段够用）。
- 未做属性测试（property-based）；如需更强不变量保证可后续引入。
