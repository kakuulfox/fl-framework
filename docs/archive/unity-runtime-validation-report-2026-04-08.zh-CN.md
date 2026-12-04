# Unity 示例工程运行验证报告

> 验证日期：2026-04-08
> 验证对象：`examples/unity/puerts-start-template`
> 关联 change：`changes/active/unity-example-runtime-validation`
> 关联 baseline：[unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md)
> 关联模板：[unity-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-report-template.zh-CN.md)

## 1. 基本信息

- 验证人：Codex
- 项目名称：Unity `puerts` start template（仓库内示例）
- 框架状态：已完成 `bootstrapUnityFramework + UnityFrameworkDriver` 收敛
- Unity 版本：待在 Unity Editor 内补录
- 运行平台：Windows，本轮仅完成仓库侧 CLI 验证
- 宿主桥接形态：`Puerts + Resources + vendor mirror`

## 2. 本轮验证范围

本轮只验证当前环境里能直接执行的部分：

- Unity profile 构建链路
- 示例工程 TypeScript 编译与 vendor 同步链路
- 示例入口是否已经切到 `UnityFrameworkDriver + bootstrapUnityFramework`
- 报告、台账与 handoff 是否能围绕这一事实形成可继续推进的闭环

本轮没有完成的部分：

- Unity Editor 场景内真实运行
- 运行态资源加载结果截图
- 运行态 UI / Entity 高频行为
- 运行态 Network 行为
- 运行态资源释放与诊断快照采样

## 3. 已执行验证

### 3.0 Unity Editor 首次场景运行

- 证据来源：用户提供的 Unity Console 截图
- 实际结果：
  - 输出 `[UnityExample] fl-framework bootstrap complete.`
  - 输出 `[UnityExample] framework driver start.`
  - 说明示例工程的 `bootstrap + driver` 生命周期链路已经在 Unity 运行态被真正触发
  - 同时出现首个运行态错误：
    - `asset smoke test threw error`
    - `Value cannot be null. Parameter name: systemType`
- 当前判断：
  - 不是框架启动失败
  - 是示例工程里 `Resources.Load(path, type)` 的类型参数被错误传成了二次包装后的空值
- 处理结果：
  - 已在示例入口修复 smoke test 传参
  - 已补示例桥接兼容逻辑，统一兼容 `CS.UnityEngine.TextAsset` 和误传的 `puerts.$typeof(...)`
- 结论：部分通过，且已形成可复测修复

### 3.1 OSpec 仓库状态检查

- 执行：
  - `ospec status .`
  - `ospec changes status .`
- 结果：
  - 仓库已初始化、处于 change-ready 状态
  - 本轮建 change 前没有 active change
- 结论：通过

### 3.2 Unity profile 构建链路

- 执行：`npm run build-script:unity`
- 实际结果：
  - `checkInterfaceJsDoc` 通过
  - `checkAdapterExports` 通过
  - `checkMojibake` 通过
  - `regressionTest` 全量通过
  - `rollup / uglify / buildDts / docsApi` 通过
- 结论：通过

### 3.3 Unity 示例工程编译与 vendor 同步

- 执行：`examples/unity/puerts-start-template/Puer-Project` 下 `npm run build:ts`
- 实际结果：
  - 示例 TypeScript 编译通过
  - Unity profile vendor 已同步到 `Resources/vendor`
  - 重新生成后的 `framework-entry.mjs` 能识别 `UnityFrameworkDriver`
- 结论：通过

### 3.4 示例入口架构检查

- 证据：
  - [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/unity/puerts-start-template/Puer-Project/src/framework-entry.ts)
  - [framework-entry.mjs](/E:/project/cocos/workspace/godmud/fl-framework/examples/unity/puerts-start-template/Assets/Samples/TSBehaviour/Resources/framework-entry.mjs)
- 当前事实：
  - 入口已使用 `UnityFrameworkDriver`
  - 生命周期驱动已改为 `driver.update()` / `driver.shutdown()`
  - bootstrap 已改为 `driver.bootstrap({...})`
- 结论：通过

### 3.5 Smoke Test 运行态修复

- 修复文件：
  - [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/unity/puerts-start-template/Puer-Project/src/framework-entry.ts)
