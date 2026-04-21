---
feature: commercial-ui-framework-governance
created: 2026-04-08
status: reviewed
---

## 评审范围
- `src/ui`
- `adapter/cocos/ui`
- `adapter/unity/ui`
- `adapter/godot/ui`
- `adapter/cocos/bootstrap`
- `examples/cocos/cocos-start-template`
- `docs/project-usage-guide.zh-CN.md`
- `adapter/cocos/README.md`

## Findings
- [ ] 本轮 second-batch 与后续 prefab 收口复核中，未发现新的阻塞性实现缺陷

## 已确认收益
- UI 打开链路已经从“业务手写 `groupName`”切到“配置 `layer` 驱动”
- `UIShowConfig -> IUICtrlCreateContext -> openUICtrl` 的协议主链已经打通
- Cocos starter 已具备更稳定的五层 root/group 语义
- 旧调用方式仍保持兼容，没有打断现有 `openUICtrl(UIID, groupName, ...)`
- `maskPolicy / modalPolicy / closePolicy` 已进入正式运行时协议
- `UIModalCoordinator` 已将跨组 modal 覆盖、暂停和重特效降载统一接入 `UIModule`
- Cocos popup 已从“整块根节点点击关闭”收敛到 `Mask / Panel / Content` 标准结构
- starter `Overlay / Toast` 已从复用 popup prefab 收口为独立 prefab 入口
- Unity / Godot helper 已不再静默丢弃新 UI 协议字段

## 残留风险
- `screenshot freeze` 仍保持在预研范围，当前 modal 覆盖默认仍是“真实下层 + 暂停/降载”路线，不是截图替身路线
- starter 虽已拥有独立 `Overlay / Toast` prefab，但视觉资源仍是最小可运行示例，还不是最终商业项目美术形态

## Decision
- [x] 当前实现可接受，可继续进入 `screenshot freeze` 预研或真实项目验证阶段
- [x] 当前无需回滚本轮改动

## 2026-04-09 后续复核
- [x] `npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit` 已通过，示例工程类型校验已收口
- [x] `closeOnBackKey / closeOnEscapeKey` 已完成宿主层统一接线，不再是残留风险
- [x] starter `Overlay / Toast` 已改为独立 prefab 入口，之前“运行时拼装为主”的风险已下降
- [ ] `screenshot freeze` 仍是当前 change 的主要后续方向

## 2026-04-14 复核
- [x] Cocos `uiCamera` 已下沉到框架 bootstrap 层，不再要求业务侧手工管理 3D 场景 UI 相机
- [x] `getCocosFrameworkUICamera(...)` 已公开，业务层可通过稳定接口读取 UI 相机而不是依赖内部节点查找
- [x] `cocos-start-template` 的首页 / Popup / Overlay / Toast 示例链路已重新打通，本地包同步脚本验证通过
- [x] 本轮未发现新的阻塞级设计偏移；当前残留工作主要是后续独立 change 的 `screenshot freeze` 深化与真实项目验证
