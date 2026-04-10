# FL-Framework 架构与维护文档
> 更新时间：2026-04-07
> 适用对象：框架维护者、开发者、接手的新 AI

## 1. 文档目标
这份文档用于回答 4 个问题：
1. 当前框架架构怎么组织
2. 为什么坚持单入口导出模型
3. 当前已经完成了哪些工程化稳定化工作
4. 接下来应该沿着什么方向继续优化

如果是在新电脑或新对话里接手，建议先读：
- `src/fl-framework-core.ts`
- `src/entries/fl-framework.cocos.ts`
- `gulpfile.js`
- `tests/regression/index.ts`
- `docs/framework-handoff.zh-CN.md`

## 2. 当前架构分层
### 2.1 核心基础层
目录：
- `src/base`
- `src/util`

职责：
- 模块生命周期
- 框架启动与更新调度
- 引用池
- 事件系统
- 异步任务基础设施
- 日志
- 常用结构与类型

### 2.2 功能模块层
目录：
- `src/asset`
- `src/ui`
- `src/entity`
- `src/network`
- `src/http`
- `src/fsm`
- `src/procedure`
- `src/task`
- `src/object-pool`
- `src/localization`
- `src/mvvm`
- `src/event`

职责：
- 暴露引擎无关的公共能力
- 通过 helper / interface 把引擎差异留在边界层
- `task` 当前仍保留宽边界兼容导出；基础任务设施已新增 `taskInfra` 作为更清晰的公开别名

### 2.3 适配器层
目录：
- `adapter/common`
- `adapter/cocos`
- `adapter/unity`
- `adapter/godot`

职责：
- 对接引擎宿主能力
- 提供 bootstrap、helper、bridge
- 把资源 / UI / Entity / 网络能力接入核心模块

### 2.4 入口发布层
目录：
- `src/entries`

职责：
- 为不同构建 profile 提供发布入口
- 控制最终 `.mjs` / `.d.ts` 的公开面

## 3. 单入口导出为什么不能动摇
项目组真实使用方式是：

```ts
import { xxx } from "fl-framework";
```

而不是：

```ts
import { xxx } from "fl-framework/src/xxx";
```

因此维护时的最高优先级不是“目录重构看起来多漂亮”，而是：
- 根入口是否稳定
- `.d.ts` 是否可消费
- API 文档是否与发布产物一致
- 适配器是否围绕公开契约开发

关键文件：
- [src/fl-framework-core.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework-core.ts)
- [src/entries/fl-framework.cocos.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.cocos.ts)
- [src/fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts)

## 4. 当前导出策略
### 4.1 核心导出
`src/fl-framework-core.ts` 当前负责：
- 公开高频基础能力
- 公开模块命名空间
- 作为适配器和项目层共享的核心入口

补充：
- `taskInfra` 已作为任务基础设施别名导出，用于承载 `FLAsyncTaskQueue`、`TaskPool`、`ITaskAgent` 等底层能力
- 建议新示例与新项目优先用 `taskInfra` 表达基础设施语义，继续保留 `task` 做兼容

### 4.2 profile 导出
当前支持：
- `core`
- `cocos`
- `unity`
- `godot`
- `all`

由 `gulpfile.js` 按 `FRAMEWORK_PROFILE` 选择入口文件。

补充：
- 默认 `src/fl-framework.ts` 当前仍绑定 Cocos profile，这是兼容策略
- `profile` 是构建产物概念，不是项目组源码深路径导入概念
- 项目组源码导入方式仍应保持 `import { xxx } from "fl-framework"`

### 4.3 当前边界现状
项目侧导入模型已经统一。
但仓库内部适配器仍有一部分直接引用：

```ts
import { asset, net, ui } from "../../src/fl-framework-core";
```

这说明：
- 对外契约已经统一
- 仓库内部边界仍有继续收敛空间

当前补充状态：
- 适配器对外导出面已经收敛到显式 facade 白名单
- Unity / Godot 已统一补齐 `bootstrap + driver` 生命周期入口
- 示例与项目侧应继续坚持只从 `fl-framework` 单入口消费，不依赖源码深路径

## 5. 构建链路
当前标准构建命令：

```bash
npm run build-script:cocos
```

本质是：

```bash
node scripts/run-gulp-build.js cocos
```

### 5.1 当前 `gulp` 顺序
1. `checkInterfaceJsDoc`
2. `checkAdapterExports`
3. `checkMojibake`
4. `buildJs`
5. `regressionTest`
6. `cleanLegacyArtifacts`
7. `rollup`
8. `uglify`
9. `buildDts`
10. `docsApi`

### 5.1.1 构建实现注意点
- `buildJs` 当前不再通过 `gulp-typescript -> gulp.dest` 落盘，而是直接调用本地 `tsc --outDir build`
- `uglify` 当前不再通过 `gulp-rename / gulp-uglify-es` 的 Vinyl 流写入，而是直接调用 `terser` 读写 `fl-framework.mjs`

这样处理的原因：
- 避免旧版 `vinyl-fs / clone-stats` 在 Node 新版本下触发 `DEP0180 fs.Stats constructor is deprecated`
- 保持 `build/`、`dist/`、`docs/api/` 产物结构不变，不影响项目侧消费方式

### 5.2 当前产物
- `dist/fl-framework.mjs`
- `dist/fl-framework.min.mjs`
- `dist/fl-framework.d.ts`
- `dist/types/**/*`
- `dist/profiles/<profile>/*`
- `docs/api`

