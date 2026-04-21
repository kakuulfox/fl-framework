export type GuideTopicId =
    | "overview"
    | "startup"
    | "delivery"
    | "architecture"
    | "modules"
    | "bootstrap"
    | "assets"
    | "uiEntity"
    | "network"
    | "adapter"
    | "validation"
    | "runtime";

export type GuideSectionDefinition = {
    title: string;
    body: string;
    footnote?: string;
    badge?: string;
};

export type GuideTopicDefinition = {
    id: GuideTopicId;
    label: string;
    subtitle: string;
    heroBody: string;
};

const TOPIC_SECTIONS: Readonly<Record<Exclude<GuideTopicId, "runtime">, ReadonlyArray<GuideSectionDefinition>>> = {
    overview: [
        {
            badge: "定位",
            title: "跨引擎商业游戏框架",
            body: "fl-framework 的核心目标不是做一个 Cocos 工具包，而是把商业项目常见能力沉淀为引擎无关的 TypeScript 运行时。Cocos、Unity、Godot 只负责把宿主对象、资源、UI、实体和网络能力翻译进同一套框架协议。",
            footnote: "对应文档：docs/FL-Framework-Documentation.md / docs/framework-handoff.zh-CN.md"
        },
        {
            badge: "边界",
            title: "项目侧只面对稳定公开入口",
            body: "业务项目应通过 import { ... } from \"fl-framework\" 消费能力，不直接绑定仓库内部 src 目录，也不把 Cocos Component、Unity MonoBehaviour、Godot Node 等宿主细节写进核心业务层。",
            footnote: "对应文档：docs/adapter-public-export-surface.zh-CN.md / docs/public-api-compatibility-policy.md"
        },
        {
            badge: "价值",
            title: "把可维护性前置到框架层",
            body: "框架统一处理模块生命周期、资源 ownership、UI/Entity 编排、网络请求语义、诊断输出和适配器边界。项目组只需要按配置和公开 API 接入，后续问题可以沿文档与诊断链路定位，而不是散落在页面脚本里。"
        }
    ],
    startup: [
        {
            badge: "入口",
            title: "启动框架",
            body: "Cocos 场景只挂 FrameworkBootstrap，由 FrameworkEntry.start() 进入框架。入口负责创建运行时根、装配 Cocos adapter、注册 UI/Entity/资源/网络配置，并启动 ProcedureModule。",
            footnote: "对应文档与代码：STARTUP-FLOW.zh-CN.md / STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md / framework-entry.ts / register-template-ui-controllers.ts / template-config.ts"
        },
        {
            badge: "闪屏",
            title: "第一屏走 UI 框架打开",
            body: "TemplateBootProcedure 不直接操作场景节点，而是通过 UIModule.openUICtrl(TEMPLATE_SPLASH_UI_ID) 打开 template-splash Page。闪屏展示配置、热更、网络和预加载进度，是商业项目启动链路的第一个 UI 范例。"
        },
        {
            badge: "首页",
            title: "流程完成后进入 Home Page",
            body: "配置、热更、网络握手和预加载完成后，Procedure 切到 TemplateHomeProcedure。它先关闭 Splash，再通过 UI 模块打开 template-home Page，让首页成为项目进入业务前的稳定落点。"
        },
        {
            badge: "说明",
            title: "首页稳定后打开 Guide Overlay",
            body: "HomeProcedure 保留一个短延迟，让用户先看到首页已经由框架打开，再打开 template-guide Overlay。说明页同样通过 UIShowConfigRegistry 注册 UIID、prefab、layer、关闭策略和控制器。"
        },
        {
            badge: "替换",
            title: "真实项目优先替换配置和执行器",
            body: "项目接入时，先替换 template-bootstrap.json、UI 注册表、Splash/Home prefab、配置加载器、热更执行器和握手执行器，再把 HomeProcedure 改成登录或大厅流程。不要一开始就改框架 core 或 adapter。",
            footnote: "对应文档：STARTUP-FLOW.zh-CN.md / STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md / PROJECT-INTEGRATION.zh-CN.md"
        },
        {
            badge: "业务",
            title: "Login -> Lobby 是最小业务流样板",
            body: "首页的“登录范例”不会直接实例化登录页，而是通过 TemplateBusinessFlowState 发出请求，由 TemplateHomeProcedure 切到 TemplateLoginProcedure，再由登录页切到 TemplateLobbyProcedure。真实项目应把账号、选服和大厅初始化接到这个流程层，而不是散落在按钮回调里。",
            footnote: "对应文档与代码：BUSINESS-FLOW-PLAYBOOK.zh-CN.md / template-login-procedure.ts / template-lobby-procedure.ts / template-login-ui-ctrl.ts / template-lobby-ui-ctrl.ts"
        }
    ],
    delivery: [
        {
            badge: "产物",
            title: "交付物不是源码目录",
            body: "商业接入交付应包含运行时代码、类型声明、公开 API 文档、接入指南、适配器说明、验证报告和缺口台账。源码目录结构只是维护实现，不应成为项目侧依赖契约。",
            footnote: "对应文档：docs/project-usage-guide.zh-CN.md / docs/framework-maintenance.zh-CN.md"
        },
        {
            badge: "文档",
            title: "文档按使用角色分层",
            body: "新接手维护者先看 handoff 与 maintenance；项目接入者先看 project-usage-guide 与对应引擎 README；验证人员看 runtime baseline、validation report、gap backlog 和 blocker template。"
        },
        {
            badge: "治理",
            title: "验证结论必须可追溯",
            body: "每一次真实项目验证都应留下输入、环境、操作步骤、通过项、失败项和后续动作。框架能力是否成立，以验证材料和公开导出面为准，不以示例页面口头说明为准。",
            footnote: "对应文档：docs/validation-deliverable-governance.zh-CN.md / docs/framework-gap-backlog.zh-CN.md"
        }
    ],
    architecture: [
        {
            badge: "分层",
            title: "核心层、模块层、适配层、入口层",
            body: "核心层提供 FLFrameworkLaunch、模块生命周期、引用池、集合和工具；模块层提供 asset、ui、Entity、network、http、event、fsm、procedure、task、mvvm、localization 等能力；适配层承接 Cocos/Unity/Godot；入口层负责构建 profile 和公开导出。"
        },
        {
            badge: "依赖",
            title: "上层使用语义，下层翻译宿主差异",
            body: "UI 不关心 prefab 实际由哪个引擎创建，Entity 不关心实例挂在哪种场景节点上，Network 不关心底层 socket 对象类型。框架用 helper/backend/adapter 把这些差异封在接入层。",
            footnote: "对应文档：docs/adapter-architecture-convergence.zh-CN.md"
        },
        {
            badge: "规则",
            title: "不能把项目私有规则固化进框架核心",
            body: "协议表、资源命名、prefab 路径、账号流程、引擎组件脚本都属于项目或适配层。核心层只保留可迁移的抽象、生命周期和诊断契约。"
        }
    ],
    modules: [
        {
            badge: "基础",
            title: "base / util / event / objectPool",
            body: "基础设施负责启动器、模块调度、日志异常、引用池、队列栈链表、UUID、事件分发和对象池。它们是所有上层能力的低风险公共底座。"
        },
        {
            badge: "流程",
            title: "fsm / procedure / task / taskInfra",
            body: "流程模块用于把启动、登录、热更、进场景、战斗状态等节奏从散脚本收敛成状态机、流程和异步任务。长期项目需要这个层次来降低页面脚本和入口脚本复杂度。"
        },
        {
            badge: "运行时",
            title: "asset / ui / Entity / network / http",
            body: "商业项目最常使用的是资源、界面、实体、长连接和 HTTP。框架把加载、持有、显示、隐藏、请求、响应、超时、取消、关闭清理等行为统一到可诊断的运行时模块。"
        },
        {
            badge: "扩展",
            title: "mvvm / localization / helper",
            body: "MVVM、本地化、Zip/helper 等模块提供项目增长后的扩展能力。它们不是首接必须项，但已经纳入同一个公开入口和文档治理范围。"
        }
    ],
    bootstrap: [
        {
            badge: "入口",
            title: "真实项目只做最小装配",
            body: "引擎入口只负责创建框架上下文、绑定适配器、注册 UI/Entity/资源/网络配置，并把 update 与 shutdown 转发给 driver。业务流程不应堆在宿主入口脚本里。",
            footnote: "对应文档：docs/engine-bootstrap-templates.zh-CN.md / adapter/cocos/README.md"
        },
        {
            badge: "配置",
            title: "配置先于业务代码",
            body: "UIShowConfigRegistry、EntityPrefabRegistry、bundle/path、network profile、release policy 等配置应先稳定下来，再逐步接入页面、实体、网络和热更流程。"
        },
        {
            badge: "Cocos",
            title: "当前示例工程的职责",
            body: "cocos-start-template 是第一条完整验证链路：它运行真实 bootstrap、driver、UI 分层、资源加载、网络握手模拟、Popup/Overlay/Toast 和运行态摘要，用来证明框架契约可以在 Cocos 工程里闭环。"
        },
        {
            badge: "流程",
            title: "Start 后按框架流程打开 UI",
            body: "当前示例不是手写节点演示，而是按框架流程启动：FrameworkEntry.start() 完成 bootstrap 和 UI 注册；TemplateBootProcedure 打开 template-splash Page；配置、热更、网络和预加载流程推进完成后，TemplateHomeProcedure 关闭 Splash，打开 template-home Page，并自动打开 template-guide Overlay。",
            footnote: "对应代码：framework-entry.ts / procedure/template-boot-procedure.ts / procedure/template-home-procedure.ts"
        }
    ],
    assets: [
        {
            badge: "模型",
            title: "资源治理不只是 load",
            body: "资源模块覆盖 bundle、asset key、handle、cache、retain、release、scope、lease、idle sweep 和 diagnostics。项目要清楚每个资源由谁持有、何时释放、为什么暂时不能释放。",
            footnote: "对应文档：docs/asset-addressing.zh-CN.md / docs/asset-runtime-validation-checklist.zh-CN.md"
        },
        {
            badge: "释放",
            title: "ownership 通过 adapter backend 落到引擎",
            body: "核心层使用 scope/lease 表达 ownership，Cocos 侧再映射到 addRef/decRef、bundle unload、节点动态资源绑定和 remote 派生 SpriteFrame 释放。Unity/Godot 使用同一语义接入各自 backend。"
        },
        {
            badge: "诊断",
            title: "资源问题必须能解释",
            body: "getAssetRecordInfo、getScopeInfo、dumpAssetGraph、dumpBundleGraph、dumpDiagnosticsSnapshot 是排查泄漏、残留持有、bundle 不卸载和释放过早问题的首选入口。"
        }
    ],
    uiEntity: [
        {
            badge: "UI",
            title: "UI 管的是界面生命周期，不是 Cocos 节点脚本",
            body: "UI 模块统一 page、popup、overlay、toast 等打开关闭语义，维护 group、depth、mask、modal、freeze、pause covered、资源依赖和失败回收。Cocos 只是当前落地 adapter。",
            footnote: "对应文档：docs/cocos-ui-bootstrap-guide.zh-CN.md / docs/cocos-ui-prefab-structure-guide.zh-CN.md"
        },
        {
            badge: "范例",
            title: "示例 UI 全部走 UIShowConfigRegistry",
            body: "template-splash、template-home、template-guide、template-popup、template-overlay 和 template-toast 都通过 TEMPLATE_UI_CONFIGS 注册 UIID、bundle、prefabPath、uiKind、layer、关闭策略和控制器 ccclass。项目侧应参照这个方式接入新界面，而不是在场景脚本里直接 instantiate prefab。"
        },
        {
            badge: "Entity",
            title: "Entity 管的是游戏对象实例编排",
            body: "Entity 模块负责实体组、实例加载、显示隐藏、挂接、回收、依赖资源和对象池复用。它与 UI 共用资源 ownership 思路，但面向场景对象而不是界面层级。"
        },
        {
            badge: "协作",
            title: "UI 与 Entity 都要进入资源作用域",
            body: "UI instance scope、Entity session scope、节点动态资源绑定和对象池保留实例都要能被诊断工具看到。这样高频打开关闭、进出场景和换装换图才可维护。"
        }
    ],
    network: [
        {
            badge: "语义",
            title: "统一 Notify / Request / Response / Push",
            body: "网络模块把消息收敛为四类语义：Notify 不等回包，Request 产生 sequence，Response 命中 pending RPC，Push 是服务端主动推送。JSON 与 protobuf 最终都要进入同一套 RPC 流程。",
            footnote: "对应文档：docs/network-project-validation-baseline.zh-CN.md / docs/network-rpc-sequence-and-proto-spec.zh-CN.md"
        },
        {
            badge: "生命周期",
            title: "连接、超时、取消、关闭清理都归框架",
            body: "通道负责 connect/close、心跳、RPC 超时、sendCancelableAsync、pending cleanup、close source 和可选 reconnectPolicy。项目 bridge 负责 socket 与协议字段映射，不重新发明通道状态机。"
        },
        {
            badge: "协议",
            title: "默认 JSON 适合验证，生产协议应项目化",
            body: "Cocos 示例使用 JSON 握手证明链路；protobuf helper 已兼容常见 MessageEnum 与 CMD_XXX_RQ/RS/PUSH 规则。真实项目应接入自己的 codec、包头、账号服和错误码。"
        }
    ],
    adapter: [
        {
            badge: "Cocos",
            title: "Cocos 是当前主验证链路",
            body: "Cocos 适配层已覆盖 bootstrap、asset、UI、Entity、network(JSON)、资源释放 backend 和示例工程闭环，当前最适合作为真实项目验证样板。",
            footnote: "对应文档：docs/adapter-capability-matrix.zh-CN.md / docs/cocos-example-runtime-validation-report-2026-04-14.zh-CN.md"
        },
        {
            badge: "Unity",
            title: "Unity 已有骨架，重点是项目验证",
            body: "Unity 已提供 bootstrapUnityFramework、UnityFrameworkDriver、asset helper、release backend、UI/Entity/network helper。下一步不是重写架构，而是补真实项目 bridge、resolver、socket lifecycle 和运行证据。"
        },
        {
            badge: "Godot",
            title: "Godot 与 Unity 采用同构边界",
            body: "Godot 已具备 bootstrap、driver、asset/helper/backend 和 UI/Entity/network helper 骨架。当前缺的是项目级输入与运行验证，而不是框架层目录结构。"
        }
    ],
    validation: [
        {
            badge: "基线",
            title: "验证必须按模块拆开",
            body: "运行时验证分为 Cocos 示例验证、资源压测、网络首接验证、适配器能力矩阵、真实项目 follow-up 和 blocker 记录。每类问题都有独立文档，避免所有结论混在一个 README 里。"
        },
        {
            badge: "排障",
            title: "优先走公开诊断面",
            body: "资源问题看 asset graph 和 scope；网络问题看 channel state、sequence/rpcCallId、close source；UI/Entity 问题看 group、instance scope、加载失败回收和对象池状态。",
            footnote: "对应文档：docs/runtime-diagnostics-playbook.zh-CN.md"
        },
        {
            badge: "缺口",
            title: "缺口进入 backlog，不在示例里硬写结论",
            body: "如果真实项目暴露新的公开 API、适配边界或验证阻塞，应进入 framework-gap-backlog 或新开 spec/plan。示例工程只展示当前已验证范围。"
        }
    ]
} as const;

