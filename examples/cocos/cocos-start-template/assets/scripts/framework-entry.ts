import {
    closeTopmostResponsiveCocosUI,
    CocosFrameworkDriver,
    FLFrameworkLaunch,
    FsmModule,
    getCocosFrameworkUICamera,
    ProcedureModule
} from "fl-framework";
import type { CocosFrameworkContext } from "fl-framework";
import { installRuntimeProfiler, type RuntimeProfilerModule } from "fl-framework/profiler";
import {
    _decorator,
    BlockInputEvents,
    Camera,
    Canvas,
    Color,
    director,
    EventKeyboard,
    Graphics,
    Input,
    input,
    isValid,
    KeyCode,
    Label,
    Layers,
    native,
    Node,
    Size,
    sys,
    UITransform,
    view,
    Widget
} from "cc";
import {
    TEMPLATE_CLOSE_PRIORITY_GROUP_NAMES,
    TEMPLATE_DEBUG_UI_ID,
    TEMPLATE_ENTITY_GROUP_NAME,
    TEMPLATE_ENTITY_PREFABS,
    TEMPLATE_GUIDE_UI_ID,
    TEMPLATE_HUD_GROUP_NAME,
    TEMPLATE_HOME_UI_ID,
    TEMPLATE_NETWORK_CHANNEL_ID,
    TEMPLATE_NETWORK_RPC_TIMEOUT,
    TEMPLATE_OVERLAY_GROUP_NAME,
    TEMPLATE_OVERLAY_UI_ID,
    TEMPLATE_PAGE_GROUP_NAME,
    TEMPLATE_POPUP_GROUP_NAME,
    TEMPLATE_POPUP_UI_ID,
    TEMPLATE_TOAST_GROUP_NAME,
    TEMPLATE_TOAST_UI_ID,
    TEMPLATE_UI_CONFIGS
} from "./template-config";
import { TemplateBootProcedure } from "./procedure/template-boot-procedure";
import { TemplateConfigLoadProcedure } from "./procedure/template-config-load-procedure";
import { TemplateHomeProcedure } from "./procedure/template-home-procedure";
import { TemplateHotUpdateProcedure } from "./procedure/template-hot-update-procedure";
import { TemplateLobbyProcedure } from "./procedure/template-lobby-procedure";
import { TemplateLoginProcedure } from "./procedure/template-login-procedure";
import { TemplateNetworkPrepareProcedure } from "./procedure/template-network-prepare-procedure";
import { TemplatePreloadProcedure } from "./procedure/template-preload-procedure";
import { installTemplateProjectRuntime } from "./project/template-project-runtime";
import { TemplateLaunchState } from "./services/template-launch-state";
import { applyConfiguredTemplateRuntimeServices } from "./services/template-runtime-service-installer";
import { createTemplateUIFreezeDisplay } from "./services/template-ui-freeze-display-factory";
import "./ui/register-template-ui-controllers";

const { ccclass } = _decorator;

const STATUS_REFRESH_INTERVAL = 0.5;
const DEBUG_DOCK_BUTTON_WIDTH = 108;
const DEBUG_DOCK_BUTTON_HEIGHT = 36;
const DEBUG_DOCK_PANEL_WIDTH = 264;
const DEBUG_DOCK_PANEL_HEIGHT = 304;
const QUICK_ACTION_BUTTON_WIDTH = 106;
const QUICK_ACTION_BUTTON_HEIGHT = 36;
const VERSION_BADGE_WIDTH = 176;
const VERSION_BADGE_HEIGHT = 28;
const TEMPLATE_NATIVE_HOT_UPDATE_APP_ID = "godmud-template";
const TEMPLATE_NATIVE_HOT_UPDATE_CHANNEL = "dev";

interface QuickActionButtonConfig {
    name: string;
    label: string;
    row: number;
    column: number;
    onTap: () => void;
}

interface RuntimeRoots {
    runtimeRoot: Node;
    canvasRoot: Node;
    pageRoot: Node;
    hudRoot: Node;
    freezeRoot: Node;
    popupRoot: Node;
    overlayRoot: Node;
    toastRoot: Node;
    entityRoot: Node;
}

