import type { EntityPrefabRegistry, UIShowConfigRegistry } from "fl-framework";

/**
 * Page 分组名称。
 * 用于首页、主界面、全屏流程页等全屏 UI。
 */
export const TEMPLATE_PAGE_GROUP_NAME = "Page";

/**
 * 兼容旧示例的常驻界面分组别名。
 */
export const TEMPLATE_UI_GROUP_NAME = TEMPLATE_PAGE_GROUP_NAME;

/**
 * HUD 分组名称。
 * 用于常驻按钮、血条、货币栏等叠加在页面之上的界面。
 */
export const TEMPLATE_HUD_GROUP_NAME = "HUD";

/**
 * 弹框分组名称。
 * 一般用于确认框、奖励弹窗、提示弹窗等覆盖式界面。
 */
export const TEMPLATE_POPUP_GROUP_NAME = "Popup";

/**
 * Overlay 分组名称。
 * 用于状态面板、引导遮罩、全局阻断层等覆盖型界面。
 */
export const TEMPLATE_OVERLAY_GROUP_NAME = "Overlay";

/**
 * Toast 分组名称。
 * 用于弱交互短提示。
 */
export const TEMPLATE_TOAST_GROUP_NAME = "Toast";

/**
 * 返回键与 Escape 的默认关闭优先级。
 * 商业项目中优先关闭 Overlay 和 Popup，Toast 不应抢占导航关闭语义，所以放在最后。
 */
export const TEMPLATE_CLOSE_PRIORITY_GROUP_NAMES = [
    TEMPLATE_OVERLAY_GROUP_NAME,
    TEMPLATE_POPUP_GROUP_NAME,
    TEMPLATE_PAGE_GROUP_NAME,
    TEMPLATE_HUD_GROUP_NAME,
    TEMPLATE_TOAST_GROUP_NAME
] as const;

/**
 * 实体分组名称。
 * 当前 template 主要预留给场景实体、角色实体或表现型对象挂载使用。
 */
export const TEMPLATE_ENTITY_GROUP_NAME = "Entity";

/**
 * 默认网络通道编号。
 * 项目接入真实网络层时，建议保留统一常量入口，不要把通道号散落在业务代码里。
 */
export const TEMPLATE_NETWORK_CHANNEL_ID = 1;

/**
 * 默认 RPC 超时时间，单位毫秒。
 * 这里是 template 的基线值，项目组后续可统一按协议要求调整。
 */
export const TEMPLATE_NETWORK_RPC_TIMEOUT = 15000;

/**
 * 示例启动配置资源所在 bundle。
 * 当前模板将启动配置放在 `resources` 下，方便开箱即用。
 */
export const TEMPLATE_BOOTSTRAP_CONFIG_BUNDLE_NAME = "resources";

/**
 * 示例启动配置资源路径。
 * 对应资源文件为 `assets/resources/config/template-bootstrap.json`。
 */
export const TEMPLATE_BOOTSTRAP_CONFIG_ASSET_PATH = "config/template-bootstrap";

/**
 * 示例启动闪屏 UI 编号。
 * 用于演示 `FrameworkEntry.start -> bootstrap -> Procedure -> Page UI` 的第一屏流程。
 */
export const TEMPLATE_SPLASH_UI_ID = 10000;

/**
 * 示例首页 UI 编号。
 * 项目组后续替换首页时，建议继续保留稳定的 UIID 常量定义。
 */
export const TEMPLATE_HOME_UI_ID = 10001;

/**
 * 示例 Profiler 诊断窗口编号。
 * 用于演示启动后默认可见、且高于业务 Overlay 的运行态指标窗口。
 */
export const TEMPLATE_PROFILER_UI_ID = 15001;

/**
 * 示例登录 UI 编号。
 * 用于演示真实项目从接入首页进入登录流程的第一张业务 Page。
 */
export const TEMPLATE_LOGIN_UI_ID = 10002;

/**
 * 示例大厅 UI 编号。
 * 用于演示登录完成后进入下一张业务 Page。
 */
export const TEMPLATE_LOBBY_UI_ID = 10003;

/**
 * 示例弹框 UI 编号。
 * 用于演示常驻层和弹框层的分层打开方式。
 */
