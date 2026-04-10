# Unity Puerts Start Template

这是仓库内的 Unity + Puerts 最小接入示例工程。

## 目录定位

这个示例当前用于两件事：

1. 作为 Unity 侧首轮 `fl-framework` 接入与验证底座
2. 作为后续 Unity 示例工程继续演进的基础目录

## 来源说明

该目录基于用户本地提供的 `puerts` 官方示例工程整理而来：

`E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template`

为了避免把 Unity 缓存与生成物带入仓库，当前只保留了最小必要目录：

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

## 当前接入方式

这个示例仍然沿用 `puerts` 的基础运行方式：

- 使用 `TSBehaviour`
- 使用 `DefaultLoader`
- 使用 `Resources/*.mjs` 作为运行时模块加载方式

在此基础上，仓库内已经补上了最小框架接入骨架：

- `Puer-Project/src/framework-entry.ts`
  - 使用 `UnityFrameworkDriver + bootstrapUnityFramework`
  - 负责框架启动、逐帧更新、关闭
- `Puer-Project/src/rotate.ts`
  - 兼容旧场景配置的转发层
- `Puer-Project/build-script/compile-and-move.js`
  - 编译示例 TypeScript，并同步 Unity profile 的框架运行时产物
- `Puer-Project/build-script/framework-vendor.js`
  - 把 `dist/profiles/unity/fl-framework.mjs` 同步到 `Resources/vendor`
- `Puer-Project/src/vendor/fl-framework.d.ts`
  - 指向仓库内 Unity profile 的类型定义
- `Puer-Project/Typing`
  - 本地化后的 `puerts` Typing 目录
- `LocalPackages/com.tencent.puerts.core`
  - 本地化后的 Unity `puerts` 包

它现在已经不是纯上游模板，而是“框架最小接入示例”。
但它仍然不是完整业务示例，当前重点是验证接入链路，而不是演示完整项目结构。

## 本地构建

在 `Puer-Project` 目录下执行：

```bash
npm install
npm run build:ts
```

如果需要在编辑器联调热更新：

```bash
npm run watch:ts
```

## 构建链路说明

`npm run build:ts` 会按以下顺序执行：

1. 编译 `Puer-Project/src/**/*.ts`
2. 把编译结果同步到 `Assets/Samples/TSBehaviour/Resources`
3. 把仓库 `dist/profiles/unity/fl-framework.mjs` 同步到 `Resources/vendor`
4. 为 `puerts DefaultLoader` 写入本地 shim

因此，如果框架本体有更新，建议先在仓库根目录执行 Unity profile 构建，再回到示例工程执行 `npm run build:ts`。

## 下一步建议

这个示例后续建议继续沿着下面的顺序推进：

1. 验证 `bootstrap / update / shutdown` 生命周期链路
2. 验证 Unity profile 产物同步与 `Resources` 加载链路
3. 逐步补资源桥接、网络桥接与验证报告
4. 视需要再升级到更完整的项目模板

如果要继续接入，建议先阅读：

- [Unity 接入方案](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-puerts-demo-integration-plan.zh-CN.md)
- [项目使用指南](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
- [交接文档](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)
