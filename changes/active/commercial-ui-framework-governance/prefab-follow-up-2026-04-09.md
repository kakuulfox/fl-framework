# 2026-04-09 Overlay / Toast 独立 Prefab 收口记录

## 变更目的
- 将 Cocos starter 中 `Overlay / Toast` 从“复用 `starter-popup` + 运行时拼装”收口为“独立 prefab 入口 + 控制器兜底”。
- 保持商业 UI change 与 `docs/design/commercial-ui-framework-spec.zh-CN.md` 的方向一致：示例工程要提供更稳定、可替换的资源入口，而不是把 Overlay / Toast 长期停留在纯运行时演示状态。

## 本轮实现
- 新增 prefab：
  - `examples/cocos/cocos-start-template/assets/resources/ui/starter-overlay.prefab`
  - `examples/cocos/cocos-start-template/assets/resources/ui/starter-toast.prefab`
- 新增 meta：
  - `examples/cocos/cocos-start-template/assets/resources/ui/starter-overlay.prefab.meta`
  - `examples/cocos/cocos-start-template/assets/resources/ui/starter-toast.prefab.meta`
- 更新 starter UI 注册：
  - `STARTER_OVERLAY_UI_ID -> ui/starter-overlay`
  - `STARTER_TOAST_UI_ID -> ui/starter-toast`
- 重写并收口控制器：
  - `starter-overlay-ui-ctrl.ts`
  - `starter-toast-ui-ctrl.ts`

## 运行时行为
- `StarterOverlayUICtrl` 优先复用 prefab 中已有的 `Mask / Panel / Content / Label` 节点。
- `StarterToastUICtrl` 优先复用 prefab 中已有的 `ToastPanel / MessageLabel` 节点。
- 若业务 prefab 还未补齐对应节点，控制器仍会在运行时补齐缺失节点，保证 starter 不会因为资源未完全替换而失效。
- `Overlay / Toast` 继续保留原有运行时协议：
  - `Overlay` 仍走 `maskPolicy / modalPolicy / closePolicy`
  - `Toast` 仍不抢占 `ESC / Back`

## 验证结果
- [x] `npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit`
- [x] `npm run test:regression`
- [x] `npm run build-script:cocos`
- [x] `npm run build`

## 复核结论
- 本轮未发现新增阻塞性问题。
- 当前实现没有偏离 commercial UI spec 的主线，反而把 starter 的资源入口稳定性向前推进了一步。
- `screenshot freeze` 仍是后续独立预研项，不影响这轮 prefab 收口完成。
