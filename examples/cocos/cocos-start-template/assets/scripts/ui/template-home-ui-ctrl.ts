import { _decorator, BlockInputEvents, Color, Graphics, Label, Node, UITransform } from "cc";
import { CocosUICtrl, FLFrameworkLaunch, ui } from "fl-framework";
import { TEMPLATE_DEBUG_UI_ID, TEMPLATE_GUIDE_UI_ID } from "../template-config";
import { TemplateBusinessFlowState } from "../services/template-business-flow-state";
import { TemplateLaunchState } from "../services/template-launch-state";
import type { GuideTopicId } from "./template-guide-content";

const { ccclass } = _decorator;

@ccclass("TemplateHomeUICtrl")
export class TemplateHomeUICtrl extends CocosUICtrl {
    private _pausedByStack = false;
    private _coveredByModal = false;
    private _heavyEffectsSuspended = false;
    private _freezeActive = false;

    private readonly _openGuideHandler = (): void => {
        this.openFrameworkGuide();
    };

    private readonly _openDebugHandler = (): void => {
        this.openRuntimeDiagnostics();
    };

    private readonly _enterLoginFlowHandler = (): void => {
        TemplateBusinessFlowState.requestLoginFlow();
    };

    private readonly _openStartupGuideHandler = (): void => {
        this.openFrameworkGuide("startup", "home-chip-startup");
    };

    private readonly _openBootstrapGuideHandler = (): void => {
        this.openFrameworkGuide("bootstrap", "home-chip-bootstrap");
    };

    private readonly _openUiEntityGuideHandler = (): void => {
        this.openFrameworkGuide("uiEntity", "home-chip-ui-entity");
    };

    private readonly _openAssetsGuideHandler = (): void => {
        this.openFrameworkGuide("assets", "home-chip-assets");
    };

    private readonly _openNetworkGuideHandler = (): void => {
        this.openFrameworkGuide("network", "home-chip-network");
    };

    private readonly _openValidationGuideHandler = (): void => {
        this.openFrameworkGuide("validation", "home-chip-validation");
    };

