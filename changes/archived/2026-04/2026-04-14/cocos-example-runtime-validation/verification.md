---
feature: cocos-example-runtime-validation
created: 2026-04-14
status: verifying
optional_steps:
  - code_review
passed_optional_steps:
  - code_review
---

## 自动验证

- [x] `ospec status .` 可正常返回，仓库处于 initialized + change-ready 状态
- [x] `ospec changes status .` 可正常返回，并指出当前 active change 为 `cocos-example-runtime-validation`
- [x] `npm run build-script:cocos` 通过
  - 已通过 `checkInterfaceJsDoc`
  - 已通过 `checkAdapterExports`
  - 已通过 `checkMojibake`
  - 已通过回归测试
  - 已完成 `rollup / uglify / buildDts / docsApi`
  - 记录到一个非阻塞 warning：`Could not empty the output directory .../docs/api`
- [x] `node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js` 通过
  - 本地包同步完成
  - 示例工程执行 `npm install --no-save file:libs/fl-framework` 成功
- [x] `node .ospec/tools/build-index-auto.cjs build`
- [x] `ospec progress changes/active/cocos-example-runtime-validation`
- [x] `ospec verify changes/active/cocos-example-runtime-validation`

## 需求验收

- [x] 本轮 change 已明确以 `examples/cocos/cocos-start-template` 作为验证底座
- [x] 已生成首份示例工程运行验证报告
- [x] 已把结论回流到缺口台账与 handoff
- [x] 已明确“示例工程验证”和“真实项目验证”不是同一口径

## 静态 / 构建证据

- [x] `dist/fl-framework.mjs` 与示例工程本地包 `.d.ts` 已包含 `getCocosFrameworkUICamera`
- [x] 示例入口 [framework-entry.ts](../../../../../examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts) 已接入：
  - `CocosFrameworkDriver`
  - `closeTopmostResponsiveCocosUI`
  - `getCocosFrameworkUICamera` 访问
  - 全局按键 `P / O / T / ESC / Back`
- [x] 示例配置 [template-config.ts](../../../../../examples/cocos/cocos-start-template/assets/scripts/template-config.ts) 已定义：
  - `Page / HUD / Popup / Overlay / Toast` 分层
  - `maskPolicy / modalPolicy / closePolicy`
  - Popup / Overlay 的 `freezeBelow`

## 当前结论

- 当前 change 已从模板状态推进到“可审阅、可追溯”的验证状态
- 当前仓库侧自动化证据已经补齐，能证明 Cocos 示例工程的构建、同步和入口接线链路成立
- 当前不能把这份结论写成“Cocos 真实项目已验证完成”
- 剩余未覆盖项是：
  - Cocos Editor 实际运行截图 / 录屏证据
  - 真实项目侧资源释放、长链路 UI、Entity、Network 验证
  - 更贴近商业项目的人工交互与压测样本
