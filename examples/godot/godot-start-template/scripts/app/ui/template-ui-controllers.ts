import { GodotUICtrl, type GodotUIHandle, type GodotUIShowConfigRegistry } from "fl-framework";
import {
    GODOT_GUIDE_UI_ID,
    GODOT_HOME_UI_ID,
    GODOT_LOBBY_UI_ID,
    GODOT_LOGIN_UI_ID,
    GODOT_PROFILER_PANEL_UI_ID,
    GODOT_PROFILER_UI_ID,
    GODOT_SPLASH_UI_ID
} from "../template-config.js";
import { GodotTemplateLaunchState } from "../services/template-launch-state.js";
import {
    GodotProfilerHudUICtrl,
    GodotProfilerPanelUICtrl
} from "./godot-profiler-ui-controllers.js";

interface TextCapableGodotHandle extends GodotUIHandle {
    setText?(text: string): void;
    metadata?: Record<string, unknown>;
}

class GodotTemplateUICtrl extends GodotUICtrl {
    constructor(
        private readonly _templateHandle: TextCapableGodotHandle,
        private readonly _title: string,
        private readonly _body: string
    ) {
        super(_templateHandle);
    }

    override onInit(UIID: number, uiCtrlAssetName: string, uiGroup: Parameters<GodotUICtrl["onInit"]>[2], pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.refreshText(userData);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.refreshText(userData);
    }

    private refreshText(userData?: Object): void {
        const source = (userData as { source?: string } | undefined)?.source ?? "framework";
        const snapshot = GodotTemplateLaunchState.snapshot();
        this._templateHandle.metadata = {
            ...(this._templateHandle.metadata ?? {}),
            title: this._title,
            source,
            currentProcedure: snapshot.currentProcedure
        };
        this._templateHandle.setText?.([
            this._title,
            this._body,
            `source=${source}`,
            `procedure=${snapshot.currentProcedure}`,
            `opened=${snapshot.openedScreens.join(",") || "none"}`
        ].join("\n"));
    }
}

export function createGodotTemplateUIConfigs(): GodotUIShowConfigRegistry {
    return {
        [GODOT_SPLASH_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-splash",
            uiKind: "page",
            runtimeFeatures: {
                singleton: true,
                allowStack: false
            },
            ctrlFactory: (handle) => new GodotTemplateUICtrl(
                handle,
                "Splash UI",
                "第一个屏幕通过 UIModule.openUICtrl 打开，用来承接配置、预加载和网络准备阶段。"
            )
        },
        [GODOT_HOME_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-home",
            uiKind: "page",
            runtimeFeatures: {
                singleton: true,
                allowStack: false,
                keepAliveWhenCovered: true
            },
            ctrlFactory: (handle) => new GodotTemplateUICtrl(
                handle,
                "Home UI",
                "启动链路完成后进入首页。真实项目可以从这里跳登录、选服、大厅或主城。"
            )
        },
        [GODOT_PROFILER_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-profiler-hud",
            uiKind: "hud",
            runtimeFeatures: {
                persistent: true,
                singleton: true,
                consumeInput: false
            },
            ctrlFactory: (handle) => new GodotProfilerHudUICtrl(handle)
        },
        [GODOT_PROFILER_PANEL_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-profiler-panel",
            uiKind: "overlay",
            maskPolicy: {
                enabled: true,
                opacity: 180,
                color: "#000000",
                blockInput: true
            },
            closePolicy: {
                allowManualClose: true,
                closeOnBackKey: true,
                closeOnEscapeKey: true,
                closeOnMaskTap: true
            },
            runtimeFeatures: {
                singleton: true,
                allowStack: false
            },
            ctrlFactory: (handle) => new GodotProfilerPanelUICtrl(handle)
        },
        [GODOT_GUIDE_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-guide-overlay",
            uiKind: "overlay",
            maskPolicy: {
                enabled: true,
                opacity: 160,
                color: "#000000",
                blockInput: true
            },
            closePolicy: {
                allowManualClose: true,
                closeOnBackKey: true,
                closeOnEscapeKey: true,
                closeOnMaskTap: false
            },
            ctrlFactory: (handle) => new GodotTemplateUICtrl(
                handle,
                "Framework Guide Overlay",
                "框架说明页也必须走 UI 注册表和 Overlay 层，证明说明页不是场景硬编码。"
            )
        },
        [GODOT_LOGIN_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-login",
            uiKind: "page",
            ctrlFactory: (handle) => new GodotTemplateUICtrl(
                handle,
                "Login UI",
                "登录示例页用于承接账号 SDK、登录 RPC 和选服前置流程。"
            )
        },
        [GODOT_LOBBY_UI_ID]: {
            bundleName: "ui",
            prefabPath: "template-lobby",
            uiKind: "page",
            ctrlFactory: (handle) => new GodotTemplateUICtrl(
                handle,
                "Lobby UI",
                "大厅示例页用于承接真实商业项目的大厅、主城或战斗入口。"
            )
        }
    };
}