    override onInit(
        UIID: number,
        uiCtrlAssetName: string,
        uiGroup: ui.IUIGroup,
        pauseCoverdUiCtrl: boolean,
        isNewInstance: boolean,
        userData: Object
    ): void {
        super.onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData);
        this.syncHomeChrome();
        this.applyContent();
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.syncHomeChrome();
        this.applyContent();
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        super.onClose(isShutdown, userData);
    }

    override onRecycle(): void {
        super.onRecycle();
    }

    override onPause(): void {
        super.onPause();
        this._pausedByStack = true;
        this.applyContent();
    }

    override onResume(): void {
        super.onResume();
        this._pausedByStack = false;
        this.applyContent();
    }

    override onCoveredByModal(): void {
        this._coveredByModal = true;
        this.applyContent();
    }

    override onUncoveredByModal(): void {
        this._coveredByModal = false;
        this.applyContent();
    }

    override onSuspendHeavyEffects(): void {
        this._heavyEffectsSuspended = true;
        this.applyContent();
    }

    override onResumeHeavyEffects(): void {
        this._heavyEffectsSuspended = false;
        this.applyContent();
    }

    override onFreezeStart(): void {
        this._freezeActive = true;
        this.applyContent();
    }

    override onFreezeEnd(): void {
        this._freezeActive = false;
        this.applyContent();
    }

    public buildFreezeSnapshot(): {
        title: string;
        subtitle: string;
        body: string;
        hint: string;
    } {
        const launchSnapshot = TemplateLaunchState.snapshot();
        const configSummary = launchSnapshot.bootstrapConfig
            ? `${launchSnapshot.bootstrapConfig.projectName} / ${launchSnapshot.bootstrapConfig.environment}`
            : "未加载";
        const networkProgress = launchSnapshot.networkProgress;
        const hotUpdateProgress = launchSnapshot.hotUpdateProgress;

        return {
            title: "框架说明快照",
            subtitle: `示例运行状态：${this.describeRuntimeState()}`,
            body: [
                "冻结层用于验证框架在模态遮挡、暂停和恢复时的顶层显示策略。",
                "真实首页会在关闭顶部模态后恢复，框架运行状态继续保留。",
                `配置：${this.toChineseStatus(launchSnapshot.configStatus)} / ${configSummary}`,
                `热更：${this.toChineseStatus(launchSnapshot.hotUpdateStatus)} / ${hotUpdateProgress.phase} / ${(hotUpdateProgress.progress * 100).toFixed(0)}%`,
                `网络：${this.toChineseStatus(launchSnapshot.networkStatus)} / ${networkProgress.phase} / ${(networkProgress.progress * 100).toFixed(0)}%`
            ].join("\n"),
            hint: "关闭顶部模态界面后，回到完整框架说明入口。"
        };
    }

    private applyContent(): void {
        const launchSnapshot = TemplateLaunchState.snapshot();
        const configSummary = launchSnapshot.bootstrapConfig
            ? `${launchSnapshot.bootstrapConfig.projectName} / ${launchSnapshot.bootstrapConfig.environment} / ${launchSnapshot.bootstrapConfig.configVersion}`
            : "未开始";
        const handshakeSummary = launchSnapshot.handshakeResult
            ? `${launchSnapshot.handshakeResult.channelState} / ${launchSnapshot.handshakeResult.protocol} / ${launchSnapshot.handshakeResult.gatewayName}`
            : "未开始";
        const hotUpdateSummary = launchSnapshot.hotUpdateResult
            ? `${launchSnapshot.hotUpdateResult.state} / ${launchSnapshot.hotUpdateResult.targetVersion}`
            : "未开始";

        this.updateLabel("TitleLabel", "fl-framework 商业框架说明");
        this.updateLabel("SubtitleLabel", "跨引擎 TypeScript 游戏框架：文档、模块、接入与验证");
        this.updateLabel(
            "BodyLabel",
            [
                "运行态接入导航：",
                "1. FrameworkEntry.start() 装配运行时根与 Cocos adapter。",
                "2. Procedure 打开 Splash，推进配置、热更、网络和预加载。",
                "3. HomeProcedure 关闭 Splash，打开 Home，并自动打开 Guide。",
                "4. 下方入口按框架流程打开 Guide、Debug Overlay 或登录业务 Procedure。",
                `配置：${configSummary}`,
                `网络：${handshakeSummary} / 热更：${hotUpdateSummary}`
            ].join("\n")
        );
        this.updateLabel(
            "HintLabel",
            "总览按钮看框架说明，登录范例进入 LoginProcedure -> LobbyProcedure。"
        );

        this.updateChip("ChipPrimary", "启动链路");
        this.updateChip("ChipSecondary", "接入替换");
        this.updateChip("ChipTertiary", "UI 范例");
        this.updateChip("ChipAssets", "资源治理");
        this.updateChip("ChipNetwork", "网络首接");
        this.updateChip("ChipValidation", "验收排障");
    }

    private describeRuntimeState(): string {
        const states: string[] = ["活跃"];
        if (this._pausedByStack) {
            states.push("已暂停");
        }
        if (this._coveredByModal) {
            states.push("被模态遮挡");
        }
        if (this._heavyEffectsSuspended) {
            states.push("特效挂起");
        }
        if (this._freezeActive) {
            states.push("冻结中");
        }
        return states.join(" / ");
    }

    private openFrameworkGuide(initialTopic: GuideTopicId = "overview", openedFrom = "home-guide"): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_GUIDE_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_GUIDE_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_GUIDE_UI_ID, {
            userData: {
                source: "TemplateHomeUICtrl",
                openedFrom,
                initialTopic
            }
        });
    }

    private openRuntimeDiagnostics(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(TEMPLATE_DEBUG_UI_ID) || uiModule.isLoadingUICtrl(TEMPLATE_DEBUG_UI_ID)) {
            return;
        }

        uiModule.openUICtrl(TEMPLATE_DEBUG_UI_ID, {
            userData: {
                source: "TemplateHomeUICtrl",
                openedFrom: "home-debug"
            }
        });
    }

    private syncHomeChrome(): void {
        const bgNode = this.node.getChildByName("Bg");
        const topBarNode = this.node.getChildByName("TopBar");
        const contentNode = this.node.getChildByName("Content");
        if (!bgNode || !topBarNode || !contentNode) {
            return;
        }

        this.syncBackdrop(bgNode);
        this.syncHeroCard(topBarNode);
        this.syncBodyCard(contentNode);
    }

    private syncBackdrop(bgNode: Node): void {
        const bgTransform = bgNode.getComponent(UITransform) ?? bgNode.addComponent(UITransform);
        const bgGraphics = bgNode.getComponent(Graphics) ?? bgNode.addComponent(Graphics);
        const width = bgTransform.contentSize.width || 720;
        const height = bgTransform.contentSize.height || 1280;

        bgGraphics.clear();
        bgGraphics.fillColor = new Color(7, 14, 27, 255);
        bgGraphics.rect(-width / 2, -height / 2, width, height);
        bgGraphics.fill();

        bgGraphics.fillColor = new Color(15, 32, 56, 255);
        bgGraphics.circle(-width * 0.3, height * 0.22, 180);
        bgGraphics.fill();

        bgGraphics.fillColor = new Color(23, 45, 74, 220);
        bgGraphics.circle(width * 0.34, -height * 0.08, 220);
        bgGraphics.fill();

        bgGraphics.fillColor = new Color(14, 24, 38, 255);
        bgGraphics.roundRect(-300, -390, 600, 760, 36);
        bgGraphics.fill();
    }

    private syncHeroCard(topBarNode: Node): void {
        topBarNode.setPosition(0, 240, 0);
        const transform = topBarNode.getComponent(UITransform) ?? topBarNode.addComponent(UITransform);
        transform.setContentSize(620, 180);

        const chrome = this.ensureNode(topBarNode, "HeroCardChrome");
        chrome.setSiblingIndex(0);
        this.drawRoundedCard(chrome, 620, 180, 28, new Color(14, 28, 48, 248), new Color(86, 150, 232, 255), 2.5);

        const accent = this.ensureNode(topBarNode, "HeroAccent");
        accent.setPosition(-238, 0, 0);
        this.drawRoundedCard(accent, 6, 116, 3, new Color(255, 198, 96, 255), new Color(255, 198, 96, 255), 0);

        this.updateLabelLayout("TitleLabel", 34, 22, 540, 54, 36, 44, 0, true);
        this.updateLabelLayout("SubtitleLabel", 34, -30, 540, 34, 18, 28, 0, false);
    }

    private syncBodyCard(contentNode: Node): void {
        contentNode.setPosition(0, -56, 0);
        const transform = contentNode.getComponent(UITransform) ?? contentNode.addComponent(UITransform);
        transform.setContentSize(620, 430);

        const chrome = this.ensureNode(contentNode, "BodyCardChrome");
        chrome.setSiblingIndex(0);
        this.drawRoundedCard(chrome, 620, 430, 30, new Color(11, 22, 38, 240), new Color(42, 82, 136, 255), 2);

        this.updateLabelLayout("BodyLabel", 0, 100, 540, 174, 16, 23, 0, false, 0);
        this.syncActionButton(contentNode, "GuideActionButton", -170, -42, 150, "框架总览", this._openGuideHandler);
        this.syncActionButton(contentNode, "DebugActionButton", 0, -42, 150, "运行诊断", this._openDebugHandler);
        this.syncActionButton(contentNode, "LoginFlowButton", 170, -42, 150, "登录范例", this._enterLoginFlowHandler);
        this.updateLabelLayout("HintLabel", 0, -198, 540, 28, 14, 20, 1, false);

        this.syncChip(contentNode, "ChipPrimary", -154, -100, this._openStartupGuideHandler);
        this.syncChip(contentNode, "ChipSecondary", 0, -100, this._openBootstrapGuideHandler);
        this.syncChip(contentNode, "ChipTertiary", 154, -100, this._openUiEntityGuideHandler);
        this.syncChip(contentNode, "ChipAssets", -154, -148, this._openAssetsGuideHandler);
        this.syncChip(contentNode, "ChipNetwork", 0, -148, this._openNetworkGuideHandler);
        this.syncChip(contentNode, "ChipValidation", 154, -148, this._openValidationGuideHandler);
    }

    private syncActionButton(
        parent: Node,
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        labelText: string,
        handler: () => void
    ): void {
        const buttonNode = this.ensureNode(parent, nodeName);
        buttonNode.setPosition(posX, posY, 0);
        buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

        const transform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
        transform.setContentSize(width, 44);

        this.drawRoundedCard(
            buttonNode,
            width,
            44,
            18,
            new Color(22, 42, 70, 255),
            new Color(106, 176, 255, 255),
            2
        );

        const accentNode = this.ensureNode(buttonNode, `${nodeName}Accent`);
        accentNode.setPosition(-width / 2 + 18, 0, 0);
        this.drawRoundedCard(
            accentNode,
            6,
            24,
            3,
            new Color(255, 198, 96, 255),
            new Color(255, 198, 96, 255),
            0
        );

        const labelNode = this.ensureNode(buttonNode, `${nodeName}Label`);
        labelNode.setPosition(8, 0, 0);
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(width - 48, 28);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.string = labelText;
        label.fontSize = 16;
        label.lineHeight = 22;
        label.horizontalAlign = 1;
        label.verticalAlign = 1;
        label.color = new Color(246, 248, 252, 255);

        buttonNode.off(Node.EventType.TOUCH_END, handler, this);
        buttonNode.on(Node.EventType.TOUCH_END, handler, this);
    }

    private updateLabel(nodeName: string, content: string): void {
        const labelNode = this.findLabelNode(this.node, nodeName);
        const label = labelNode?.getComponent(Label) ?? null;
        if (!label) {
            return;
        }

        label.string = content;
        label.color = new Color(245, 247, 250, 255);
        label.enableWrapText = true;

        switch (nodeName) {
            case "TitleLabel":
                label.fontSize = 34;
                label.lineHeight = 42;
                break;
            case "SubtitleLabel":
                label.fontSize = 18;
                label.lineHeight = 28;
                break;
            case "BodyLabel":
                label.fontSize = 16;
                label.lineHeight = 24;
                break;
            case "HintLabel":
                label.fontSize = 16;
                label.lineHeight = 24;
                break;
            default:
                break;
        }
    }

    private updateLabelLayout(
        nodeName: string,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        horizontalAlign: number,
        bold: boolean,
        verticalAlign = 1
    ): void {
        const labelNode = this.findLabelNode(this.node, nodeName);
        const label = labelNode?.getComponent(Label) ?? null;
        const transform = labelNode?.getComponent(UITransform) ?? null;
        if (!labelNode || !label || !transform) {
            return;
        }

        labelNode.setPosition(posX, posY, 0);
        transform.setContentSize(width, height);
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = verticalAlign;
        label.isBold = bold;
    }

    private syncChip(parent: Node, chipName: string, posX: number, posY: number, handler: () => void): void {
        const chipNode = this.ensureNode(parent, chipName);
        chipNode.setPosition(posX, posY, 0);
        chipNode.getComponent(BlockInputEvents) ?? chipNode.addComponent(BlockInputEvents);

        const transform = chipNode.getComponent(UITransform) ?? chipNode.addComponent(UITransform);
        transform.setContentSize(132, 38);

        this.drawRoundedCard(chipNode, 132, 38, 18, new Color(20, 38, 62, 255), new Color(77, 133, 208, 255), 1.5);

        const labelNode = this.ensureNode(chipNode, `${chipName}Label`);
        labelNode.setPosition(0, 0, 0);
        const labelTransform = labelNode.getComponent(UITransform) ?? labelNode.addComponent(UITransform);
        labelTransform.setContentSize(112, 28);

        const label = labelNode.getComponent(Label) ?? labelNode.addComponent(Label);
        label.fontSize = 14;
        label.lineHeight = 20;
        label.horizontalAlign = 1;
        label.verticalAlign = 1;
        label.color = new Color(241, 245, 250, 255);

        chipNode.off(Node.EventType.TOUCH_END, handler, this);
        chipNode.on(Node.EventType.TOUCH_END, handler, this);
    }

    private updateChip(chipName: string, content: string): void {
        const labelNode = this.findLabelNode(this.node, `${chipName}Label`);
        const label = labelNode?.getComponent(Label) ?? null;
        if (!label) {
            return;
        }

        label.string = content;
    }

    private drawRoundedCard(
        node: Node,
        width: number,
        height: number,
        radius: number,
        fillColor: Color,
        strokeColor: Color,
        strokeWidth: number
    ): void {
        const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = fillColor;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.fill();
        if (strokeWidth > 0) {
            graphics.lineWidth = strokeWidth;
            graphics.strokeColor = strokeColor;
            graphics.roundRect(-width / 2, -height / 2, width, height, radius);
            graphics.stroke();
        }
    }

    private ensureNode(parent: Node, nodeName: string): Node {
        const existing = parent.getChildByName(nodeName);
        if (existing) {
            existing.layer = parent.layer;
            return existing;
        }

        const node = new Node(nodeName);
        node.layer = parent.layer;
        parent.addChild(node);
        return node;
    }

    private findLabelNode(root: Node, nodeName: string): Node | null {
        if (root.name === nodeName) {
            return root;
        }

        for (const child of root.children) {
            const found = this.findLabelNode(child, nodeName);
            if (found) {
                return found;
            }
        }

        return null;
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
}