- 修复内容：
  - `assetModule.loadAssetAsync(..., CS.UnityEngine.TextAsset)` 改为直接传 C# 类型构造体
  - `UnityExampleResourcesAssetBridge.loadResources()` 新增 `resolveUnityAssetType()`，兼容两种传参形态
- 本地结果：
  - 示例 `npm run build:ts` 已重新通过
  - 生成的 `Resources/framework-entry.mjs` 已同步到最新修复版本
- 结论：修复已落盘，等待 Unity Editor 内重新运行确认

### 3.6 Unity Editor 修复后复测

- 证据来源：用户提供的第二次 Unity Console 截图
- 实际结果：
  - 截图中仍可见 `[UnityExample] framework driver start.`
  - 控制台错误数为 `0`
  - 上一次出现的 `Value cannot be null. Parameter name: systemType` 未再次出现
  - 截图中可见持续的业务请求日志，说明示例场景在继续运行
- 当前判断：
  - `Resources.Load(path, type)` 的空类型参数问题已修复
  - 框架启动与运行主循环没有被该问题阻断
  - 该截图已经证明“修复后不再报错”
- 结论：通过复测

### 3.7 Smoke Test 成功加载日志

- 证据来源：用户提供的 Unity Console 搜索截图
- 实际结果：
  - 出现日志：
    - `[UnityExample] asset smoke test loaded BillingMode.json: {"androidStore":"GooglePlay"}`
- 当前判断：
  - `BillingMode.json` 已在 Unity 运行态被真实加载
  - `UnityExampleResourcesAssetBridge + UnityExampleResourcesAddressResolver` 的最小资源链路已经打通
  - 这意味着 Unity 示例工程当前至少已经跑通：
    - `bootstrap`
    - `driver start`
    - `loadAssetAsync`
    - `Resources.Load`
    - `TextAsset` 读取
- 结论：通过

## 4. 当前未完成项

以下内容必须在 Unity Editor / 实际场景运行态继续补证据：

### 4.1 启动与场景内生命周期

- 待验证点：
  - 场景真实运行时 `JsStart / JsUpdate / JsOnDestroy` 是否与 driver 正常联动
  - 场景切换或对象销毁时是否有异常日志

### 4.2 资源桥接与 `Resources.Load`

- 待验证点：
  - `UnityExampleResourcesAddressResolver` 的 `bundleName + assetName` 映射是否符合场景内实际资源布局

### 4.3 UI / Entity / Network

- 待验证点：
  - 示例里还没有完整业务级 UI / Entity / Network 场景，需要在真实场景内继续补最小演示用例
  - 当前只能确认 helper/driver/入口链路已接好，不能声称运行态行为已通过

### 4.4 资源释放与诊断

- 待验证点：
  - Unity 侧 `UnityAssetReleaseBackend` 需要结合真实加载/释放行为观察
  - 当前没有运行态 diagnostics 采样证据

## 5. 问题与阻塞

| 编号 | 分类 | 严重级别 | 现象 | 当前判断 | 状态 |
|------|------|---------|------|---------|------|
| 1 | 宿主桥接问题 | P2 | 首次 Unity 运行态 smoke test 因 `systemType` 为空报错 | 已确认是示例层类型传参问题；修复后已完成无报错复测并拿到成功加载日志 | 已关闭 |
| 2 | 验证阻塞 | P2 | 当前 CLI 环境只能完成仓库侧构建和编译验证，无法直接采集更深层 Unity Editor 场景运行态证据 | 不是框架缺陷，是当前验证环境边界 | 进行中 |

## 6. 本轮结论

- 总体结论：部分通过
- 已通过部分：
  - Unity 运行态已确认 bootstrap 和 driver start 真实触发
  - smoke test 的 `systemType` 空值报错已修复并完成一次无报错复测
  - `BillingMode.json` 成功加载日志已获得直接证据
  - Unity profile 构建链路
  - 示例工程编译链路
  - vendor 同步链路
  - driver/bootstrap 入口收敛
- 未通过或未完成部分：
  - 运行态资源、UI、Entity、Network、释放诊断证据

## 7. 下一步建议

1. 在 Unity Editor 中直接打开 `examples/unity/puerts-start-template`，执行场景运行验证
2. 补最小 UI / Entity / Network 演示用例
3. 补运行态资源释放与 diagnostics 采样
4. 根据运行态结果继续更新本报告与 `framework-gap-backlog`
