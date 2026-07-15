import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dispatch,
  DispatchValidationError,
  type Task,
  type Worker,
} from "../src/index.ts";

/* ------------------------------------------------------------------ *
 * 主路径
 * ------------------------------------------------------------------ */

test("主路径：按优先级派发，容量与技能都满足", () => {
  const workers: Worker[] = [
    { id: "alice", capacity: 10, skills: ["frontend"] },
    { id: "bob", capacity: 8, skills: ["backend"] },
  ];
  const tasks: Task[] = [
    { id: "ui", cost: 6, priority: 5, requiredSkill: "frontend" },
    { id: "api", cost: 4, priority: 8, requiredSkill: "backend" },
  ];

  const result = dispatch(workers, tasks);

  assert.deepEqual(new Set(result.assignments), new Set([
    { taskId: "api", workerId: "bob" },
    { taskId: "ui", workerId: "alice" },
  ]));
  assert.deepEqual(result.unassigned, []);
  assert.equal(result.remainingCapacity["alice"], 4);
  assert.equal(result.remainingCapacity["bob"], 4);
});

test("高优先级任务先占用容量", () => {
  const workers: Worker[] = [{ id: "w", capacity: 10 }];
  const tasks: Task[] = [
    { id: "low", cost: 7, priority: 1 },
    { id: "high", cost: 7, priority: 9 },
  ];

  const result = dispatch(workers, tasks);

  assert.deepEqual(result.assignments, [{ taskId: "high", workerId: "w" }]);
  assert.deepEqual(result.unassigned, ["low"]);
  assert.equal(result.remainingCapacity["w"], 3);
});

test("best-fit：优先塞进剩余容量最小的可行工人", () => {
  const workers: Worker[] = [
    { id: "big", capacity: 100 },
    { id: "small", capacity: 5 },
  ];
  const tasks: Task[] = [{ id: "t", cost: 5, priority: 1 }];

  const result = dispatch(workers, tasks);

  assert.deepEqual(result.assignments, [{ taskId: "t", workerId: "small" }]);
  assert.equal(result.remainingCapacity["big"], 100);
  assert.equal(result.remainingCapacity["small"], 0);
});

test("确定性：相同输入两次结果完全一致", () => {
  const workers: Worker[] = [
    { id: "a", capacity: 5 },
    { id: "b", capacity: 5 },
  ];
  const tasks: Task[] = [
    { id: "t1", cost: 5, priority: 1 },
    { id: "t2", cost: 5, priority: 1 },
  ];

  assert.deepEqual(dispatch(workers, tasks), dispatch(workers, tasks));
});

/* ------------------------------------------------------------------ *
 * 边界
 * ------------------------------------------------------------------ */

test("边界：空工人 -> 所有任务未派发", () => {
  const tasks: Task[] = [{ id: "t", cost: 1, priority: 1 }];
  const result = dispatch([], tasks);
  assert.deepEqual(result.assignments, []);
  assert.deepEqual(result.unassigned, ["t"]);
  assert.deepEqual(result.remainingCapacity, {});
});

test("边界：空任务 -> 无派发、容量原样返回", () => {
  const workers: Worker[] = [{ id: "w", capacity: 3 }];
  const result = dispatch(workers, []);
  assert.deepEqual(result.assignments, []);
  assert.deepEqual(result.unassigned, []);
  assert.equal(result.remainingCapacity["w"], 3);
});

test("边界：cost 超过任何工人容量 -> 未派发", () => {
  const workers: Worker[] = [{ id: "w", capacity: 5 }];
  const tasks: Task[] = [{ id: "big", cost: 6, priority: 1 }];
  const result = dispatch(workers, tasks);
  assert.deepEqual(result.unassigned, ["big"]);
});

test("边界：技能不匹配 -> 未派发", () => {
  const workers: Worker[] = [{ id: "w", capacity: 10, skills: ["backend"] }];
  const tasks: Task[] = [
    { id: "t", cost: 1, priority: 1, requiredSkill: "frontend" },
  ];
  const result = dispatch(workers, tasks);
  assert.deepEqual(result.unassigned, ["t"]);
});

test("边界：cost 为 0 的任务总能派发（容量足够）", () => {
  const workers: Worker[] = [{ id: "w", capacity: 0 }];
  const tasks: Task[] = [{ id: "free", cost: 0, priority: 1 }];
  const result = dispatch(workers, tasks);
  assert.deepEqual(result.assignments, [{ taskId: "free", workerId: "w" }]);
});

test("边界：无技能要求的任务任何工人都能接", () => {
  const workers: Worker[] = [{ id: "w", capacity: 10, skills: [] }];
  const tasks: Task[] = [{ id: "t", cost: 3, priority: 1 }];
  const result = dispatch(workers, tasks);
  assert.deepEqual(result.assignments, [{ taskId: "t", workerId: "w" }]);
});

/* ------------------------------------------------------------------ *
 * 输入校验（错误路径）
 * ------------------------------------------------------------------ */

test("校验：工人 id 重复抛错", () => {
  const workers: Worker[] = [
    { id: "dup", capacity: 1 },
    { id: "dup", capacity: 2 },
  ];
  assert.throws(
    () => dispatch(workers, []),
    (err: unknown) =>
      err instanceof DispatchValidationError &&
      err.code === "DUPLICATE_WORKER_ID",
  );
});

test("校验：任务 id 重复抛错", () => {
  const tasks: Task[] = [
    { id: "dup", cost: 1, priority: 1 },
    { id: "dup", cost: 1, priority: 1 },
  ];
  assert.throws(
    () => dispatch([], tasks),
    (err: unknown) =>
      err instanceof DispatchValidationError &&
      err.code === "DUPLICATE_TASK_ID",
  );
});

test("校验：负容量抛错", () => {
  assert.throws(
    () => dispatch([{ id: "w", capacity: -1 }], []),
    (err: unknown) =>
      err instanceof DispatchValidationError && err.code === "INVALID_CAPACITY",
  );
});

test("校验：非有限 cost 抛错", () => {
  assert.throws(
    () => dispatch([], [{ id: "t", cost: Number.NaN, priority: 1 }]),
    (err: unknown) =>
      err instanceof DispatchValidationError && err.code === "INVALID_COST",
  );
});

test("校验：非有限 priority 抛错", () => {
  assert.throws(
    () =>
      dispatch([], [{ id: "t", cost: 1, priority: Number.POSITIVE_INFINITY }]),
    (err: unknown) =>
      err instanceof DispatchValidationError && err.code === "INVALID_PRIORITY",
  );
});

/* ------------------------------------------------------------------ *
 * 纯函数保证：不修改入参
 * ------------------------------------------------------------------ */

test("纯函数：不改动传入的 workers / tasks 数组", () => {
  const workers: Worker[] = [
    { id: "b", capacity: 5 },
    { id: "a", capacity: 5 },
  ];
  const tasks: Task[] = [
    { id: "t1", cost: 1, priority: 1 },
    { id: "t2", cost: 1, priority: 9 },
  ];
  const workersCopy = structuredClone(workers);
  const tasksCopy = structuredClone(tasks);

  dispatch(workers, tasks);

  assert.deepEqual(workers, workersCopy);
  assert.deepEqual(tasks, tasksCopy);
});
