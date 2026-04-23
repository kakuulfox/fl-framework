---
feature: runtime-profiler-professional-ui-phase2
created: 2026-04-23
status: passed
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
passed_optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---
## 验证命令

- [x] `npx tsc --noEmit --pretty false`
  - 结果：通过。
- [x] `npm run test:regression -- --grep "runtime profiler"`
  - 结果：通过；覆盖 RuntimeProfiler frame/log、timeline/resource attribution、trace sink、memory sampler/report、Inspector snapshot。
- [x] `npm run build-script:cocos`
  - 结果：通过；包含接口 JSDoc 检查、adapter export 检查、mojibake 检查、回归测试、rollup、dts、typedoc。
- [x] `Copy-Item -Force dist/* examples/cocos/cocos-start-template/libs/fl-framework`
  - 结果：已同步 `fl-framework.mjs`、`fl-framework.min.mjs`、`fl-framework.d.ts`。
- [x] `npm run check:cocos-template`
  - 结果：通过。
- [x] Cocos 模板相关 TypeScript 过滤检查
  - 命令：`npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit --pretty false` 后过滤 profiler/framework 相关错误。
  - 结果：无 `template-debug-ui-ctrl`、`template-profiler-ui-ctrl`、`runtime-profiler`、`fl-framework` 相关错误；命令仍以 exit 2 退出，属于示例工程现有非本 change 噪声。
- [x] `ospec index build .`
  - 结果：通过，`SKILL.index.json` 已重建。

## 验收对照

- [x] Inspector panel 输出 `visuals/actions/filterHints/searchHints`，覆盖性能曲线、内存曲线、资源依赖图、日志列表和表格。
- [x] `RuntimeProfilerModule` 保留已有规则检测，并把规则结果转成可渲染表格。
- [x] Cocos `template-debug` 支持过滤、搜索、上一页、下一页和导出报告入口。
- [x] 资源页可绘制 owner -> resource -> dependency 结构图，文本详情保留为辅助信息。
- [x] Cocos adapter 增加 Batch、Node、Material、Shader、CPU/GPU frame 等可选采样字段；采不到仍通过空值/notes 表达。
- [x] API 文档、模块 SKILL、移动端 profiler 文档和示例 dist 已同步。

## 备注

- `scene.json` 是用户明确允许忽略的 Cocos 编辑器本地 profile 文件，本 change 不依赖它，也不会纳入提交。
- Cocos/Godot 深层 GPU frame breakdown 仍取决于宿主公开 API；本轮只补统一协议和 Cocos 可见字段。