@ccclass("FrameworkEntry")
export class FrameworkEntry extends CocosFrameworkDriver {
    private _context: CocosFrameworkContext<RuntimeProfilerModule> | null = null;
    private _runtimeRoots: RuntimeRoots | null = null;
    private _statusPanelNode: Node | null = null;
    private _statusLabel: Label | null = null;
    private _versionLabel: Label | null = null;
    private _bootVisibleVersion: string | null = null;
    private _bootVersionCaptured = false;
    private _debugDockPanelNode: Node | null = null;
    private _fsmModule: FsmModule | null = null;
    private _procedureModule: ProcedureModule | null = null;
    private _statusElapsed = STATUS_REFRESH_INTERVAL;

    private readonly _onKeyDown = (event: EventKeyboard): void => {
        this.handleGlobalKeyDown(event);
    };

    start(): void {
        console.info("[fl-framework][cocos-start-template] FrameworkEntry.start begin");

        try {
            this.captureBootVisibleVersion();
            installTemplateProjectRuntime();
            applyConfiguredTemplateRuntimeServices();

            const roots = this.ensureRuntimeRoots();
            console.info("[fl-framework][cocos-start-template] runtime roots ready");

            this._context = this.bootstrap({
                uiRoot: roots.pageRoot,
                pageRoot: roots.pageRoot,
                hudRoot: roots.hudRoot,
                popupRoot: roots.popupRoot,
                uiFreezeRoot: roots.freezeRoot,
                overlayRoot: roots.overlayRoot,
                toastRoot: roots.toastRoot,
                entityRoot: roots.entityRoot,
                uiConfigs: TEMPLATE_UI_CONFIGS,
                entityPrefabs: TEMPLATE_ENTITY_PREFABS,
                uiFreezeBackendOptions: {
                    displayFactory: createTemplateUIFreezeDisplay
                },
                pageGroupName: TEMPLATE_PAGE_GROUP_NAME,
                hudGroupName: TEMPLATE_HUD_GROUP_NAME,
                popupGroupName: TEMPLATE_POPUP_GROUP_NAME,
                overlayGroupName: TEMPLATE_OVERLAY_GROUP_NAME,
                toastGroupName: TEMPLATE_TOAST_GROUP_NAME,
                entityGroupName: TEMPLATE_ENTITY_GROUP_NAME,
                networkChannelId: TEMPLATE_NETWORK_CHANNEL_ID,
                networkRpcTimeout: TEMPLATE_NETWORK_RPC_TIMEOUT,
                profilerModule: installRuntimeProfiler
            });
            console.info("[fl-framework][cocos-start-template] framework bootstrap complete");
            this.logUICameraStatus();

            this.initializeTemplateProcedures();
            console.info("[fl-framework][cocos-start-template] procedures started");

            this._statusLabel = this.ensureDebugDock(roots.hudRoot);
            this._versionLabel = this.ensureVersionBadge(roots.toastRoot);
            this.bindGlobalKeyboardShortcuts();
            this.refreshStatusLabel();
            this.refreshVersionLabel();
            console.info("[fl-framework][cocos-start-template] status panel ready");
        } catch (error) {
            console.error("[fl-framework][cocos-start-template] FrameworkEntry.start failed", error);
            throw error;
        }
    }

    override update(deltaTime: number): void {
        super.update(deltaTime);
        this._statusElapsed += deltaTime;
        if (this._statusElapsed < STATUS_REFRESH_INTERVAL) {
            return;
        }

        this._statusElapsed = 0;
        this.refreshStatusLabel();
        this.refreshVersionLabel();
    }

    protected override onDestroy(): void {
        this.unbindGlobalKeyboardShortcuts();
        if (this._runtimeRoots && isValid(this._runtimeRoots.runtimeRoot)) {
            this._runtimeRoots.runtimeRoot.destroy();
        }

        this._statusPanelNode = null;
        this._statusLabel = null;
        this._versionLabel = null;
        this._bootVisibleVersion = null;
        this._bootVersionCaptured = false;
        this._debugDockPanelNode = null;
        this._runtimeRoots = null;
        this._context = null;
        this._fsmModule = null;
        this._procedureModule = null;
        super.onDestroy();
    }

    private bindGlobalKeyboardShortcuts(): void {
        input.off(Input.EventType.KEY_DOWN, this._onKeyDown, this);
        input.on(Input.EventType.KEY_DOWN, this._onKeyDown, this);
    }

    private unbindGlobalKeyboardShortcuts(): void {
        input.off(Input.EventType.KEY_DOWN, this._onKeyDown, this);
    }

