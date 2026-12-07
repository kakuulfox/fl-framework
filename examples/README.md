# 示例工程 (Examples)

本目录存放纳入 CI 校验的三个引擎启动模板工程。

可通过 CLI 基于模板初始化新项目：

```bash
npx fl-framework create --engine <cocos|godot|unity> --name my-game --target ../my-game
```

---

## 模板列表

| 引擎 | 目录 | 包含内容 | 校验命令 |
| :--- | :--- | :--- | :--- |
| **Cocos Creator 3.8.7** | [`cocos/cocos-start-template`](cocos/cocos-start-template/README.md) | `CocosFrameworkDriver`、五层 UI 根节点与 `FreezeRoot`、流程状态机、`profiler` 面板、原生热更新 | `npm run check:cocos-template` |
| **Godot 4 + GodotJS** | [`godot/godot-start-template`](godot/godot-start-template/README.zh-CN.md) | `GodotFrameworkDriver`、五层 UI 挂载、ESC/返回键关闭、多线程资源加载桥接、`.pck` 热更新入口 | `npm run build:godot-template-js`<br>`npm run check:godot-commercial` |
| **Unity + PuerTS** | [`unity/puerts-start-template`](unity/puerts-start-template/README.md) | `UnityFrameworkDriver`、`Resources` 加载释放桥接、PuerTS TypeScript 工程与子包同步 | `npm run build:unity-template-ts`<br>`npm run check:unity-template` |

---

## 维护说明

1. 框架重新执行 `npm run build-script:release` 后，运行 `npm run sync:templates` 将对应 Profile 产物同步到三个示例工程。
2. 示例目录不提交引擎本地缓存目录（`library/`、`temp/`、`.godot/`、`Library/`、`node_modules/`）。
