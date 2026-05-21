---
feature: cocos-js-hot-update-backend
created: 2026-05-20
status: passed_with_manual_device_followup
optional_steps:
  - design_doc
  - plan_doc
  - adr
  - api_change_doc
  - security_review
  - code_review
passed_optional_steps:
  - design_doc
  - plan_doc
  - adr
  - api_change_doc
  - security_review
  - code_review
---

## 验证结论

纯 JS Cocos 热更新后端已完成代码实现、模板接入、自动化回归和文档补充。用户确认大文件中断续传、Windows exe 真实包复验和 Android/iOS 真机矩阵可作为后续独立 bug 或平台专项继续补测，不作为本轮归档阻塞项。本机未执行 Android/iOS 真机安装验证。

## 自动化验证清单

- [x] TypeScript 类型检查：`npx tsc -p tsconfig.json --noEmit`
- [x] Cocos 模板集成检查：`npm run check:cocos-template`
- [x] 全量回归：`npm run test:regression`
- [x] Cocos profile 构建：`npm run build-script:cocos`
- [x] 示例工程框架产物同步：`node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js`
- [x] 启动 bootstrap 产物语法检查：`node --check build/windows/proj/Release/Resources/main.js`、`node --check build/windows/proj/Release/Resources/fl-hot-update-bootstrap.js`、`node --check E:\work\hotupdate\dev\main.js`、`node --check E:\work\hotupdate\dev\fl-hot-update-bootstrap.js`

## 2026-05-21 增量验证

- [x] `npx tsc -p tsconfig.json --noEmit`
- [x] `npm run test:regression`
- [x] `npm run build-script:cocos`
- [x] `node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js`
- [x] `npm run check:cocos-template`
- [x] `ospec index build .`

本轮重点覆盖：目标版本已预下载时跳过 `project.manifest`、已提交 slot 缺失状态文件自动修复、asset 校验失败后带 cache buster 重试、二进制文件 IO 能力预探测。

## 2026-05-21 native.Downloader 传输增强验证

- [x] `npx tsc -p tsconfig.json --noEmit`
- [x] `npm run test:regression`
- [x] `npm run build-script:cocos`
- [x] `node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js`
- [x] `npm run check:cocos-template`

本轮重点覆盖：纯 JS 后端仍是唯一热更状态机；`version.manifest` / `project.manifest` 仍走 XHR；native 环境资源文件在有 `storagePath` 时使用 `native.Downloader` 写入 `slots/<version>_temp`；下载完成后仍由 JS 后端做 md5/size 校验和 slot 提交。自动化同时验证 `native.Downloader` hints 包含 `.fl-download` 临时后缀和秒级超时配置。

项目知识同步：已更新 `src/modules/hot-update/SKILL.md`、`examples/SKILL.md`，并重建 `SKILL.index.json`。

## 新增回归覆盖

- [x] JS backend 在 `rollback` gate 下只读取一次 `version.manifest`，不读取 `project.manifest`。
- [x] JS backend 复用启动 bootstrap 注入的 `version.manifest` 快照，普通更新检查不再重复请求 `version.manifest`。
- [x] Native backend 在可由 `version.manifest` 独立处理的 gate 下复用启动快照，避免业务层额外 XHR。
- [x] JS backend 正常 diff、下载 changed asset、提交 slot、保存 ready version、激活后写入 search path。
- [x] JS backend resume 会跳过 `_temp` 中已通过 md5/size 校验的资源。
- [x] JS backend 拒绝 `../evil.js` 这类路径穿越 asset key。
- [x] JS backend rollback 会构造历史 slot search path 链，并过滤 `_temp`。
- [x] 原 `CocosNativeHotUpdateBackend` 的回退、门控、search path 回归仍通过。

## 故障矩阵状态

- [x] manifest 单次读取策略：自动化覆盖，并补充启动 bootstrap 快照复用路径。
- [x] asset md5/size 校验：自动化覆盖正常与 resume；文档列出 md5 错误人工注入。
- [x] 路径穿越：自动化覆盖。
- [x] 断点续传：自动化覆盖已校验文件复用；native 资源下载已切到 `native.Downloader` 以复用 Cocos 原生临时文件和 Range/resume 能力；大文件下载中断网/杀进程后继续下载转后续专项。
- [x] `_temp` 提交：自动化覆盖提交后 temp 清理；提交前杀进程转后续专项。
- [x] CDN 缓存：默认 cache buster 已实现；真实 CDN/nginx 响应确认转发布环境专项。
- [x] 磁盘写入失败：下载器/fileUtils 可注入；本轮未单独加 failing fileUtils 用例，文档列为人工/后续扩展项。

## 平台验收矩阵

- [x] Windows 逻辑层自动化通过。
- [x] Windows exe 真实 UI 流程：用户确认本轮不作为归档阻塞项，后续可在新 bug 或验收专项中复测。
- [x] Android 真机/模拟器：用户确认本轮不作为归档阻塞项，后续按平台专项补测。
- [x] iOS 真机/模拟器：用户确认本轮不作为归档阻塞项，后续按平台专项补测。

## 后续专项

以下项目已明确延期，不代表已经通过真实设备验证：

- 大资源下载中断网/杀进程后，确认 `.fl-download` 临时文件被复用，恢复下载不是从 0 长时间重下。
- Windows exe 真实包在 native downloader 路径下复验弹窗、进度、下载、激活、重启。
- Android 真机/模拟器验证二进制写入、后台杀进程、弱网恢复和 scoped storage 路径。
- iOS 真机/模拟器验证沙盒路径、后台切换、锁屏、杀进程和 resumeData 恢复。

## 关键文件

- `adapter/cocos/hot-update/cocos-js-hot-update-backend.ts`
- `adapter/cocos/hot-update/cocos-js-hot-update-service.ts`
- `adapter/cocos/hot-update/cocos-hot-update-types.ts`
- `examples/cocos/cocos-start-template/assets/scripts/project/template-project-hot-update-executor.ts`
- `examples/cocos/cocos-start-template/assets/resources/config/template-bootstrap.json`
- `examples/cocos/cocos-start-template/COCOS-HOT-UPDATE-GUIDE.zh-CN.md`
- `examples/cocos/cocos-start-template/HOT-UPDATE-RELEASE-SOP.zh-CN.md`
- `tests/regression/index.ts`

## 验收入口

用户验收建议从 [examples/cocos/cocos-start-template/COCOS-HOT-UPDATE-GUIDE.zh-CN.md](../../../../../examples/cocos/cocos-start-template/COCOS-HOT-UPDATE-GUIDE.zh-CN.md) 的“13. 纯 JS 热更新后端补充”开始，并按 [HOT-UPDATE-RELEASE-SOP.zh-CN.md](../../../../../examples/cocos/cocos-start-template/HOT-UPDATE-RELEASE-SOP.zh-CN.md) 的“JS 后端发布补充”执行。
