# 商业 UI 第一批实现验证报告
> 日期：2026-04-09
> 变更：`commercial-ui-framework-governance`
> 范围：第一批最小 patch（layer-driven open 主链）

## 1. 本轮验证目标
- 验证 `UIShowConfig.uiKind/layer/defaultPauseCoveredUIForm` 已接入核心 UI 协议
- 验证 `uiModule.openUICtrl()` 支持按 layer 推导 UIGroup
- 验证 Cocos bootstrap 已支持五层 root/group 语义
- 验证 starter 示例已切到新的 layer 驱动主链

## 2. 已执行命令
```bash
npm run build
npm run test:regression
npm run check:jsdoc
npm run build-script:cocos
npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit
```

## 3. 结果汇总
### 3.1 通过
- `npm run build`
- `npm run test:regression`
- `npm run check:jsdoc`
- `npm run build-script:cocos`

### 3.2 回归测试补充项
本轮新增并通过的回归点：
- `ui create context includes show config`
- `ui open options infer ui group from ui kind and pause default`
- `bootstrap cocos framework creates commercial ui groups`

## 4. 示例工程 TypeScript 检查结果
`npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit` 未通过，但当前失败项分成两类：

### 4.1 已确认不是本轮 UI 改动引入的问题
- Cocos Creator 3.8.7 自带声明文件缺少若干外部类型
  - 例如 `TypedArray`、`GPUCanvasContext`、`GPUDevice`
  - 以及 `pal/audio/type`、`pal/input/input-source` 等模块声明缺失

### 4.2 仓库现存的打包类型问题
- `dist/types/src/helper/fl-i-zip-helper.d.ts`
  - 依赖 `NodeJS` / `Buffer` 类型，但示例工程环境未注入 node types
- `dist/types/src/mvvm/*`
  - 仍存在 `mobx` 相关类型导出不匹配问题

结论：
- 本轮 UI 第一批实现本身已经通过框架构建与回归测试
- starter 示例里与 `hudRoot/uiKind/layer/openUICtrl(options)` 直接相关的报错已消失
- 当前阻断示例工程纯 TypeScript 校验的，是 Cocos 运行环境声明和仓库现存的非 UI 类型问题

## 5. 结论
本轮 first-batch 代码达到以下状态：
- 核心链路已打通
- 对旧 `openUICtrl(UIID, groupName, ...)` 调用保持兼容
- Cocos starter 已切到五层 root + layer-driven open 主链
- 第二批可在此基础上继续推进 `modalPolicy / mask / modal coordinator`
