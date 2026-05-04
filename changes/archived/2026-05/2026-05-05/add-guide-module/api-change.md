---
feature: add-guide-module
created: 2026-05-05
step: api_change_doc
---

# API 变更说明

## 新增导出

- `guide` 命名空间：导出 `src/guide/index.ts`。
- `GuideModule`：引导运行时模块。
- `GuideKey`、`GuideTree`、`defineGuideKey()`、`defineGuideTree()`。
- `GuideFlow`、`GuideStep`、`GuideAction`、`GuideState`。
- `GuideHostAdapter`、`GuideProgressAdapter`、`GuideLockHandle`。

## 典型调用

```ts
const Guides = defineGuideTree("godmud2", {
    Main: {
        FirstBattle: {
            MoveCamera: null,
            ClickAttack: null
        }
    }
});

guide.registerTree(Guides);
guide.setHostAdapter(projectGuideHost);
guide.registerFlow({
    key: Guides.Main.FirstBattle,
    steps: [
        { key: Guides.Main.FirstBattle.MoveCamera, actions: [{ type: "moveCamera" }] },
        { key: Guides.Main.FirstBattle.ClickAttack, waitEvent: "battle.attackClicked" }
    ]
});
await guide.start(Guides.Main.FirstBattle);
```

## 兼容性

这是新增公开 API，不改变现有模块行为。项目侧可以按需接入；未创建 `GuideModule` 时现有 UI、Entity、Network、Storage 等模块不受影响。
