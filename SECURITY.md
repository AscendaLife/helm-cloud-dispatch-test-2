# 安全与合规核查（04.5）

## 依赖漏洞扫描

```
$ npm audit --audit-level=high
found 0 vulnerabilities
```

- 运行时依赖（`dependencies`）：**空**——无第三方运行时代码，供应链攻击面最小。
- 开发期依赖：`typescript`、`@types/node`，均为官方维护、纯类型 / 编译工具，不进产物。
- CI 已固化 `npm audit --audit-level=high` 为每次 push / PR 的必过步骤。

## 代码安全核查

| 检查项 | 结果 |
| --- | --- |
| 有无 `eval` / `Function` / 动态代码执行 | 无 |
| 有无 `child_process` / 命令执行 | 无 |
| 有无文件系统 / 网络 I/O | 无（纯函数，无副作用） |
| 有无硬编码密钥 / token / 凭据 | 无 |
| 有无原型污染风险 | 输出用 `Object.fromEntries` 由校验过的 id 构造，未合并外部对象 |
| 输入校验 | 全部入参经校验，非法值以带 code 的类型错误显式抛出 |
| 拒绝服务面 | 算法 O(tasks × workers)，无递归 / 无正则回溯 / 无无界循环 |

## 隐私与合规

- 模块**不采集、不存储、不传输任何个人数据**；输入为调用方提供的抽象 worker/task 结构（id 为调用方定义的标识，非 PII）。
- 无遥测、无外呼、无日志落盘（仅 `demo.ts` 向 stdout 打印，供演示）。
- 许可证：MIT，无 GPL 等传染性依赖。

## 结论

当前为纯函数库，无运行时依赖与外部副作用，安全面极小；依赖审计 0 漏洞。合规上不涉及个人数据处理。
