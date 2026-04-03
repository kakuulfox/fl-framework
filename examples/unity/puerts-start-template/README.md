# Unity Puerts Start Template

这是仓库内的 Unity + Puerts 示例工程基线。

## 目录定位

这个工程目前用于两件事：

1. 作为 Unity 侧首轮 `fl-framework` 接入与验证底座
2. 作为后续 Unity 示例工程的持续演进目录

## 来源说明

该目录基于用户本地提供的 `puerts` 官方示例工程整理而来：

`E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template`

为避免把 Unity 缓存与生成物带入仓库，当前只保留了最小必要目录：

- `Assets`
- `Packages`
- `ProjectSettings`
- `Puer-Project`

未纳入仓库的内容包括：

- `Library`
- `Logs`
- `UserSettings`
- `.csproj`
- `.sln`

## 当前状态

当前这个示例仍然保留了上游 `puerts` 启动模板的运行方式：

- 使用 `TSBehaviour`
- 使用 `DefaultLoader`
- 使用 `Resources/*.mjs` 作为运行时模块加载方式

同时仓库内已经补上了最小接入骨架：

- `Puer-Project/src/framework-entry.ts`：新的框架入口
- `Puer-Project/src/rotate.ts`：兼容旧场景配置的转发层
- `Puer-Project/build-script/compile-and-move.js`：会同步 Unity profile 的 `fl-framework` 运行时产物
- `Puer-Project/src/vendor/fl-framework.d.ts`：指向仓库内 Unity profile 类型定义
- `Puer-Project/Typing`：本地化后的 `puerts` Typing 目录
- `LocalPackages/com.tencent.puerts.core`：本地化后的 Unity `puerts` 包

它现在已经不是纯上游模板，但仍然只是“最小接入骨架”，还不是完整业务示例。

## 本地构建

在 `Puer-Project` 目录下可使用：

```bash
npm install
npm run build:ts
```

如果需要在编辑器联调热更新：

```bash
npm run watch:ts
```

## 下一步

下一步会在这个目录内继续做：

1. 跑通 `bootstrap / update / shutdown`
2. 验证 Unity 示例内的构建与 Resources 同步链路
3. 逐步补资源桥接与验证报告
4. 再决定是否升级到真正的裸模块导入

如果要继续接入，请优先阅读：

- [Unity 接入方案](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-puerts-demo-integration-plan.zh-CN.md)
- [交接文档](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)
