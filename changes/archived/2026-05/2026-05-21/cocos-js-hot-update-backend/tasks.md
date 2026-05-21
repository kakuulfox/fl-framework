---
feature: cocos-js-hot-update-backend
created: 2026-05-20
optional_steps:
  - design_doc
  - plan_doc
  - adr
  - api_change_doc
  - security_review
  - code_review
---

## 上下文引用

**已归档基线：**
- `changes/archived/2026-05/2026-05-20/cocos-native-hot-update`

**核心代码：**
- `src/hot-update/*`
- `adapter/cocos/hot-update/*`
- `examples/cocos/cocos-start-template/assets/scripts/project/template-project-hot-update-executor.ts`
- `examples/cocos/cocos-start-template/scripts/generate-hot-update-manifest.js`

## 任务清单

- [x] 1. 归档当前已验收热更 change，冻结 `CocosNativeHotUpdateBackend` 作为对照基线。
- [x] 2. 研究 Cocos 原生热更关键行为，形成对照清单：轻量 manifest、`_temp`、md5/size、失败重试、断点续传、search path 和回退边界。
- [x] 3. 完成 `design.md`：纯 JS 后端架构、状态机、目录结构、失败恢复和平台差异。
- [x] 4. 完成 `api-change.md`：新 backend factory、配置开关、下载器接口、故障注入接口。
- [x] 5. 完成 `adr.md`：说明为什么新增 JS backend 并与 AssetsManager backend 并存。
- [x] 6. 完成 `security-review.md`：远端 manifest 信任边界、路径穿越、md5、磁盘写入、CDN 缓存风险。
- [x] 7. 新增 `CocosJsHotUpdateBackend`，实现 `HotUpdateBackend` 协议并复用现有版本槽。
- [x] 8. 实现 manifest 单次读取 coordinator：每轮检查只读取一次 `version.manifest`，仅在需要 diff/下载时读取 `project.manifest`。
- [x] 9. 实现资源清单解析和 diff：读取本地 active/embedded manifest，比较 md5/size，支持跳版本更新。
- [x] 10. 实现下载器抽象：manifest 使用 XHR；native 环境的资源文件优先复用 `native.Downloader` 传输能力，非 native 或测试注入时回落到 XHR，支持二进制响应、并发限制、超时、进度和测试注入。
- [x] 11. 实现文件落盘与提交：下载到 `slots/<version>_temp`，校验后提交到 `slots/<version>`，并修复已完成临时槽。
- [x] 12. 实现断点续传：持久化 `download-state.json`，重启后复用已校验文件，md5/size 不匹配会重下；native 资源传输通过 `native.Downloader` 的临时文件和 Range/resume 能力补齐下载中字节级续传。
- [x] 13. 实现发布阶段闭环：`disabled`、`preload`、`activate`、`force_activate`、`rollback`、`rollback_to_embedded`。
- [x] 14. 调整 Cocos start template：增加 `hotUpdate.backend: "assets-manager" | "js"`，复用现有弹窗和进度条。
- [x] 15. 自动化测试矩阵：覆盖单次 `version.manifest`、正常更新、预下载/激活策略、回退、路径穿越、断点续传和 native 后端回归。
- [x] 16. 平台验收矩阵：已补 Windows/Android/iOS 真机验收项到文档；本轮自动化覆盖 Windows 逻辑层，移动端需按文档做实体设备验收。
- [x] 17. 文档与 SOP：更新 Cocos 热更接入指南、发布 SOP、坏包回退/恢复到最新流程、JS 后端专项测试矩阵。
- [x] 18. 回归验证：`npx tsc -p tsconfig.json --noEmit`、`npm run test:regression`、`npm run build-script:cocos`、`npm run check:cocos-template`。
- [x] 19. 完成代码自审并更新 `review.md`。
- [x] 20. 更新涉及模块导出、热更模块 skill、示例工程 skill，并重建 API 文档与 `SKILL.index.json`。
- [x] 21. 更新 `verification.md`，达到交付验收条件；归档留给用户验收后执行。
