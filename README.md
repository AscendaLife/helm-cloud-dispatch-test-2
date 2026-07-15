# 云端派工引擎（helm-cloud-dispatch-test-2）

> 价值主张：**验证 Helm 端到端零手动配置**。
> 本仓库是掌舵台云端派工流水线的一个可运行功能模块，用来证明「从派工到出 PR、CI 全绿」这条链路无需人工配置即可跑通。

一个纯函数、确定性的**任务派发核心**：把一批任务（Task）按优先级派给一批工人（Worker），受工人容量与技能约束。

## 为什么零配置

- **零构建**：源码是 TypeScript，直接用 Node 22.6+ 的原生 type-stripping 运行，无需 `tsc` 产物、无需 `ts-node`。
- **零测试框架**：测试用 Node 内置的 `node:test` + `node:assert`，无 jest / vitest。
- **零运行时依赖**：`dependencies` 为空；仅 `typescript` 与 `@types/node` 作为开发期类型闸门。

## 环境要求

- Node.js **>= 22.6.0**（依赖原生运行 `.ts` 的能力）。

## 快速开始

```bash
npm install     # 安装开发期类型工具（typescript / @types/node）
npm run check   # 类型检查 + 全部单测，一条命令跑完防回归闸门
npm run demo    # 端到端跑一遍派工，打印指派结果
```

各脚本：

| 命令 | 作用 |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit`，TS strict + 禁 `any`，编译期拦截「修 A 坏 B」 |
| `npm test` | `node --test`，运行 `test/**/*.test.ts` |
| `npm run demo` | 运行 `src/demo.ts`，真实派发一批样例任务 |
| `npm run check` | typecheck + test 组合闸门 |

## 用法示例

```ts
import { dispatch, type Task, type Worker } from "./src/index.ts";

const workers: Worker[] = [
  { id: "alice", capacity: 10, skills: ["frontend"] },
  { id: "bob", capacity: 8, skills: ["backend"] },
];

const tasks: Task[] = [
  { id: "ui", cost: 6, priority: 5, requiredSkill: "frontend" },
  { id: "api", cost: 4, priority: 8, requiredSkill: "backend" },
];

const result = dispatch(workers, tasks);
// result.assignments   -> [{ taskId: "api", workerId: "bob" }, { taskId: "ui", workerId: "alice" }]
// result.unassigned    -> []
// result.remainingCapacity -> { alice: 4, bob: 4 }
```

完整接口说明见 [docs/API.md](docs/API.md)。

## 派发算法（一句话）

任务按 **优先级降序 → cost 降序 → id 升序** 排序后逐个派发；每个任务在「技能匹配且剩余容量足够」的候选工人中用 **best-fit**（剩余容量最小者优先，平局按工人 id 升序）选择。全程无随机、无时间依赖 —— 相同输入永远得到相同输出。

## 工程纪律

本模块遵循防回归闭环，相关记录见：

- [CODE_REVIEW.md](CODE_REVIEW.md) —— 代码审查记录（含 Agent 机制把关）
- [TEST_REPORT.md](TEST_REPORT.md) —— 测试用例与报告
- [SECURITY.md](SECURITY.md) —— 安全与合规核查

## 目录结构

```
src/
  dispatch.ts   派工引擎核心（类型 + 校验 + 算法）
  index.ts      对外公共 API
  demo.ts       端到端演示脚本
test/
  dispatch.test.ts  单元测试（主路径 + 边界 + 校验）
docs/
  ci.workflow.yml   CI 流水线定义（typecheck + test + demo + audit）
```

> **CI 激活说明**：CI 定义放在 `docs/ci.workflow.yml`。由于云端派工用的 GitHub App token 默认不带 `workflows` 权限、无法直接推送 `.github/workflows/` 下的文件，需人工把该文件复制到 `.github/workflows/ci.yml` 后即自动生效（一次性操作）。本地闸门 `npm run check` 与该流水线等价。

## License

MIT
