---
feature: add-scoped-storage-module
created: 2026-05-04
optional_steps: []
---

## 任务清单

- [x] 1. 实现 `src/storage` 核心接口、scope 模型、key 解析和 `StorageModule`。
- [x] 2. 实现 browser memory/localStorage backend。
- [x] 3. 实现 Cocos/Godot/Unity adapter backend。
- [x] 4. 对齐 framework/profile/adapter 导出。
- [x] 5. 补充回归测试。
- [x] 6. 更新涉及模块的 `SKILL.md` 与 API 文档生成产物。
- [x] 7. 执行 `tsc`、regression、release build，并更新 `verification.md`。
