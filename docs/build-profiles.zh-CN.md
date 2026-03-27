# 框架构建 Profile

## 目的
为了保持项目侧始终使用：

```ts
import { xxx } from "fl-framework";
```

同时避免不同引擎适配器互相携带宿主依赖，框架现在支持按构建 profile 生成同名产物。

## 可用 Profile
- `core`：仅核心层，不包含任何引擎适配器。
- `cocos`：核心层 + Cocos 适配器。
- `unity`：核心层 + Unity 适配器。
- `godot`：核心层 + Godot 适配器。
- `all`：核心层 + 全部适配器，适合内部联调或文档审查，不建议直接给项目组发生产包。

## 构建命令
- `npm run build-script:core`
- `npm run build-script:cocos`
- `npm run build-script:unity`
- `npm run build-script:godot`
- `npm run build-script:all`
- `npm run build-script:release`

默认命令：

```bash
npm run build-script
```

当前等价于：

```bash
npm run build-script:cocos
```

批量产出全部 profile：

```bash
npm run build-script:release
```

执行顺序为：

```text
core -> unity -> godot -> all -> cocos
```

其中最后一步会将根 `dist/` 恢复为默认 `cocos` 产物，方便继续沿用现有发包习惯。

## 构建产物结构
每次执行某个 profile 构建时，会同时生成两套产物：

1. 当前 profile 的独立产物：
   - `dist/profiles/<profile>/fl-framework.mjs`
   - `dist/profiles/<profile>/fl-framework.min.mjs`
   - `dist/profiles/<profile>/fl-framework.d.ts`
   - `dist/profiles/<profile>/types/**/*`
2. 当前 profile 的根目录镜像产物：
   - `dist/fl-framework.mjs`
   - `dist/fl-framework.min.mjs`
   - `dist/fl-framework.d.ts`
   - `dist/types/**/*`
3. 当执行 `npm run build-script:release` 时，还会额外生成：
   - `dist/profiles/manifest.json`
   - 其中包含 `rootDist` 当前正式发布产物信息

这样做的目的有两个：

1. 不同 profile 的历史构建结果不会互相覆盖。
2. 当前发布链路、项目组导入方式、`package.json` 的入口声明都可以保持不变。

## 推荐发布方式
- 如果你只给某一个项目组发包，继续使用根 `dist/` 即可。
- 如果你要一次性准备多套引擎产物，直接从 `dist/profiles/<profile>/` 分别取包。
- 若后续要做自动化发版或 CI 制品归档，优先归档 `dist/profiles/`。
- 如果你想一次性生成整套候选发包结果，使用 `npm run build-script:release`。
- 如果你需要让脚本读取构建结果，优先读取 `dist/profiles/manifest.json`。
  其中已包含关键入口产物的文件大小与 `sha256` 摘要。

## 注意事项
- 当前构建任务仍建议串行执行。
- 原因是 `build/` 与 `docs/api/` 仍属于共享工作目录，并不是为并行 profile 构建设计的。
- `dist/profiles/` 解决的是产物覆盖问题，不代表整条 gulp 流水线已经并发安全。

## 使用建议
- Cocos 项目发 `cocos` profile。
- Unity 项目发 `unity` profile。
- Godot 项目发 `godot` profile。
- 纯工具链、协议层、服务端共享逻辑或无引擎环境，发 `core` profile。

## 设计收益
1. 项目组导入方式保持不变。
2. 非目标引擎依赖不会混入当前产物。
3. 适配器可以继续共仓维护，同时仍然能做统一 API 治理与文档生成。
