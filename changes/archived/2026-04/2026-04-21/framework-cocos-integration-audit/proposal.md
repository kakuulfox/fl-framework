---
name: framework-cocos-integration-audit
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - src/base
  - src/procedure
  - adapter/cocos
  - examples/cocos/cocos-start-template
  - tests/regression
flags:
  - cross_module
  - high_risk
  - multi_file_change
---

## 背景

当前 Cocos 示例工程已经完成“框架启动 -> 闪屏 UI -> 首页 -> 框架说明 UI”的范例化接入，并且 `cocos-start-template` 已从子仓库 gitlink 转为根仓库内联目录。下一步优先级不是继续扩展示例 UI，而是确认框架本体与 Cocos 接入链路是否真正可靠：核心运行时、Cocos adapter、发布产物、示例工程配置和运行入口需要能相互闭环。

这个 change 聚焦“检测与补齐框架本身和 Cocos 接入风险”。如果发现缺口，优先修复框架/adapter/接入协议层的问题，而不是继续做界面外观打磨。

## 目标

- 建立一套面向框架本体和 Cocos 接入的验收清单。
- 验证核心模块、Cocos adapter、导出产物、示例工程依赖模式之间没有明显断链。
- 识别 Cocos 接入中的阻塞问题、声明问题、运行时风险和文档缺口。
- 必要时补齐回归测试、adapter 测试或示例接入脚本，让后续 UI/业务示例建立在可靠底座上。

## 范围

**涉及：**
- 根框架构建、导出、回归测试。
- `adapter/cocos` 的 bootstrap、UI camera、资源、UI、实体、网络、freeze 接入边界。
- `examples/cocos/cocos-start-template` 对框架的接入方式、配置、import-map、本地包同步脚本、启动入口。
- Cocos 示例工程中与框架接入直接相关的脚本和配置。
- 必要的测试、文档和技能索引更新。

**不涉及：**
- 继续重做说明页视觉、布局或动效。
- 增加新的业务 UI 页面。
- fresh clone / 新机器环境完整验收。
- Cocos 编辑器缓存、`library/`、`temp/`、`node_modules/` 生成产物入库。

## 验收标准

- [ ] 根框架核心检查通过：adapter export、回归测试、必要构建。
- [ ] Cocos adapter 接入路径有明确测试覆盖或验证记录。
- [ ] 示例工程接入路径明确：框架入口、配置、UI 注册、Procedure 流程和资源地址可追踪。
- [ ] 发布产物与示例工程引用方式一致，不存在明显的 import-map / 本地包断链。
- [ ] 如发现问题，已修复或记录为明确 backlog，并说明是否阻塞继续做示例功能。
- [ ] `verification.md` 记录实际执行命令、结果和残留风险。
