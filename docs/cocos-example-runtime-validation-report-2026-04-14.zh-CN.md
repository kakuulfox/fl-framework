# Cocos 示例工程运行验证报告

> 验证日期：2026-04-14
> 验证对象：`examples/cocos/cocos-start-template`
> 关联 change：`changes/active/cocos-example-runtime-validation`
> 结论口径：本报告只证明“仓库内 Cocos 示例工程接入验证”已形成闭环，不等同于业务项目级验证完成

## 1. 基本信息

- 验证人：Codex（仓库侧自动验证）
- 项目名称：`cocos-start-template`
- 框架版本：`fl-framework@1.2.2`
- Cocos Creator 版本：`3.8.7`
- 运行平台：Windows 仓库环境
- 接入方式：`libs/fl-framework` 本地包同步 + 示例工程 `npm install --no-save file:libs/fl-framework`

## 2. 本轮范围

本轮验证聚焦于“示例工程接入底座是否成立”，不做真实商业项目结论扩展。覆盖内容如下：

- Cocos profile 构建是否可通过
- 示例工程本地包同步是否可通过
- `uiCamera` 公开能力是否进入构建产物与示例包
- 示例入口是否已接到 `driver + bootstrap + 分层 UI + 快捷键关闭`
- 文档是否已把本轮结论沉淀到报告、backlog 与 handoff

## 3. 已执行命令

### 3.1 `ospec status .`

结果：
- 仓库已初始化
- 当前存在 1 条 active change：`cocos-example-runtime-validation`
- 该 change 在执行前处于 `draft`，说明需要补 proposal / verification / review 收口

### 3.2 `ospec changes status .`

结果：
- 当前 active change 为 `cocos-example-runtime-validation`
- 执行前 warning 主要来自 `tasks.md` 与 `verification.md` 仍有未完成项

### 3.3 `npm run build-script:cocos`

结果：
- `checkInterfaceJsDoc` 通过
- `checkAdapterExports` 通过
- `checkMojibake` 通过
- 回归测试通过
- `rollup / uglify / buildDts / docsApi` 完成
- 存在 1 条非阻塞 warning：`Could not empty the output directory .../docs/api`

判断：
- 这说明当前 Cocos profile 的仓库侧构建链路是通的
- warning 不影响本轮示例工程验证结论，但后续仍建议观察 `docs/api` 目录占用问题

### 3.4 `node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js`

结果：
- 重新触发了 Cocos profile 构建
- 已同步本地包到 `examples/cocos/cocos-start-template/libs/fl-framework`
- 示例工程执行 `npm install --no-save file:libs/fl-framework` 成功
- 脚本输出表明当前方案为：`libs/fl-framework + import-map 编辑器桥接`

判断：
- 本地包同步链路成立
- 示例工程已经能消费仓库最新的 Cocos 构建产物

## 4. 静态接线证据

### 4.1 `uiCamera` 能力已进入构建产物

证据：
- `dist/fl-framework.mjs` 包含 `getCocosFrameworkUICamera`
- `dist/fl-framework.d.ts` 暴露 `autoCreateUICamera / uiCameraOptions / getCocosFrameworkUICamera`
- 示例工程本地包 `examples/cocos/cocos-start-template/libs/fl-framework/fl-framework.d.ts` 同样包含这些声明

结论：
- `uiCamera` 相关接口已经不是只存在于源码层，而是进入了示例工程实际消费的包产物

### 4.2 示例入口已接入新链路

证据：
- [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts) 已继承 `CocosFrameworkDriver`
- 入口已调用 `bootstrap(...)`
- 入口已通过 `cocosAdapter.getCocosFrameworkUICamera` 读取框架 UI 相机
- 入口已绑定 `P / O / T / ESC / Back` 快捷键

结论：
- 示例工程入口已经接到当前框架推荐的 `driver + bootstrap + uiCamera` 方案

### 4.3 示例 UI 分层配置已就位

证据：
- [template-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/template-config.ts) 已定义：
  - `Page / HUD / Popup / Overlay / Toast`
  - `maskPolicy`
  - `modalPolicy`
  - `closePolicy`
  - Popup / Overlay 的 `freezeBelow`

结论：
- 商业 UI 框架规格里的核心分层概念已经在 Cocos 示例工程中有了可消费配置，不再只是设计文档

## 5. 覆盖结论

### 5.1 已覆盖

- [x] Cocos profile 构建
- [x] 示例工程本地包同步
- [x] `uiCamera` 构建产物暴露
- [x] 示例入口接线
- [x] UI 分层与快捷键入口的静态配置收口
- [x] 验证报告、缺口台账、handoff 回流

### 5.2 未覆盖

- [ ] Cocos Editor 实际运行截图或录屏证据
- [ ] UI 高频开关的人肉压测
- [ ] 真实项目中的资源释放诊断样本
- [ ] 真实项目中的 Entity / Network 长链路验证
- [ ] 真机或多平台运行验证

## 6. 问题清单

| 编号 | 分类 | 严重级别 | 现象 | 初步判断 | 状态 |
|------|------|---------|------|---------|------|
| COCOS-EXAMPLE-001 | 增强项 | P3 | `docsApi` 阶段提示无法清空 `docs/api` 输出目录，但构建最终成功 | 当前更像本地文件占用或目录清理不彻底，不阻塞示例工程验证 | 持续观察 |
| COCOS-EXAMPLE-002 | 适配器缺口 | P2 | 本轮只有仓库侧自动化与静态接线证据，仍缺编辑器运行态与业务项目样本 | Cocos 示例工程验证已成立，但业务项目级验证尚未开始闭环 | 进行中 |

## 7. 本轮结论

- 总体结论：有条件通过
- 是否证明 Cocos 示例工程接入底座成立：是
- 是否证明 Cocos 业务项目级验证完成：否
- 是否已同步到缺口台账：是
- 是否已同步到 handoff：是

建议下一步：
1. 在 Cocos Creator 中补一轮编辑器运行态截图或录屏证据
2. 选择一个实际业务 Cocos 项目，按 [cocos-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-baseline.zh-CN.md) 产出首份业务项目级验证报告
3. 如果业务项目级验证暴露契约或适配层缺口，再新开独立 spec / plan，而不是继续塞回本报告