    private handleGlobalKeyDown(event: EventKeyboard): void {
        switch (event.keyCode) {
            case KeyCode.ESCAPE:
                this.tryCloseTopmostResponsiveUI("escape");
                return;
            case KeyCode.MOBILE_BACK:
                this.tryCloseTopmostResponsiveUI("back");
                return;
            case KeyCode.KEY_P:
                this.openTemplateUI(TEMPLATE_POPUP_UI_ID, {
                    source: "FrameworkEntry",
                    openedFrom: "keyboard-p"
                });
                return;
            case KeyCode.KEY_O:
                this.openTemplateUI(TEMPLATE_OVERLAY_UI_ID, {
                    source: "FrameworkEntry",
                    openedFrom: "keyboard-o"
                });
                return;
            case KeyCode.KEY_H:
                this.openTemplateUI(TEMPLATE_GUIDE_UI_ID, {
                    source: "FrameworkEntry",
                    openedFrom: "keyboard-h"
                });
                return;
            case KeyCode.KEY_D:
                this.openTemplateUI(TEMPLATE_DEBUG_UI_ID, {
                    source: "FrameworkEntry",
                    openedFrom: "keyboard-d"
                });
                return;
            case KeyCode.KEY_T:
                this.openTemplateUI(TEMPLATE_TOAST_UI_ID, {
                    source: "FrameworkEntry",
                    openedFrom: "keyboard-t",
                    durationSeconds: 2.4,
                    message: "已通过快捷键打开提示。"
                });
                return;
            case KeyCode.KEY_G:
                this.logAssetDiagnostics();
                return;
            default:
                return;
        }
    }

    private tryCloseTopmostResponsiveUI(trigger: "back" | "escape"): boolean {
        if (!this._context) {
            return false;
        }

        return closeTopmostResponsiveCocosUI({
            uiModule: this._context.uiModule,
            groupScanOrder: TEMPLATE_CLOSE_PRIORITY_GROUP_NAMES,
            trigger,
            uiConfigRegistry: TEMPLATE_UI_CONFIGS,
            closeUserData: {
                source: "FrameworkEntry",
                trigger
            }
        });
    }

    private openTemplateUI(uiId: number, userData: Object): boolean {
        if (!this._context) {
            return false;
        }

        const uiModule = this._context.uiModule;
        if (uiModule.hasUICtrl(uiId) || uiModule.isLoadingUICtrl(uiId)) {
            return false;
        }

        uiModule.openUICtrl(uiId, { userData });
        return true;
    }

    private initializeTemplateProcedures(): void {
        this._fsmModule = FLFrameworkLaunch.getModule(FsmModule);
        this._procedureModule = FLFrameworkLaunch.getModule(ProcedureModule);
        this._procedureModule.initialize(
            this._fsmModule,
            new TemplateBootProcedure(),
            new TemplateConfigLoadProcedure(),
            new TemplateHotUpdateProcedure(),
            new TemplateNetworkPrepareProcedure(),
            new TemplatePreloadProcedure(),
            new TemplateHomeProcedure(),
            new TemplateLoginProcedure(),
            new TemplateLobbyProcedure()
        );
        this._procedureModule.startProcedure(TemplateBootProcedure);
    }

    private ensureRuntimeRoots(): RuntimeRoots {
        if (this._runtimeRoots && isValid(this._runtimeRoots.runtimeRoot)) {
            return this._runtimeRoots;
        }

        const scene = director.getScene();
        if (!scene) {
            throw new Error("Cocos scene is invalid.");
        }

        const runtimeRoot = this.ensureChildNode(scene, "FrameworkRuntimeRoot", Layers.Enum.DEFAULT);
        const entityRoot = this.ensureChildNode(runtimeRoot, "EntityRoot", Layers.Enum.DEFAULT);
        const canvasRoot = this.ensureCanvasRoot(runtimeRoot);
        const pageRoot = this.ensureFullScreenLayer(canvasRoot, "PageRoot");
        const hudRoot = this.ensureFullScreenLayer(canvasRoot, "HUDRoot");
        const freezeRoot = this.ensureFullScreenLayer(canvasRoot, "FreezeRoot");
        const popupRoot = this.ensureFullScreenLayer(canvasRoot, "PopupRoot");
        const overlayRoot = this.ensureFullScreenLayer(canvasRoot, "OverlayRoot");
        const toastRoot = this.ensureFullScreenLayer(canvasRoot, "ToastRoot");

        pageRoot.setSiblingIndex(0);
        hudRoot.setSiblingIndex(1);
        freezeRoot.setSiblingIndex(2);
        popupRoot.setSiblingIndex(3);
        overlayRoot.setSiblingIndex(4);
        toastRoot.setSiblingIndex(5);

        this._runtimeRoots = {
            runtimeRoot,
            canvasRoot,
            pageRoot,
            hudRoot,
            freezeRoot,
            popupRoot,
            overlayRoot,
            toastRoot,
            entityRoot
        };
        return this._runtimeRoots;
    }