export const TEMPLATE_POPUP_UI_ID = 20001;

/**
 * 示例 Overlay UI 编号。
 * 用于演示高于 Popup 的全局引导/阻断层。
 */
export const TEMPLATE_OVERLAY_UI_ID = 30001;

/**
 * 示例框架说明 UI 编号。
 * 用于展示当前 Cocos 示例工程 UI 框架的分层、生命周期和关闭策略。
 */
export const TEMPLATE_GUIDE_UI_ID = 30011;

/**
 * 示例运行诊断 UI 编号。
 * 用于演示玩家运行时可见的 Debug Overlay，消费 RuntimeDiagnosticsModule 聚合快照。
 */
export const TEMPLATE_DEBUG_UI_ID = 30021;

/**
 * 示例 Toast UI 编号。
 * 用于演示短提示层的弱交互界面。
 */
export const TEMPLATE_TOAST_UI_ID = 40001;

/**
 * 示例启动流程停留时长，单位秒。
 * 仅用于演示多阶段 Procedure 切换效果。
 */
export const TEMPLATE_BOOT_PROCEDURE_DELAY_SECONDS = 0.15;

/**
 * 示例配置加载流程停留时长，单位秒。
 * 当前 template 会读取本地 JSON 配置，这个延迟用于让状态面板更容易观察阶段变化。
 */
export const TEMPLATE_CONFIG_LOAD_DELAY_SECONDS = 0.2;

/**
 * 示例网络准备流程停留时长，单位秒。
 * 用于演示网络准备阶段的状态推进。
 */
export const TEMPLATE_NETWORK_PREPARE_DELAY_SECONDS = 0.15;

/**
 * 示例握手流程停留时长，单位秒。
 * 当前默认是本地 mock 握手，后续可替换为真实接入逻辑。
 */
export const TEMPLATE_HANDSHAKE_DELAY_SECONDS = 0.25;

/**
 * 示例启动完成后自动打开框架说明 UI 的延迟，单位秒。
 * 保留一个短延迟可以让用户先看到 Home Page 已经通过 UI 框架打开，再看到 Guide Overlay 覆盖其上。
 */
export const TEMPLATE_STARTUP_GUIDE_DELAY_SECONDS = 0.25;

/**
 * 示例 UI 注册表。
 * 项目组应在这里统一维护 `UIID -> bundleName + prefabPath + component` 映射。
 * `component` 允许直接填写 Cocos `ccclass` 名称，减少配置文件中的脚本导入。
 */