export const TEMPLATE_GUIDE_TOPIC_DEFINITIONS: ReadonlyArray<GuideTopicDefinition> = [
    {
        id: "overview",
        label: "总览",
        subtitle: "框架定位、使用边界和商业价值。",
        heroBody: "这页是 fl-framework 的商业接入说明，不是编辑器工具说明，也不只是 UI 说明。它把当前文档、模块、适配器和验证材料压缩成可在 Cocos 示例工程里直接阅读的一份总览。"
    },
    {
        id: "startup",
        label: "启动",
        subtitle: "启动框架、闪屏、首页和说明页的标准闭环。",
        heroBody: "这是 Cocos 示例工程给项目接入方看的第一条标准路径：场景启动框架，Procedure 打开 Splash，启动阶段完成后进入 Home，再用框架 UI 模块打开 Guide Overlay。配套拆解文档见 STARTUP-FLOW.zh-CN.md。"
    },
    {
        id: "delivery",
        label: "交付",
        subtitle: "运行时、类型、文档、报告与缺口台账。",
        heroBody: "商业框架交付的是稳定契约和可验证产物：运行时代码、类型声明、API 文档、接入说明、适配器说明、验证报告和后续缺口，而不是要求项目侧依赖源码目录。"
    },
    {
        id: "architecture",
        label: "架构",
        subtitle: "核心层、模块层、适配层和入口层。",
        heroBody: "框架结构按职责分层：核心层管理生命周期，模块层提供通用游戏能力，适配层翻译宿主引擎差异，入口层治理不同 profile 的发布产物。"
    },
    {
        id: "modules",
        label: "模块",
        subtitle: "按能力域查看框架模块地图。",
        heroBody: "项目组不需要背源码目录，但必须知道各模块解决什么问题：基础设施、流程编排、资源/UI/Entity/网络运行时，以及 MVVM、本地化等扩展能力。"
    },
    {
        id: "bootstrap",
        label: "接入",
        subtitle: "真实项目如何接入引擎生命周期。",
        heroBody: "接入层要保持薄：创建上下文、绑定适配器、注册配置、转发 update/shutdown。业务流程和项目私有规则不应堆在宿主入口脚本里。"
    },
    {
        id: "assets",
        label: "资源",
        subtitle: "加载、持有、释放、作用域和诊断。",
        heroBody: "资源治理是商业框架的核心价值之一。只有 ownership、idle release 和诊断链路成立，大型 UI、实体和动态资源才能长期可维护。"
    },
    {
        id: "uiEntity",
        label: "UI/实体",
        subtitle: "界面层级与游戏对象生命周期。",
        heroBody: "UI 与 Entity 都是运行时对象编排问题。框架统一处理加载、显示、隐藏、分组、层级、资源依赖、失败回收和对象池复用，引擎节点只是最终承载。"
    },
    {
        id: "network",
        label: "网络",
        subtitle: "通道、RPC、协议和项目首接验证。",
        heroBody: "网络层提供统一通道语义、RPC 生命周期、超时取消、关闭清理和协议扩展点。真实项目需要把自己的 codec、protobuf、账号服和 socket 生命周期桥接进来。"
    },
    {
        id: "adapter",
        label: "适配",
        subtitle: "Cocos、Unity、Godot 当前能力边界。",
        heroBody: "跨引擎不是口号，必须落到 bootstrap、asset、UI、Entity、network 和 release backend。当前 Cocos 最完整，Unity/Godot 已有骨架，重点补真实项目验证。"
    },
    {
        id: "validation",
        label: "验证",
        subtitle: "基线、报告、诊断和缺口治理。",
        heroBody: "框架说明必须能落到验证材料。示例工程展示当前可跑链路；文档中的 baseline、report、playbook、gap backlog 用来约束后续真实项目接入。"
    },
    {
        id: "runtime",
        label: "运行态",
        subtitle: "当前 Cocos 示例工程的真实启动状态。",
        heroBody: "这一章不是静态文案，会读取当前示例工程的配置、热更、网络握手和 UI 显示状态，用来证明页面背后确实接入了框架运行时。"
    }
];

export function getTemplateGuideStaticSections(topicId: Exclude<GuideTopicId, "runtime">): ReadonlyArray<GuideSectionDefinition> {
    return TOPIC_SECTIONS[topicId] ?? TOPIC_SECTIONS.overview;
}

export function getTemplateGuideTopicDefinition(topicId: GuideTopicId): GuideTopicDefinition {
    return TEMPLATE_GUIDE_TOPIC_DEFINITIONS.find((item) => item.id === topicId) ?? TEMPLATE_GUIDE_TOPIC_DEFINITIONS[0];
}

