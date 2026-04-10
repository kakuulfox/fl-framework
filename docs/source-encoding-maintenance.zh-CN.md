# 源码编码与乱码治理维护说明

> 更新时间：2026-04-10
> 适用范围：`fl-framework` 仓库源码、示例工程脚本、构建前检查

## 1. 目标
这份文档只回答一件事：

哪些目录属于源码治理范围，哪些目录不应该当成乱码修复目标，以及在构建前如何用脚本兜底检查。

## 2. 需要治理的目录
以下目录属于源码资产，出现乱码必须修复：

- `src`
- `adapter`
- `docs`
- `examples`
- `templates`
- `scripts`
- `tests`
- 仓库根目录 `README.md`

当前已经重点治理过的区域：

- `examples/cocos/cocos-start-template/assets/scripts`
- Cocos 示例工程中的 `procedure / services / project / ui / framework-entry`

处理原则：

- 注释乱码要修
- 面向项目组的字符串文案乱码要修
- 会进入 `.d.ts`、API 文档、示例工程运行时显示文本的乱码要优先修

## 3. 不纳入源码乱码治理的目录
以下目录不应作为“源码乱码”问题来处理：

- `examples/**/library`
- `examples/**/Library`
- `.git`
- `node_modules`
- `dist`
- `build`

原因：

- `library / Library` 是 Cocos / Unity 编辑器缓存或导入产物
- `dist / build` 是构建产物
- 这些目录即使出现乱码，也不代表仓库源码本身脏了
- 直接修改这些目录通常没有维护价值，而且容易被编辑器重新生成覆盖

## 4. 当前脚本边界
检查脚本：

- [check-mojibake.js](/E:/project/cocos/workspace/godmud/fl-framework/scripts/check-mojibake.js)

当前策略：

- 扫描 `src / adapter / docs / examples / templates / scripts / tests / README.md`
- 忽略 `library / Library / dist / build / node_modules`
- 同时检测两类问题：
  - Unicode replacement character（U+FFFD）
  - 常见 UTF-8/GBK 混乱后的中文乱码片段模式

这意味着：

- 示例工程源码会被检查
- 引擎缓存不会阻塞构建

## 5. 实际维护流程
发现乱码时，按下面顺序处理：

1. 先判断文件是否属于源码目录
2. 如果位于 `library / Library / dist / build`，不要直接当源码修
3. 如果位于源码目录，优先修复运行时字符串和公开注释
4. 修完后运行：

```bash
node scripts/check-mojibake.js
```

5. 如果涉及示例工程脚本，再补一次对应工程的类型检查或构建验证

## 6. 本项目里的典型坑
### 6.1 Cocos / Unity 缓存误判
最容易误判的是：

- Cocos `examples/**/library`
- Unity `examples/**/Library`

这些目录里常带有编辑器转换后的字符串、缓存文档或第三方包内容，不适合作为源码治理对象。

### 6.2 看起来像中文，其实已经乱码
本项目里更常见的不是 replacement character，而是“双重编码”后的中文乱码模式。

判断方式：

- 词形看起来像中文，但完全不符合正常词义
- 同一文件里大量出现生僻组合，且上下文无法读通
- 复制到其他编辑器后仍然无法恢复语义

这种情况肉眼容易误判成“只是显示怪”，实际上内容已经损坏。

### 6.3 半自动转码不一定可靠
如果内容里已经出现不可逆替换迹象，通常说明前一轮编码链路已经损坏。
这时不要继续依赖自动转码，应该直接按语义重写注释或文案。

## 7. 维护要求
- 不要修改示例工程的引擎缓存文件，除非任务明确要求
- 乱码治理优先修源码，不修引擎缓存
- 新增公开接口、示例字符串、状态面板文案时，默认使用 UTF-8 无 BOM
- 每次修完乱码，都要执行一次 `node scripts/check-mojibake.js`

## 8. 关联文档
- [framework-maintenance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-maintenance.zh-CN.md)
- [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