export const TEMPLATE_UI_CONFIGS: UIShowConfigRegistry = {
    [TEMPLATE_SPLASH_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-splash",
        uiKind: "page",
        layer: "Page",
        runtimeFeatures: {
            allowStack: false,
            keepAliveWhenCovered: false,
            consumeInput: true
        },
        closePolicy: {
            allowManualClose: false,
            closeOnMaskTap: false,
            closeOnBackKey: false,
            closeOnEscapeKey: false
        },
        component: "TemplateSplashUICtrl"
    },
    [TEMPLATE_HOME_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-home",
        uiKind: "page",
        layer: "Page",
        runtimeFeatures: {
            allowStack: false,
            keepAliveWhenCovered: true
        },
        component: "TemplateHomeUICtrl"
    },
    [TEMPLATE_PROFILER_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-profiler",
        uiKind: "toast",
        layer: "Toast",
        runtimeFeatures: {
            allowStack: false,
            keepAliveWhenCovered: true,
            consumeInput: false
        },
        closePolicy: {
            allowManualClose: false,
            closeOnMaskTap: false,
            closeOnBackKey: false,
            closeOnEscapeKey: false
        },
        component: "TemplateProfilerUICtrl"
    },
    [TEMPLATE_LOGIN_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-login",
        uiKind: "page",
        layer: "Page",
        runtimeFeatures: {
            allowStack: false,
            keepAliveWhenCovered: false,
            consumeInput: true
        },
        closePolicy: {
            allowManualClose: false,
            closeOnMaskTap: false,
            closeOnBackKey: false,
            closeOnEscapeKey: false
        },
        component: "TemplateLoginUICtrl"
    },
    [TEMPLATE_LOBBY_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-lobby",
        uiKind: "page",
        layer: "Page",
        runtimeFeatures: {
            allowStack: false,
            keepAliveWhenCovered: true,
            consumeInput: true
        },
        closePolicy: {
            allowManualClose: false,
            closeOnMaskTap: false,
            closeOnBackKey: false,
            closeOnEscapeKey: false
        },
        component: "TemplateLobbyUICtrl"
    },
    [TEMPLATE_POPUP_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-popup",
        uiKind: "popup",
        layer: "Popup",
        defaultPauseCoveredUIForm: true,
        maskPolicy: {
            enabled: true,
            color: "#08111D",
            opacity: 196,
            blockInput: true
        },
        modalPolicy: {
            enabled: true,
            affectLayers: ["Page", "HUD"],
            pauseBelow: true,
            suspendHeavyEffectsBelow: true,
            freezeBelow: true
        },
        closePolicy: {
            allowManualClose: true,
            closeOnMaskTap: true,
            closeOnBackKey: true,
            closeOnEscapeKey: true
        },
        component: "TemplatePopupUICtrl"
    },
    [TEMPLATE_OVERLAY_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-overlay",
        uiKind: "overlay",
        layer: "Overlay",
        maskPolicy: {
            enabled: true,
            color: "#040B16",
            opacity: 212,
            blockInput: true
        },
        modalPolicy: {
            enabled: true,
            affectLayers: ["Page", "HUD", "Popup"],
            pauseBelow: true,
            suspendHeavyEffectsBelow: false,
            freezeBelow: true
        },
        closePolicy: {
            allowManualClose: true,
            closeOnMaskTap: true,
            closeOnBackKey: true,
            closeOnEscapeKey: true
        },
        runtimeFeatures: {
            allowStack: false,
            consumeInput: true
        },
        component: "TemplateOverlayUICtrl"
    },
    [TEMPLATE_GUIDE_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-guide",
        uiKind: "overlay",
        layer: "Overlay",
        maskPolicy: {
            enabled: true,
            color: "#040B16",
            opacity: 228,
            blockInput: true
        },
        modalPolicy: {
            enabled: true,
            affectLayers: ["Page", "HUD", "Popup"],
            pauseBelow: true,
            suspendHeavyEffectsBelow: false,
            freezeBelow: false
        },
        closePolicy: {
            allowManualClose: true,
            closeOnMaskTap: true,
            closeOnBackKey: true,
            closeOnEscapeKey: true
        },
        runtimeFeatures: {
            allowStack: false,
            consumeInput: true
        },
        component: "TemplateGuideUICtrl"
    },
    [TEMPLATE_DEBUG_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-debug",
        uiKind: "overlay",
        layer: "Overlay",
        maskPolicy: {
            enabled: true,
            color: "#030913",
            opacity: 224,
            blockInput: true
        },
        modalPolicy: {
            enabled: true,
            affectLayers: ["Page", "HUD", "Popup", "Overlay"],
            pauseBelow: false,
            suspendHeavyEffectsBelow: false,
            freezeBelow: false
        },
        closePolicy: {
            allowManualClose: true,
            closeOnMaskTap: true,
            closeOnBackKey: true,
            closeOnEscapeKey: true
        },
        runtimeFeatures: {
            allowStack: false,
            consumeInput: true
        },
        component: "TemplateDebugUICtrl"
    },
    [TEMPLATE_TOAST_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-toast",
        uiKind: "toast",
        layer: "Toast",
        runtimeFeatures: {
            allowStack: false,
            keepAliveWhenCovered: true,
            consumeInput: false
        },
        closePolicy: {
            allowManualClose: true,
            closeOnMaskTap: false,
            closeOnBackKey: false,
            closeOnEscapeKey: false
        },
        component: "TemplateToastUICtrl"
    }
};

/**
 * 示例实体注册表。
 * 项目组应在这里统一维护 `entityAssetName -> bundleName + prefabPath (+ component)` 映射。
 * 当前 template 暂未放入实体样例，所以默认留空。
 */
export const TEMPLATE_ENTITY_PREFABS: EntityPrefabRegistry = {};
