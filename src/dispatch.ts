/**
 * 云端派工引擎（Cloud Dispatch Engine）
 *
 * 纯函数、确定性（deterministic）的任务派发核心：
 * 把一批任务（Task）按优先级派给一批工人（Worker），受限于工人容量与技能。
 *
 * 设计目标：
 *  - 无副作用、无随机、无时间依赖 —— 相同输入永远得到相同输出，便于端到端测试。
 *  - 所有非法输入以带类型的错误显式抛出，绝不静默吞掉。
 */

/** 一个可承接任务的工人。 */
export interface Worker {
  /** 全局唯一标识。 */
  readonly id: string;
  /** 可承接的工作量总额（>= 0 的有限数）。 */
  readonly capacity: number;
  /** 工人具备的技能标签；任务若声明 requiredSkill，必须命中其一。 */
  readonly skills?: readonly string[];
}

/** 一个待派发的任务。 */
export interface Task {
  /** 全局唯一标识。 */
  readonly id: string;
  /** 该任务消耗的工作量（>= 0 的有限数）。 */
  readonly cost: number;
  /** 优先级，越大越先派发。 */
  readonly priority: number;
  /** 若声明，则只能派给具备该技能的工人。 */
  readonly requiredSkill?: string;
}

/** 一条派发结果：任务 taskId 被指派给工人 workerId。 */
export interface Assignment {
  readonly taskId: string;
  readonly workerId: string;
}

/** 派发的完整结果。 */
export interface DispatchResult {
  /** 成功指派的任务。 */
  readonly assignments: readonly Assignment[];
  /** 无法指派的任务 id（容量不足或技能不匹配）。 */
  readonly unassigned: readonly string[];
  /** 每个工人指派后的剩余容量，key 为工人 id。 */
  readonly remainingCapacity: Readonly<Record<string, number>>;
}

/** 输入非法时抛出的错误，携带机器可读的 code。 */
export class DispatchValidationError extends Error {
  readonly code: DispatchValidationCode;
  constructor(code: DispatchValidationCode, message: string) {
    super(message);
    this.name = "DispatchValidationError";
    this.code = code;
  }
}

export type DispatchValidationCode =
  | "DUPLICATE_WORKER_ID"
  | "DUPLICATE_TASK_ID"
  | "INVALID_CAPACITY"
  | "INVALID_COST"
  | "INVALID_PRIORITY";

function isNonNegativeFinite(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/** 校验工人列表：id 唯一、capacity 为非负有限数。 */
function validateWorkers(workers: readonly Worker[]): void {
  const seen = new Set<string>();
  for (const worker of workers) {
    if (seen.has(worker.id)) {
      throw new DispatchValidationError(
        "DUPLICATE_WORKER_ID",
        `工人 id 重复：${worker.id}`,
      );
    }
    seen.add(worker.id);
    if (!isNonNegativeFinite(worker.capacity)) {
      throw new DispatchValidationError(
        "INVALID_CAPACITY",
        `工人 ${worker.id} 的 capacity 必须为非负有限数，收到：${worker.capacity}`,
      );
    }
  }
}

/** 校验任务列表：id 唯一、cost 为非负有限数、priority 为有限数。 */
function validateTasks(tasks: readonly Task[]): void {
  const seen = new Set<string>();
  for (const task of tasks) {
    if (seen.has(task.id)) {
      throw new DispatchValidationError(
        "DUPLICATE_TASK_ID",
        `任务 id 重复：${task.id}`,
      );
    }
    seen.add(task.id);
    if (!isNonNegativeFinite(task.cost)) {
      throw new DispatchValidationError(
        "INVALID_COST",
        `任务 ${task.id} 的 cost 必须为非负有限数，收到：${task.cost}`,
      );
    }
    if (!Number.isFinite(task.priority)) {
      throw new DispatchValidationError(
        "INVALID_PRIORITY",
        `任务 ${task.id} 的 priority 必须为有限数，收到：${task.priority}`,
      );
    }
  }
}

/** 任务排序：优先级降序；同优先级下 cost 降序（先塞大任务）；再以 id 升序保证确定性。 */
function compareTasks(a: Task, b: Task): number {
  if (a.priority !== b.priority) return b.priority - a.priority;
  if (a.cost !== b.cost) return b.cost - a.cost;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** 判断工人是否满足任务的技能要求。 */
function hasRequiredSkill(worker: Worker, task: Task): boolean {
  if (task.requiredSkill === undefined) return true;
  return worker.skills?.includes(task.requiredSkill) ?? false;
}

/**
 * 把任务派发给工人。
 *
 * 算法：任务按 {@link compareTasks} 排序后逐个派发。每个任务在"技能匹配且剩余容量足够"
 * 的候选工人里，用 best-fit 选择：剩余容量最小者优先（尽量把大容量工人留给后续大任务），
 * 剩余容量相同时以工人 id 升序打破平局 —— 全程确定性。
 *
 * @throws {@link DispatchValidationError} 当 id 重复或数值非法。
 */
export function dispatch(
  workers: readonly Worker[],
  tasks: readonly Task[],
): DispatchResult {
  validateWorkers(workers);
  validateTasks(tasks);

  // 工人按 id 升序，作为 best-fit 平局时的确定性顺序。
  const orderedWorkers = [...workers].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const remaining = new Map<string, number>(
    orderedWorkers.map((w) => [w.id, w.capacity]),
  );

  const assignments: Assignment[] = [];
  const unassigned: string[] = [];

  for (const task of [...tasks].sort(compareTasks)) {
    let chosen: Worker | undefined;
    let chosenRemaining = Number.POSITIVE_INFINITY;

    for (const worker of orderedWorkers) {
      if (!hasRequiredSkill(worker, task)) continue;
      const left = remaining.get(worker.id) ?? 0;
      if (left < task.cost) continue;
      // best-fit：选剩余容量最小的可行工人；平局时 orderedWorkers 已按 id 升序，先到先得。
      if (left < chosenRemaining) {
        chosen = worker;
        chosenRemaining = left;
      }
    }

    if (chosen === undefined) {
      unassigned.push(task.id);
      continue;
    }
    remaining.set(chosen.id, chosenRemaining - task.cost);
    assignments.push({ taskId: task.id, workerId: chosen.id });
  }

  return {
    assignments,
    unassigned,
    remainingCapacity: Object.fromEntries(remaining),
  };
}
