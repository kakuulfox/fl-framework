# FL-Framework 项目首接网络验证基线

> 更新时间：2026-04-01
> 关联计划：`docs/network-rpc-sequence-and-proto-plan.zh-CN.md`
> 目标任务：`TODO-G2`
> 适用对象：首次将项目网络协议接入 `fl-framework` 的开发同学

## 1. 文档目标
这份基线用于把“项目第一次接入网络层”变成固定流程，而不是靠经验排查。

适用范围：
- JSON 协议项目
- protobuf 协议项目
- Cocos 主链路
- Unity / Godot 项目桥接层首接验证

## 2. 验证前准备
接入验证前，至少确认：
- 网络通道已能正常 connect / close
- 项目已准备好 codec 或 protobuf helper
- 若使用 protobuf，已准备 `pbJson`、`MessageEnum`、包头定义
- 项目知道测试账号、测试服地址、最小可验证请求
- 项目已接入基础日志输出，能看到 close source / error code / 超时信息

## 3. 最小验证顺序
建议固定按下面顺序执行，不要跳步：
1. 建连验证
2. Notify 验证
3. Request / Response 验证
4. Push 验证
5. Timeout 验证
6. Cancel 验证
7. Close cleanup 验证
8. 错误码验证
9. 重连观察验证

## 4. 验证项清单
### 4.1 建连验证
- 操作：调用 `connect()`
- 期望：
  - 通道进入 `Connected`
  - `lastConnectAddress` 与 `lastConnectProtocols` 正确
  - 无误报 `NetworkError`

### 4.2 Notify 验证
- 操作：发送一条不需要回包的消息
- 期望：
  - 消息按 `Notify` 语义发出
  - 不产生 pending RPC
  - 服务端能收到并处理

### 4.3 Request / Response 验证
- 操作：发送一条最简单的请求，等待回包
- 期望：
  - 发送时分配 `sequence > 0`
  - 收到响应后正确命中 pending RPC
  - Promise 正常 resolve

### 4.4 Push 验证
- 操作：让服务端主动推一条消息
- 期望：
  - 消息被识别为 `Push`
  - 不误命中任何 pending RPC
  - 业务 handler 能正常收到

### 4.5 Timeout 验证
- 操作：人为发送一条不会返回响应的请求
- 期望：
  - Promise 在超时后 reject
  - pending request 被清理
  - 不留下悬空等待

### 4.6 Cancel 验证
- 操作：调用 `sendCancelableAsync()` 后主动 `cancel()`
- 期望：
  - 本地等待结束
  - `isCancelled = true`
  - 不影响通道继续收发其他消息

### 4.7 Close cleanup 验证
- 操作：在存在 pending RPC 时主动关闭通道或触发远端断开
- 期望：
  - pending RPC 全部结束
  - 不存在悬空 Promise
  - `lastCloseSource` 与错误信息可用于排障

### 4.8 错误码验证
- 操作：让服务端返回一个明确业务错误码
- 期望：
  - 错误码能被框架正确传递到响应对象
  - JSON / protobuf 两条协议路径表现一致

### 4.9 重连观察验证
- 操作：启用项目自己的 `reconnectPolicy` 并模拟远端断开
- 期望：
  - 手动关闭不重连
  - 远端断开按策略重连
  - 不自动重放旧的 pending RPC

## 5. protobuf 项目专项验证
如果项目使用 protobuf，还要额外验证：
- `MessageEnum` 到消息类型名的推导是否正确
- 包头里的 `rpcCallId` 是否被正确映射为 `sequence`
- `CMD_XXX_PUSH` 是否被识别为 `Push`
- `GamePb.d.ts` 中的消息体类型名是否和 helper 推导一致
- 如果命名不一致，项目桥接层是否已经做统一

## 6. 记录模板
建议每次首接都按以下结构记录：

```md
# 项目网络首接验证记录

- 项目：
- 日期：
- 引擎：
- 协议：JSON / protobuf
- 测试环境：

## 验证结果
- 建连：通过 / 失败
- Notify：通过 / 失败
- Request/Response：通过 / 失败
- Push：通过 / 失败
- Timeout：通过 / 失败
- Cancel：通过 / 失败
- Close cleanup：通过 / 失败
- 错误码：通过 / 失败
- 重连观察：通过 / 失败

## 问题记录
- 

## 后续动作
- 
```

## 7. 失败时优先排查顺序
出现问题时，建议固定按这个顺序查：
1. 通道 state / close source 是否符合预期
2. `Notify / Request / Response / Push` 语义是否使用正确
3. `sequence / rpcCallId` 是否被正确写入和解析
4. protobuf 命名推导是否和项目协议一致
5. 项目 codec / bridge 是否把包头字段映射错了
6. 最后再排查宿主 socket 生命周期

## 8. 结论
项目首接网络最怕的是“能连上，但不知道哪一层错了”。

这份基线的目的，就是把第一次接入的验证顺序固定下来，让项目组和后续 AI 都能按同一套步骤排查。