    private ensureVersionBadge(hudRoot: Node): Label {
        const badgeNode = this.ensureChildNode(hudRoot, "VersionBadge", Layers.Enum.UI_2D);
        const widget = badgeNode.getComponent(Widget) ?? badgeNode.addComponent(Widget);
        widget.isAlignLeft = true;
        widget.left = 18;
        widget.isAlignBottom = true;
        widget.bottom = 14;

        const transform = badgeNode.getComponent(UITransform) ?? badgeNode.addComponent(UITransform);
        transform.setContentSize(VERSION_BADGE_WIDTH, VERSION_BADGE_HEIGHT);
        badgeNode.removeAllChildren();
        this.drawRoundedPanel(
            badgeNode,
            VERSION_BADGE_WIDTH,
            VERSION_BADGE_HEIGHT,
            8,
            new Color(5, 14, 25, 168),
            new Color(82, 133, 195, 180),
            1
        );

        const label = this.createSimpleLabel(
            badgeNode,
            "VersionBadgeLabel",
            "v--",
            0,
            0,
            VERSION_BADGE_WIDTH - 24,
            VERSION_BADGE_HEIGHT - 6,
            13,
            new Color(214, 226, 240, 238)
        );
        label.horizontalAlign = 0;
        label.verticalAlign = 1;
        label.enableWrapText = false;
        return label;
    }

