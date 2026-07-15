/**
 * 端到端演示脚本：真实跑一遍派工引擎，打印结果。
 * 运行：`npm run demo`（等价于 `node src/demo.ts`，依赖 Node 22.6+ 原生 TS 支持）。
 */
import { dispatch, type Task, type Worker } from "./index.ts";

const workers: Worker[] = [
  { id: "alice", capacity: 10, skills: ["frontend", "design"] },
  { id: "bob", capacity: 8, skills: ["backend"] },
  { id: "carol", capacity: 5, skills: ["backend", "frontend"] },
];

const tasks: Task[] = [
  { id: "landing-page", cost: 6, priority: 5, requiredSkill: "frontend" },
  { id: "api-endpoint", cost: 4, priority: 8, requiredSkill: "backend" },
  { id: "db-migration", cost: 7, priority: 9, requiredSkill: "backend" },
  { id: "logo", cost: 3, priority: 2, requiredSkill: "design" },
  { id: "huge-batch", cost: 99, priority: 10 },
];

const result = dispatch(workers, tasks);

console.log("=== 云端派工引擎 · 端到端演示 ===\n");
console.log("指派结果：");
for (const a of result.assignments) {
  console.log(`  • ${a.taskId} -> ${a.workerId}`);
}
console.log("\n未能指派：", result.unassigned.length ? result.unassigned.join(", ") : "（无）");
console.log("\n各工人剩余容量：");
for (const [id, left] of Object.entries(result.remainingCapacity)) {
  console.log(`  • ${id}: ${left}`);
}