## 6. 当前自动化约束
### 6.1 JSDoc
脚本：
- `scripts/check-interface-jsdoc.js`

要求：
- 接口必须有 JSDoc
- 接口成员必须有中文摘要
- 方法参数必须有 `@param`
- getter / 非 `void` 返回必须有 `@returns`

### 6.2 乱码检查
脚本：
- `scripts/check-mojibake.js`

作用：
- 扫描源码、适配器、文档、脚本、测试中的异常字符
- 当前不再对 `src/ui` / `src/entity` 做整文件豁免，避免真实乱码被构建链漏检
- 除 replacement character 外，已补充常见 UTF-8 错码中文片段检测，避免“看起来是中文、实际是乱码”的注释漏检
- `docs/api` 属于生成产物，不参与构建前置乱码检查，避免旧产物阻塞新一轮构建
- `examples` 已纳入源码检查范围，但 `examples/**/library` 与 `examples/**/Library` 这类引擎缓存目录已排除，不作为源码乱码治理目标

补充阅读：
- [source-encoding-maintenance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/source-encoding-maintenance.zh-CN.md)

### 6.3 适配器导出检查
脚本：
- `scripts/check-adapter-exports.js`

作用：
- 防止 `adapter/*/index.ts` 的导出目标丢失或路径失效

## 7. 已经落地的重要工作
### 7.1 构建稳定化
已完成：
- `gulp` 链路全绿
- `rollup` 正常
- `uglify` 正常
- `.d.ts` 正常
- `typedoc` 正常
- 已移除当前主构建链中的 `DEP0180` 告警

### 7.2 文档与注释治理
已完成：
- 中文 JSDoc 清理
- 接口注释自动化检查
- API 文档自动生成
- 文档逐步中文化
- 已修复 `asset / ui / entity / base module` 公开接口中的残留乱码注释
- 已修复 `FLAssetModule.registerRuntimeAsset` 的实现层公开注释，避免继续污染 `.d.ts` 与 `docs/api`

### 7.3 关键功能修复
近阶段重要修复包括：
- HTTP 请求结果与销毁回归补齐
- 网络通道状态、心跳、RPC、关闭回收回归补齐
- UI / Entity 显示或关闭失败时的回滚与回收修复
- 对象池零值配置与边界行为修复
- Procedure 初始化 / 重初始化 / 销毁路径修复
- TaskManager 异常聚合与继续清理修复
- FSM 创建失败、切换失败、销毁失败路径修复
- 默认日志增加时间前缀
- 资源释放机制与 bundle policy 首轮收口

## 8. 当前模块状态判断
### 8.1 Cocos adapter
状态判断：
- 当前主线适配器
- 最接近真实项目可直接接入
- 已具备 bootstrap、asset、ui、entity、network 主干能力

接下来优先验证：
- 真实项目初始化顺序
- 资源组织约定
- UI / Entity 配置注册表
- 默认网络接入顺序

### 8.2 Unity / Godot adapter
状态判断：
- 架构层已对齐
- profile 构建已打通
- 已具备 `bootstrapUnityFramework / bootstrapGodotFramework`
- 已具备 `UnityFrameworkDriver / GodotFrameworkDriver`
- 工程级接入验证还不够

维护建议：
- 不要把“功能表面差不多”误判为“已经完全可用”
- 新项目或新示例优先走 `bootstrap + driver`，不要再回到手动 `bind + update + shutdown`
- 仍需结合真实宿主工程继续收口

## 9. 当前最值得继续优化的点
### 9.1 `ui-module.ts` / `entity-module.ts`
优先级：高

原因：
- 历史包袱重
- 逻辑复杂
- 是 UI / Entity 的核心主模块

建议策略：
- 不要整文件重写
- 分段清理
- 每次改动都带回归测试

### 9.2 网络项目接入闭环
优先级：高

当前已经补到：
- RPC 语义规范
- proto 接入规范
- 回归矩阵与项目首接验证基线

后续重点：
- network 公开导出面治理
- 真实项目 `GamePb.d.ts` 接入演练

### 9.3 公开契约注释一致性
优先级：高

原因：
- `.d.ts` 与 `docs/api` 直接面向项目组消费
- 公开接口一旦出现乱码，构建虽然可能成功，但对外契约会立即降质
- 这一问题已经证明不能只依赖人工肉眼，需要前置脚本兜底

维护要求：
- 所有新增 public interface / public method / adapter public API 必须带中文 JSDoc
- 如果修改的是公开接口，同时要关注 `dist/*.d.ts` 与 `docs/api` 的可读性
- 继续维护 `checkInterfaceJsDoc` 与 `checkMojibake`，不要让“脚本全绿但文档仍脏”再次出现
- 自定义包头差异桥接验证

### 9.3 Unity / Godot 工程级验证
优先级：中高

原因：
- 结构已齐
- 真正风险在工程接入阶段

## 10. 维护原则
- 优先保证单入口导出稳定
- 新增公开接口必须补中文 JSDoc
- 每轮改动优先配回归验证
- 文档、计划、测试报告要同步更新
- 对真实项目有长期价值的能力再进入公开面

## 11. 推荐阅读顺序
如果明天换电脑或换 AI 接手，推荐顺序：
1. `docs/framework-handoff.zh-CN.md`
2. `docs/project-usage-guide.zh-CN.md`
3. `docs/asset-release-spec.zh-CN.md`
4. `docs/network-rpc-sequence-and-proto-spec.zh-CN.md`
5. `docs/network-rpc-sequence-and-proto-plan.zh-CN.md`
6. `tests/regression/index.ts`
