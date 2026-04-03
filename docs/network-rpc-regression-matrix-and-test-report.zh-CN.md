# FL-Framework 网络 RPC 回归矩阵与测试报告

> 关联 Spec：[network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
> 关联 Plan：[network-rpc-sequence-and-proto-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-plan.zh-CN.md)
> 测试日期：2026-04-01
> 测试环境：
> - OS：Windows
> - Shell：PowerShell
> - Node.js：`v22.12.0`
> - npm：`11.0.0`

## 1. 测试目标
本轮测试目标不是重新发明网络能力，而是验证当前已经落地的 RPC 语义、兼容字段与 protobuf 接入规则，是否已经具备稳定回归保护。

## 2. 测试结果汇总
| 指标 | 数值 |
|------|------|
| 网络/RPC 重点回归用例数 | 10 |
| 重点回归通过 | 10 |
| 重点回归失败 | 0 |
| 完整回归测试总数 | 158 |
| 完整回归通过 | 158 |
| 完整回归失败 | 0 |
| 总体通过率 | 100% |

## 3. 网络 RPC 回归矩阵
| 维度 | 用例名称 | 验证点 | 结果 |
|------|----------|--------|------|
| Notify 语义 | `send uses notify metadata` | `send()` 走 `Notify` 语义，不分配 RPC 等待 | 通过 |
| Request 语义 | `send async uses request metadata` | `sendAsync()` 走 `Request` 语义，并携带有效序号 | 通过 |
| Timeout | `rpc timeout rejects pending async request` | 超时会 reject Promise | 通过 |
| Timeout 清理 | `rpc timeout cleans pending request` | 超时后 pending map 正确清理 | 通过 |
| 主动取消 | `cancelable rpc can be cancelled explicitly` | `sendCancelableAsync()` 可主动结束本地等待 | 通过 |
| Close 清理 | `pending rpc rejects when channel closes` | 通道关闭时 pending RPC 全部结束 | 通过 |
| 正常响应匹配 | `explicit response resolves pending rpc` | `Response` 正确命中等待中的 `sequence` | 通过 |
| 旧字段兼容 | `legacy rpcCallId response still resolves pending rpc` | 仅有 `rpcCallId` 时仍能兼容命中 | 通过 |
| Push 隔离 | `push message does not resolve pending rpc` | `Push` 不会误命中 pending RPC | 通过 |
| Protobuf 包头 | `protobuf header handler parses packet fields` | protobuf 包头可正确解析命令号、序号与错误码 | 通过 |

## 4. protobuf 兼容回归补充
除了 RPC 矩阵核心用例，本轮还依赖以下 protobuf 回归保护：
- `protobuf helper matches cocos naming convention`
- `protobuf helper deserialize header resolves message type from real packet`
- `protobuf helper deserialize message body backfills header error code`
- `protobuf helper deserialize message body keeps body error code`
- `protobuf send handler writes legacy compatible header`
- `protobuf helper deserialize message body throws when response type missing`

这些用例共同覆盖：
- `MessageEnum` 命名推导
- `CMD_XXX_RQ / RS / PUSH` 兼容规则
- `rpcCallId -> sequence` 兼容路径
- 包头错误码与消息体错误码的回填边界

## 5. 执行证据
### 5.1 单独回归命令
执行命令：

```powershell
npm run test:regression
```

结果：
- 输出 `Regression tests passed.`
- 158 个回归用例全部通过

### 5.2 构建链路验证
执行命令：

```powershell
npm run build-script:cocos
```

结果：
- `Interface JSDoc check passed.`
- `Adapter export check passed.`
- `Mojibake check passed.`
- `Regression tests passed.`
- `[info] html generated at ./docs/api`
- `Finished 'build'`

## 6. 当前覆盖与未覆盖边界
### 6.1 已覆盖
当前自动化已经覆盖：
- `Notify / Request / Response / Push` 四类语义
- timeout / cancel / close cleanup
- `seq` 与 `rpcCallId` 兼容匹配
- protobuf 包头字段解析
- protobuf 命名推导的主路径

### 6.2 未覆盖
当前仍未纳入自动化的部分：
- 真实项目里的 `GamePb.d.ts` 实际生成物接入演练
- 非默认命名规则的 protobuf 项目适配
- 自定义包头格式与默认 helper 的差异桥接
- 断线重连后业务层消息重放策略

## 7. 结论
按当前 spec 与 plan 的验收口径，网络层 RPC 语义、兼容字段与 protobuf 主路径已经具备稳定回归保护，可支撑当前阶段继续推进项目接入清单与真实项目验证。
