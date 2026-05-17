# Cocos Template 接入验收清单

> 适用对象：把 `examples/cocos/cocos-start-template` 改造成真实项目的项目组
> 使用方式：逐项勾选，未通过项需要记录原因与处理人
> 建议配合文档：[PROJECT-INTEGRATION.zh-CN.md](./PROJECT-INTEGRATION.zh-CN.md)
> 启动替换手册：[STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)

## 1. 基础信息
- [ ] 已确认当前接入基线为 `Cocos Creator 3.8.7`
- [ ] 已确认项目侧统一导入方式为 `import { xxx } from "fl-framework"`
- [ ] 已确认当前项目使用的是最新同步后的 `fl-framework` Cocos profile
- [ ] 如果项目需要 AI 辅助搭建或编辑器批处理，已确认是否保留 `extensions/cocos-mcp-server`
- [ ] 如果使用 stdio MCP 客户端，已确认 `extensions/cocos-mcp-server/mcp-bridge.js` 的转发地址符合当前环境
- [ ] 已记录本次接入负责人、接入日期、目标分支

## 2. 启动入口
- [ ] 启动场景正确挂载 `FrameworkEntry`
- [ ] `FrameworkEntry.start()` 已先执行项目级运行时安装入口
- [ ] 运行后自动创建 `FrameworkRuntimeRoot`
- [ ] 运行后自动创建 `AppCanvas`
- [ ] 运行后自动创建 `PageRoot`
- [ ] 运行后自动创建 `HUDRoot`
- [ ] 运行后自动创建 `PopupRoot`
- [ ] 运行后自动创建 `OverlayRoot`
- [ ] 运行后自动创建 `ToastRoot`
- [ ] 运行后自动创建 `EntityRoot`
- [ ] `FrameworkEntry.start()` 中没有堆叠式业务逻辑

## 3. 配置层
- [ ] 已替换 [template-bootstrap.json](./assets/resources/config/template-bootstrap.json) 为真实项目配置
- [ ] `network` 配置已替换为真实环境接入点
- [ ] `preload` 配置已替换为真实首包预热列表
- [ ] `hotUpdate` 配置已替换为真实版本与 manifest 信息
- [ ] `features` 开关已按项目需要调整
- [ ] 配置加载失败时已有明确回退策略
- [ ] 配置加载结果可在状态面板中观察到

## 4. Procedure 启动链
- [ ] `Boot -> ConfigLoad -> HotUpdate -> NetworkPrepare -> Preload -> Home/Login` 顺序符合项目预期
- [ ] `Boot` 阶段通过 UI 框架打开 `Splash`，不是在场景里手动摆节点
- [ ] `Home/Login` 阶段通过 UI 框架打开首页或登录页
- [ ] 示例验证时能观察到 `Splash -> Home -> Guide Overlay` 标准闭环
- [ ] 每个阶段职责边界清晰，没有跨阶段硬编码逻辑
- [ ] 失败场景下有明确的中断、回退或错误提示策略
- [ ] 当前流程切换可通过状态面板观察到

## 5. 热更链路
- [ ] 关闭 `enableHotUpdate` 时，流程能稳定跳过热更阶段
- [ ] 开启 `enableHotUpdate` 时，热更流程能进入执行阶段
- [ ] `releasePhase=preload` 时只完成预下载，不写 active search paths
- [ ] `releasePhase=activate` 时只激活本地已存在的 ready 版本
- [ ] `releasePhase=force_activate` 时，本地缺失 ready 版本可先下载再激活
- [ ] Cocos 原生入口已在业务脚本加载前调用 `applyCocosHotUpdateSearchPaths`
- [ ] 热更阶段能看到实时进度
- [ ] 热更阶段能看到当前 bundle
- [ ] 热更阶段能看到预估下载量或实际下载量
- [ ] 热更执行器已按项目需要替换
- [ ] 下载失败时，错误能传回业务层
- [ ] 校验失败时，错误能传回业务层
- [ ] 应用失败时，错误能传回业务层

## 6. 网络链路
- [ ] 默认网络通道已注册成功
- [ ] `network.defaultChannelId` 与项目实际通道一致
- [ ] 握手执行器已按项目需要替换
- [ ] 网络准备阶段能看到实时进度
- [ ] 网络准备阶段能看到当前接入点
- [ ] 握手结果能返回最终网关信息
- [ ] 握手结果能返回 `sessionId`
- [ ] 握手结果能返回 `authToken` 或等价凭据
- [ ] 通道未注册时，错误信息明确可定位

### 6.1 Template 服务安装入口
- [ ] 已确认 [template-project-runtime.ts](./assets/scripts/project/template-project-runtime.ts) 是当前项目统一改点
- [ ] 已确认是否通过 `configureTemplateRuntimeServices(...)` 统一安装配置加载器、热更执行器与握手执行器
- [ ] 没有在多个脚本中分散设置 template services，避免覆盖顺序不清