    private ensureDebugDock(hudRoot: Node): Label {
        const dockNode = this.ensureChildNode(hudRoot, "FrameworkDebugDock", Layers.Enum.UI_2D);
        const widget = dockNode.getComponent(Widget) ?? dockNode.addComponent(Widget);
        widget.isAlignTop = true;
        widget.top = 24;
        widget.isAlignRight = true;
        widget.right = 56;

        const transform = dockNode.getComponent(UITransform) ?? dockNode.addComponent(UITransform);
        transform.setContentSize(DEBUG_DOCK_PANEL_WIDTH, DEBUG_DOCK_PANEL_HEIGHT + 52);

        dockNode.removeAllChildren();

        const buttonNode = new Node("ToolsButton");
        buttonNode.layer = Layers.Enum.UI_2D;
        dockNode.addChild(buttonNode);
        const buttonTransform = buttonNode.addComponent(UITransform);
        buttonTransform.setContentSize(DEBUG_DOCK_BUTTON_WIDTH, DEBUG_DOCK_BUTTON_HEIGHT);
        buttonNode.setPosition((DEBUG_DOCK_PANEL_WIDTH - DEBUG_DOCK_BUTTON_WIDTH) / 2, 0, 0);
        buttonNode.addComponent(BlockInputEvents);
        this.drawRoundedPanel(
            buttonNode,
            DEBUG_DOCK_BUTTON_WIDTH,
            DEBUG_DOCK_BUTTON_HEIGHT,
            18,
            new Color(9, 20, 34, 230),
            new Color(105, 176, 255, 255),
            2
        );
        this.createSimpleLabel(
            buttonNode,
            "ToolsButtonLabel",
            "工具",
            0,
            0,
            DEBUG_DOCK_BUTTON_WIDTH - 16,
            DEBUG_DOCK_BUTTON_HEIGHT - 8,
            16,
            new Color(245, 247, 250, 255)
        );
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            if (!this._debugDockPanelNode) {
                return;
            }

            this._debugDockPanelNode.active = !this._debugDockPanelNode.active;
        }, this);

        const panelNode = new Node("ToolsPanel");
        panelNode.layer = Layers.Enum.UI_2D;
        dockNode.addChild(panelNode);
        const panelTransform = panelNode.addComponent(UITransform);
        panelTransform.setContentSize(DEBUG_DOCK_PANEL_WIDTH, DEBUG_DOCK_PANEL_HEIGHT);
        panelNode.setPosition(0, -(DEBUG_DOCK_PANEL_HEIGHT / 2 + DEBUG_DOCK_BUTTON_HEIGHT / 2 + 10), 0);
        panelNode.addComponent(BlockInputEvents);
        this._debugDockPanelNode = panelNode;
        this._debugDockPanelNode.active = false;

        this.drawRoundedPanel(
            panelNode,
            DEBUG_DOCK_PANEL_WIDTH,
            DEBUG_DOCK_PANEL_HEIGHT,
            22,
            new Color(8, 17, 30, 236),
            new Color(73, 132, 218, 255),
            2.5
        );
        this.createSimpleLabel(
            panelNode,
            "ToolsTitle",
            "运行工具",
            0,
            124,
            224,
            28,
            24,
            new Color(244, 247, 252, 255)
        );
        this.createSimpleLabel(
            panelNode,
            "ToolsHint",
            "快捷键 P / O / T / H / D / G / ESC",
            0,
            96,
            224,
            24,
            14,
            new Color(163, 183, 212, 255)
        );

        const actions: QuickActionButtonConfig[] = [
            {
                name: "PopupButton",
                label: "打开弹框",
                row: 0,
                column: 0,
                onTap: () => {
                    this.openTemplateUI(TEMPLATE_POPUP_UI_ID, {
                        source: "QuickActionPanel",
                        openedFrom: "hud-popup"
                    });
                }
            },
            {
                name: "OverlayButton",
                label: "打开覆盖层",
                row: 0,
                column: 1,
                onTap: () => {
                    this.openTemplateUI(TEMPLATE_OVERLAY_UI_ID, {
                        source: "QuickActionPanel",
                        openedFrom: "hud-overlay"
                    });
                }
            },
            {
                name: "ToastButton",
                label: "打开提示",
                row: 1,
                column: 0,
                onTap: () => {
                    this.openTemplateUI(TEMPLATE_TOAST_UI_ID, {
                        source: "QuickActionPanel",
                        openedFrom: "hud-toast",
                        durationSeconds: 2.4,
                        message: "已从工具面板打开提示。"
                    });
                }
            },
            {
                name: "GuideButton",
                label: "框架说明",
                row: 1,
                column: 1,
                onTap: () => {
                    this.openTemplateUI(TEMPLATE_GUIDE_UI_ID, {
                        source: "QuickActionPanel",
                        openedFrom: "hud-guide"
                    });
                }
            },
            {
                name: "DebugButton",
                label: "运行诊断",
                row: 2,
                column: 0,
                onTap: () => {
                    this.openTemplateUI(TEMPLATE_DEBUG_UI_ID, {
                        source: "QuickActionPanel",
                        openedFrom: "hud-debug"
                    });
                }
            },
            {
                name: "CloseTopButton",
                label: "关闭顶层",
                row: 2,
                column: 1,
                onTap: () => {
                    this.tryCloseTopmostResponsiveUI("escape");
                }
            }
        ];

        for (const action of actions) {
            this.createQuickActionButton(panelNode, action);
        }

        const statusNode = new Node("StatusSummary");
        statusNode.layer = Layers.Enum.UI_2D;
        panelNode.addChild(statusNode);
        this._statusPanelNode = statusNode;

        const statusTransform = statusNode.addComponent(UITransform);
        statusTransform.setContentSize(DEBUG_DOCK_PANEL_WIDTH - 28, 86);
        statusNode.setPosition(0, -104, 0);
        this.drawRoundedPanel(
            statusNode,
            DEBUG_DOCK_PANEL_WIDTH - 28,
            86,
            16,
            new Color(14, 26, 44, 255),
            new Color(54, 101, 173, 255),
            1.5
        );

        const label = this.createSimpleLabel(
            statusNode,
            "StatusSummaryLabel",
            "",
            0,
            0,
            DEBUG_DOCK_PANEL_WIDTH - 52,
            66,
            13,
            new Color(232, 238, 246, 255)
        );
        label.lineHeight = 16;
        label.enableWrapText = true;
        return label;
    }

    private drawRoundedPanel(
        targetNode: Node,
        width: number,
        height: number,
        radius: number,
        fillColor: Color,
        strokeColor: Color,
        strokeWidth: number
    ): void {
        const graphics = targetNode.getComponent(Graphics) ?? targetNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = fillColor;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.fill();
        graphics.lineWidth = strokeWidth;
        graphics.strokeColor = strokeColor;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.stroke();
    }

    private createSimpleLabel(
        parent: Node,
        name: string,
        text: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        color: Color
    ): Label {
        const labelNode = new Node(name);
        labelNode.layer = parent.layer;
        parent.addChild(labelNode);

        const transform = labelNode.addComponent(UITransform);
        transform.setContentSize(width, height);
        labelNode.setPosition(posX, posY, 0);

        const label = labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 8;
        label.color = color;
        label.enableWrapText = true;
        return label;
    }

    private createQuickActionButton(panelNode: Node, config: QuickActionButtonConfig): void {
        const buttonNode = new Node(config.name);
        buttonNode.layer = panelNode.layer;
        panelNode.addChild(buttonNode);

        const transform = buttonNode.addComponent(UITransform);
        transform.setContentSize(QUICK_ACTION_BUTTON_WIDTH, QUICK_ACTION_BUTTON_HEIGHT);
        buttonNode.setPosition(config.column === 0 ? -58 : 58, 48 - config.row * 44, 0);
        buttonNode.addComponent(BlockInputEvents);

        this.drawRoundedPanel(
            buttonNode,
            QUICK_ACTION_BUTTON_WIDTH,
            QUICK_ACTION_BUTTON_HEIGHT,
            12,
            new Color(20, 35, 58, 252),
            new Color(92, 154, 238, 255),
            1.8
        );

        const labelNode = new Node(`${config.name}Label`);
        labelNode.layer = panelNode.layer;
        buttonNode.addChild(labelNode);
        const labelTransform = labelNode.addComponent(UITransform);
        labelTransform.setContentSize(QUICK_ACTION_BUTTON_WIDTH - 20, QUICK_ACTION_BUTTON_HEIGHT - 10);
        labelNode.setPosition(0, 0, 0);

        const label = labelNode.addComponent(Label);
        label.string = config.label;
        label.fontSize = 15;
        label.lineHeight = 20;
        label.enableWrapText = true;
        label.horizontalAlign = 1;
        label.verticalAlign = 1;
        label.color = new Color(244, 247, 252, 255);

        buttonNode.on(Node.EventType.TOUCH_END, config.onTap, this);
    }

    private refreshStatusLabel(): void {
        if (!this._statusLabel || !this._context) {
            return;
        }

        const now = new Date();
        const loadedUICount = this._context.uiModule.getAllLoadedUICtrls().length;
        const currentProcedureName = this.resolveCurrentProcedureName();
        const launchSnapshot = TemplateLaunchState.snapshot();
        const uiCamera = this.resolveFrameworkUICamera();
        const popupUIVisible = this._context.uiModule.hasUICtrl(TEMPLATE_POPUP_UI_ID) ? "on" : "off";
        const overlayUIVisible = this._context.uiModule.hasUICtrl(TEMPLATE_OVERLAY_UI_ID) ? "on" : "off";
        const assetDiagnosticsLines = this.buildAssetDiagnosticsLines();
        const compactAssetSummary = assetDiagnosticsLines[0] ?? "资源：暂无数据";
        const freezeBackendEnabled = this._context.uiModule.getFreezeBackend() ? "开启" : "关闭";
        const timeText = `${this.padTime(now.getHours())}:${this.padTime(now.getMinutes())}:${this.padTime(now.getSeconds())}`;

        this._statusLabel.string = [
            `${currentProcedureName}  |  界面 ${loadedUICount}  |  ${timeText}`,
            `弹框 ${this.toChineseSwitch(popupUIVisible)}  覆盖层 ${this.toChineseSwitch(overlayUIVisible)}  相机 ${uiCamera ? "就绪" : "缺失"}`,
            `配置 ${this.toChineseStatus(launchSnapshot.configStatus)}  热更 ${this.toChineseStatus(launchSnapshot.hotUpdateStatus)}  网络 ${this.toChineseStatus(launchSnapshot.networkStatus)}  冻结 ${freezeBackendEnabled}`,
            compactAssetSummary
        ].join("\n");
    }

    private refreshVersionLabel(): void {
        if (!this._versionLabel) {
            return;
        }

        this._versionLabel.string = `v${this.resolveVisibleVersion()}`;
    }

    private resolveVisibleVersion(): string {
        const launchSnapshot = TemplateLaunchState.snapshot();
        const hotUpdateConfig = launchSnapshot.bootstrapConfig?.hotUpdate;
        if (!this._bootVersionCaptured) {
            this.captureBootVisibleVersion(hotUpdateConfig?.appId, hotUpdateConfig?.channel);
        }

        return this._bootVisibleVersion
            ?? launchSnapshot.hotUpdateResult?.activeVersionId
            ?? launchSnapshot.hotUpdateResult?.targetVersionId
            ?? hotUpdateConfig?.currentVersion
            ?? "unknown";
    }

    private captureBootVisibleVersion(appId?: string, channel?: string): void {
        this._bootVersionCaptured = true;
        const activeVersionId = this.readNativeActiveVersionId(
            appId || TEMPLATE_NATIVE_HOT_UPDATE_APP_ID,
            channel || TEMPLATE_NATIVE_HOT_UPDATE_CHANNEL
        );
        if (activeVersionId) {
            this._bootVisibleVersion = activeVersionId;
        }
    }

    private readNativeActiveVersionId(appId: string, channel: string): string | null {
        if (!sys.isNative || !native?.fileUtils) {
            return null;
        }

        const activeStatePath = this.joinPath(
            native.fileUtils.getWritablePath(),
            "fl-framework-hot-update",
            this.sanitizePathSegment(appId),
            this.sanitizePathSegment(channel),
            "active.json"
        );
        if (!native.fileUtils.isFileExist(activeStatePath)) {
            return null;
        }

        try {
            const raw = JSON.parse(native.fileUtils.getStringFromFile(activeStatePath) || "null") as {
                activeVersionId?: unknown;
            } | null;
            return typeof raw?.activeVersionId === "string" && raw.activeVersionId.length > 0
                ? raw.activeVersionId
                : null;
        } catch (error) {
            console.warn("[fl-framework][cocos-start-template] read active hot update version failed", error);
            return null;
        }
    }

    private joinPath(...parts: string[]): string {
        return parts
            .filter((part) => part.length > 0)
            .join("/")
            .replace(/\\/g, "/")
            .replace(/\/+/g, "/");
    }

    private sanitizePathSegment(value: string): string {
        return value.trim().replace(/[^a-zA-Z0-9._-]/g, "_") || "default";
    }

    private buildAssetDiagnosticsLines(): string[] {
        if (!this._context) {
            return [];
        }

        const snapshot = this._context.assetHelper.dumpDiagnosticsSnapshot();
        const summary = snapshot.summary;
        const retainedRecords = snapshot.assetGraph
            .filter((item) => item.refCount > 0)
            .slice(0, 3)
            .map((item) => `${item.bundleName}/${item.assetName}:${item.refCount}`);
        const blockedBundles = snapshot.unloadBlockedBundleNames.slice(0, 3);

        return [
            `资源：总数 ${summary.assetCount} / 活跃 ${summary.activeAssetCount} / 保留 ${summary.retainedAssetCount} / 空闲 ${summary.idleAssetCount}`,
            `Bundle：已加载 ${summary.loadedBundleCount} / 可卸载 ${summary.unloadableBundleCount} / 阻塞 ${snapshot.unloadBlockedBundleNames.length}`,
            `后端保留：${summary.backendRetainedAssetCount} / 空闲保留 ${summary.backendRetainedIdleAssetCount} / 作用域 ${summary.scopeCount}`,
            `阻塞 Bundle：${blockedBundles.length > 0 ? blockedBundles.join(", ") : "无"}`,
            `高引用资源：${retainedRecords.length > 0 ? retainedRecords.join(" | ") : "无"}`
        ];
    }

    private logAssetDiagnostics(): void {
        if (!this._context) {
            return;
        }

        const snapshot = this._context.assetHelper.dumpDiagnosticsSnapshot();
        console.group("[fl-framework][cocos-start-template] asset diagnostics");
        console.info("summary", snapshot.summary);
        console.info("unloadBlockedBundleNames", snapshot.unloadBlockedBundleNames);
        console.info("backendRetainedIdleAssetKeys", snapshot.backendRetainedIdleAssetKeys);
        console.info("assetGraph", snapshot.assetGraph);
        console.info("bundleGraph", snapshot.bundleGraph);
        console.info("scopeInfos", snapshot.scopeInfos);
        console.groupEnd();
    }

    private logUICameraStatus(): void {
        const uiCamera = this.resolveFrameworkUICamera();
        if (!uiCamera) {
            console.warn("[fl-framework][cocos-start-template] ui camera missing, UI may not render correctly in 3D scene");
            return;
        }

        console.info(
            "[fl-framework][cocos-start-template] ui camera ready",
            uiCamera.node?.name ?? "unknown",
            `priority=${uiCamera.priority}`,
            `visibility=${uiCamera.visibility}`
        );
    }

    private resolveFrameworkUICamera(): Camera | null {
        return getCocosFrameworkUICamera(this._context);
    }

    private resolveCurrentProcedureName(): string {
        if (!this._procedureModule) {
            return "未初始化";
        }

        try {
            return this.mapProcedureDisplayName(this._procedureModule.currentProcedure.constructor.name);
        } catch {
            return "未启动";
        }
    }

    private mapProcedureDisplayName(procedureName: string): string {
        switch (procedureName) {
            case "TemplateBootProcedure":
                return "启动";
            case "TemplateConfigLoadProcedure":
                return "加载配置";
            case "TemplateHotUpdateProcedure":
                return "热更新";
            case "TemplateNetworkPrepareProcedure":
                return "网络准备";
            case "TemplatePreloadProcedure":
                return "预加载";
            case "TemplateHomeProcedure":
                return "首页";
            default:
                return procedureName;
        }
    }

    private toChineseSwitch(value: "on" | "off"): string {
        return value === "on" ? "显示" : "隐藏";
    }

    private toChineseStatus(value: string): string {
        switch (value) {
            case "pending":
                return "待执行";
            case "running":
                return "进行中";
            case "completed":
                return "完成";
            case "failed":
                return "失败";
            case "not-started":
                return "未开始";
            default:
                return value;
        }
    }

    private ensureCanvasRoot(parent: Node): Node {
        const canvasRoot = this.ensureChildNode(parent, "AppCanvas", Layers.Enum.UI_2D);
        const canvas = canvasRoot.getComponent(Canvas) ?? canvasRoot.addComponent(Canvas);
        const designSize = this.resolveDesignSize();
        canvas.alignCanvasWithScreen = true;
        void canvas;

        const transform = canvasRoot.getComponent(UITransform) ?? canvasRoot.addComponent(UITransform);
        transform.setContentSize(designSize.width, designSize.height);

        const widget = canvasRoot.getComponent(Widget) ?? canvasRoot.addComponent(Widget);
        widget.isAlignLeft = true;
        widget.left = 0;
        widget.isAlignRight = true;
        widget.right = 0;
        widget.isAlignTop = true;
        widget.top = 0;
        widget.isAlignBottom = true;
        widget.bottom = 0;
        widget.updateAlignment();
        return canvasRoot;
    }

    private ensureFullScreenLayer(parent: Node, name: string): Node {
        const layerNode = this.ensureChildNode(parent, name, Layers.Enum.UI_2D);
        const transform = layerNode.getComponent(UITransform) ?? layerNode.addComponent(UITransform);
        const designSize = this.resolveDesignSize();
        transform.setContentSize(designSize.width, designSize.height);

        const widget = layerNode.getComponent(Widget) ?? layerNode.addComponent(Widget);
        widget.isAlignLeft = true;
        widget.left = 0;
        widget.isAlignRight = true;
        widget.right = 0;
        widget.isAlignTop = true;
        widget.top = 0;
        widget.isAlignBottom = true;
        widget.bottom = 0;
        widget.updateAlignment();
        return layerNode;
    }

    private ensureChildNode(parent: Node, name: string, layer: number): Node {
        const existing = parent.getChildByName(name);
        if (existing) {
            existing.layer = layer;
            return existing;
        }

        const node = new Node(name);
        node.layer = layer;
        node.setPosition(0, 0, 0);
        parent.addChild(node);
        return node;
    }

    private resolveDesignSize(): Size {
        const designSize = view.getDesignResolutionSize();
        if (designSize.width > 0 && designSize.height > 0) {
            return designSize;
        }

        return view.getVisibleSize();
    }

    private padTime(value: number): string {
        return value < 10 ? `0${value}` : `${value}`;
    }
}
