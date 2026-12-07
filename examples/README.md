# 多引擎商业启动模板 (Examples)

本目录收录了 `fl-framework` 官方维护并纳入 CI 自动化门禁校验的**三大游戏引擎商业级启动模板**。

你可以直接打开这些工程参考最佳实践，也可以通过内置 CLI 脚手架基于它们一键生成干净的新业务工程：

```bash
npx fl-framework create --engine <cocos|godot|unity> --name my-game --target ../my-game
```

---

## 已收录模板一览

| 引擎宿主 | 目录路径 | 核心已集成能力 | CI 门禁命令 |
| :--- | :--- | :--- | :--- |
| **Cocos Creator 3.8.7** | [`cocos/cocos-start-template`](cocos/cocos-start-template/README.md) | `CocosFrameworkDriver`、五层 UI 根节点与 `FreezeRoot`、页面栈与模态弹窗、流程状态机、真机 `profiler` 悬浮台、原生热更新与回滚 | `npm run check:cocos-template` |
| **Godot 4 + GodotJS** | [`godot/godot-start-template`](godot/godot-start-template/README.zh-CN.md) | `GodotFrameworkDriver`、五层 UI 挂载、ESC/返回键顶层关闭、多线程资源异步加载桥接、`.pck` 热更新入口与商业化验收清单 | `npm run build:godot-template-js`<br>`npm run check:godot-commercial` |
| **Unity + PuerTS** | [`unity/puerts-start-template`](unity/puerts-start-template/README.md) | `UnityFrameworkDriver`、`Resources` 加载释放桥接、PuerTS TypeScript 工程与全套子包产物自动同步 | `npm run build:unity-template-ts`<br>`npm run check:unity-template` |

---

## 模板产物同步与维护约定

1. 当框架源码修改并执行 `npm run build-script:release` 后，运行以下命令可将对应 Profile 的最新产物一键同步到全部三个示例工程：
   ```bash
   npm run sync:templates
   ```
2. 示例工程仅保留复现标准接入链路所需的最小源码与配置，不提交引擎本地缓存目录（如 `library/`、`temp/`、`.godot/`、`Library/`、`node_modules/`）。
3. 示例工程内所有新增公开配置或桥接接口均须保持完整中文注释，并通过各自模板门禁脚本校验。