### 6.2 编辑器 MCP 桥接
- [ ] 已确认 `cocos-mcp-server` 只作为编辑器工具层使用，不承担运行时逻辑
- [ ] 如需启用，已验证编辑器内 `Cocos MCP Server` 面板可以启动 / 停止服务
- [ ] 已确认团队使用的 MCP 客户端与当前 `COCOS_MCP_URL` / `COCOS_MCP_TIMEOUT` 配置一致
- [ ] 已验证至少一条 MCP 编辑器操作链路可用，例如查询节点、创建节点或创建 prefab

## 7. UI 链路
- [ ] 已替换 [template-config.ts](./assets/scripts/template-config.ts) 中的 UI 注册表
- [ ] 已替换首页业务 prefab
- [ ] 已替换 Popup 业务 prefab
- [ ] 首页 UI 能通过注册表正常打开
- [ ] 说明页 UI 能通过注册表正常打开
- [ ] Popup UI 能通过注册表正常打开
- [ ] Popup 层级正确，不会把点击透传给下层
- [ ] Popup 支持遮罩点击关闭
- [ ] Popup 支持 `ESC` 关闭
- [ ] Popup 支持移动端返回键关闭
- [ ] 返回键关闭优先级符合 `Overlay -> Popup -> Page -> HUD -> Toast`
- [ ] UI prefab 路径没有散落到业务逻辑文件中
- [ ] 说明页的长内容已通过 `VirtualScrollView` 承载，而不是单个大 Label 占位
- [ ] 说明页左侧 `启动` 章节能讲清入口、闪屏、首页和说明页链路
- [ ] 说明页左侧 `运行态` 章节能看到当前配置 / 热更 / 网络状态
- [ ] 首页六个接入导航入口能分别打开 Guide 的启动、接入、UI/实体、资源、网络、验证章节
- [ ] 首页“登录范例”能进入 `template-login`
- [ ] 登录页“模拟登录”能进入 `template-lobby`
- [ ] 登录 / 大厅两个 UI 都通过 UI 注册表和 Procedure 打开，而不是场景脚本直接实例化
- [ ] 如果替换真实登录 / 选服 / 大厅，已按 `BUSINESS-FLOW-PLAYBOOK.zh-CN.md` 完成文件级替换和回归

### 7.1 如果使用字符串组件模式
- [ ] UI `component` 使用的名称与 `@ccclass` 注册名一致
- [ ] 对应 UI 控制器继承 `CocosUICtrl`
- [ ] 对应脚本已被工程加载
- [ ] Entity `component` 使用的名称与 `@ccclass` 注册名一致
- [ ] 对应实体控制器继承 `CocosEntity`

### 7.2 虚拟列表
- [ ] 如果项目存在说明页、公告、邮件、背包、任务等长列表，已确认是否复用 `VirtualScrollView`
- [ ] 等大小列表已确认 `itemNode / itemPrefab` 配置可用
- [ ] 不等大小列表已确认 `getItemHeightFn` 与模板源配置完整
- [ ] 列表总数刷新统一走 `refreshList` / `setTotalCount`
- [ ] 没有在业务层再并行维护第二套滚动复用逻辑

## 8. 资源预热
- [ ] `preload.preloadBundles` 与项目首包策略一致
- [ ] `preload.preloadUIIds` 与项目首屏策略一致
- [ ] 预热失败时有明确处理策略
- [ ] 首屏关键 UI 已在进入业务前完成预热

## 9. 业务替换
- [ ] 示例首页流程已替换成真实业务首页或登录流程
- [ ] 示例 Popup 已替换成真实项目弹窗或保留为调试样例
- [ ] 示例文案已替换为项目文案
- [ ] 示例项目命名、环境名、网关名已替换为真实命名

## 10. 构建与验证
- [ ] 已执行 `npm run sync:framework`
- [ ] 已执行 `npx tsc -p tsconfig.json --noEmit`
- [ ] 如修改了框架本体，已在仓库根目录执行 `npm run build-script:cocos`
- [ ] 启动场景在编辑器预览模式下通过
- [ ] 启动场景在真机或目标运行环境下通过

补充说明：
- template 的 `tsconfig.json` 已内置 `"skipLibCheck": true`
- 若后续升级 Cocos Creator 或清理外部声明噪音，可再评估是否去掉这项兼容配置

## 11. 交接信息
- [ ] 已记录本次仍未完成的接入项
- [ ] 已记录本次临时绕过项
- [ ] 已记录需要框架层支持的问题
- [ ] 已把当前接入进度同步给项目组或后续维护人

## 12. 通过口径
当以下条件同时满足时，可以认为 template 已完成第一阶段项目接入：
- [ ] 启动链完整跑通
- [ ] 配置、热更、网络、预热四段都可观测
- [ ] 首页或登录页可稳定打开
- [ ] Popup 分层正常
- [ ] 类型检查通过
- [ ] 构建链通过

## 13. 备注区
- 版本信息：
- 当前环境：
- 未通过项：
- 风险说明：
- 下一步负责人：
