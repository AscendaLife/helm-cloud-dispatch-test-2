# 接口文档 · 云端派工引擎

模块入口：`src/index.ts`。所有导出均为纯类型或纯函数，无副作用。

## `dispatch(workers, tasks): DispatchResult`

把任务派发给工人。

### 参数

#### `workers: readonly Worker[]`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 全局唯一标识；重复抛 `DUPLICATE_WORKER_ID` |
| `capacity` | `number` | 可承接工作量总额，必须为 **非负有限数**；否则抛 `INVALID_CAPACITY` |
| `skills` | `readonly string[]`（可选） | 工人技能标签 |

#### `tasks: readonly Task[]`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 全局唯一标识；重复抛 `DUPLICATE_TASK_ID` |
| `cost` | `number` | 消耗的工作量，必须为 **非负有限数**；否则抛 `INVALID_COST` |
| `priority` | `number` | 优先级，越大越先派发；必须为 **有限数**，否则抛 `INVALID_PRIORITY` |
| `requiredSkill` | `string`（可选） | 若声明，只能派给具备该技能的工人 |

### 返回 `DispatchResult`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `assignments` | `readonly Assignment[]` | 成功指派，元素为 `{ taskId, workerId }` |
| `unassigned` | `readonly string[]` | 无法指派的任务 id（容量不足或技能不匹配） |
| `remainingCapacity` | `Readonly<Record<string, number>>` | 每个工人指派后的剩余容量 |

### 派发规则

1. **排序**：任务按 `priority` 降序；同优先级按 `cost` 降序；再按 `id` 升序（保证确定性）。
2. **候选**：对每个任务，筛出「技能匹配 **且** 剩余容量 ≥ cost」的工人。
3. **选择（best-fit）**：在候选中选剩余容量最小者；平局时按工人 `id` 升序取先者。
4. **落空**：无候选则计入 `unassigned`，不影响后续任务。

> 保证：函数**不修改**传入的 `workers` / `tasks` 数组；相同输入永远得到相同输出。

## 错误：`DispatchValidationError`

输入非法时抛出，继承自 `Error`。

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `"DispatchValidationError"` | |
| `code` | `DispatchValidationCode` | 机器可读错误码 |
| `message` | `string` | 人类可读描述 |

`DispatchValidationCode` 取值：

- `DUPLICATE_WORKER_ID`
- `DUPLICATE_TASK_ID`
- `INVALID_CAPACITY`
- `INVALID_COST`
- `INVALID_PRIORITY`

### 处理示例

```ts
import { dispatch, DispatchValidationError } from "./src/index.ts";

try {
  dispatch([{ id: "w", capacity: -1 }], []);
} catch (err) {
  if (err instanceof DispatchValidationError && err.code === "INVALID_CAPACITY") {
    // 针对性处理非法容量
  }
}
```
