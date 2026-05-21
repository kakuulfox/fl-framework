import {
    _decorator,
    BlockInputEvents,
    Color,
    Graphics,
    Label,
    Mask,
    Node,
    UIRenderer,
    UITransform
} from "cc";
import { applyMaskVisual, bindMaskClose, CocosUICtrl, FLFrameworkLaunch, ui } from "fl-framework";
import { ItemCreationMode, ScrollDirection, VirtualScrollView } from "../lib/listview/vListview/VScrollView";
import { TemplateLaunchState } from "../services/template-launch-state";
import {
    TEMPLATE_OVERLAY_UI_ID,
    TEMPLATE_POPUP_UI_ID,
    TEMPLATE_TOAST_UI_ID
} from "../template-config";
import {
    getTemplateGuideStaticSections,
    getTemplateGuideTopicDefinition,
    GuideTopicId,
    TEMPLATE_GUIDE_TOPIC_DEFINITIONS
} from "./template-guide-content";

const { ccclass } = _decorator;

const PANEL_WIDTH = 760;
const PANEL_HEIGHT = 430;
const CONTENT_WIDTH = 710;
const CONTENT_HEIGHT = 360;
const TOPIC_LIST_WIDTH = 132;
const TOPIC_LIST_HEIGHT = 310;
const TOPIC_BUTTON_WIDTH = 112;
const TOPIC_BUTTON_HEIGHT = 24;
const TOPIC_BUTTON_GAP = 3;
const ARTICLE_VIEWPORT_WIDTH = 500;
const ARTICLE_VIEWPORT_HEIGHT = 286;
const ARTICLE_ITEM_WIDTH = 470;
const ARTICLE_TEXT_WIDTH = 382;
const RUNTIME_REFRESH_INTERVAL = 0.5;
const HORIZONTAL_ALIGN_LEFT = 0;
const HORIZONTAL_ALIGN_CENTER = 1;
const VERTICAL_ALIGN_TOP = 0;
const VERTICAL_ALIGN_CENTER = 1;

const SIDEBAR_X = -290;
const CONTENT_VIEWPORT_X = 90;
const CONTENT_AREA_Y = -52;

const PANEL_BACKGROUND_COLOR = new Color(9, 18, 32, 248);
const PANEL_BORDER_COLOR = new Color(91, 153, 234, 255);
const PANEL_ACCENT_COLOR = new Color(255, 196, 94, 255);
const SIDEBAR_FILL_COLOR = new Color(12, 21, 36, 232);
const SIDEBAR_BORDER_COLOR = new Color(53, 92, 146, 255);
const ARTICLE_FILL_COLOR = new Color(8, 15, 27, 210);
const ARTICLE_BORDER_COLOR = new Color(52, 94, 156, 255);

const GUIDE_TITLE = "fl-framework 商业框架说明";
const GUIDE_HINT = "1.1.7 向上更新验收标记：active main 已重定向，更新重启后不应再读取 project.manifest。";

type GuideOpenUserData = {
    initialTopic?: GuideTopicId;
    source?: string;
    openedFrom?: string;
};

type GuideCardTone = "hero" | "section" | "runtime";

type GuideCardModel = {
    id: string;
    tone: GuideCardTone;
    badge?: string;
    title: string;
    body: string;
    footnote?: string;
    height: number;
};

@ccclass("TemplateGuideUICtrl")
export class TemplateGuideUICtrl extends CocosUICtrl {
    private _maskNode: Node | null = null;
    private _panelNode: Node | null = null;
    private _contentNode: Node | null = null;
    private _topicListNode: Node | null = null;
    private _articleFrameNode: Node | null = null;
    private _viewportNode: Node | null = null;
    private _viewportContentNode: Node | null = null;
    private _closeButtonNode: Node | null = null;
    private _listView: VirtualScrollView | null = null;
    private _itemTemplateNode: Node | null = null;
    private _selectedTopicId: GuideTopicId = "overview";
    private _guideItems: GuideCardModel[] = [];
    private _runtimeDigest = "";
    private _runtimeRefreshElapsed = RUNTIME_REFRESH_INTERVAL;
    private readonly _topicButtonNodes = new Map<GuideTopicId, Node>();

    private readonly _closeByMaskHandler = (): void => {
        this.closeSelf("mask");
    };

    private readonly _closeByButtonHandler = (): void => {
        this.closeSelf("button");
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
        this.normalizeRendererMaterials();
        this.syncGuideStructure();
        this.bindInteractions();
        this.applySelectedTopic(this.resolveInitialTopic(userData as GuideOpenUserData | undefined), true);
    }

    override onShow(userData?: Object): void {
        super.onShow(userData);
        this.normalizeRendererMaterials();
        this.syncGuideStructure();
        this.bindInteractions();
        this.applySelectedTopic(this.resolveInitialTopic(userData as GuideOpenUserData | undefined), true);
    }

    override onClose(isShutdown: boolean, userData?: Object): void {
        this.unbindInteractions();
        super.onClose(isShutdown, userData);
    }

    override onRecycle(): void {
        this.unbindInteractions();
        super.onRecycle();
    }

    override onUpdate(elapseSeconds: number, realElapseSec: number): void {
        super.onUpdate(elapseSeconds, realElapseSec);
        void elapseSeconds;

        if (this._selectedTopicId !== "runtime") {
            return;
        }

        this._runtimeRefreshElapsed += realElapseSec;
        if (this._runtimeRefreshElapsed < RUNTIME_REFRESH_INTERVAL) {
            return;
        }

        this._runtimeRefreshElapsed = 0;
        this.refreshRuntimeTopicIfNeeded();
    }

    private syncGuideStructure(): void {
        this._topicButtonNodes.clear();

        this._maskNode = this.findRequiredNode(this.node, "Mask");
        this._panelNode = this.findRequiredNode(this.node, "Panel");
        this._contentNode = this._panelNode ? this.findRequiredNode(this._panelNode, "Content") : null;
        this._topicListNode = this._contentNode ? this.findRequiredNode(this._contentNode, "TabBar") : null;
        this._articleFrameNode = this._contentNode ? this.findRequiredNode(this._contentNode, "ArticleFrame") : null;
        this._viewportNode = this._contentNode ? this.findRequiredNode(this._contentNode, "ListViewport") : null;
        this._viewportContentNode = this._viewportNode ? this.findRequiredNode(this._viewportNode, "content") : null;
        this._closeButtonNode = this._panelNode ? this.findRequiredNode(this._panelNode, "CloseButton") : null;

        if (!this._maskNode || !this._panelNode || !this._contentNode || !this._topicListNode || !this._articleFrameNode || !this._viewportNode || !this._viewportContentNode || !this._closeButtonNode) {
            console.error("[fl-framework][cocos-start-template] template-guide prefab structure is incomplete.");
            return;
        }

        this._maskNode.setSiblingIndex(0);
        this._panelNode.setSiblingIndex(1);
        this._panelNode.getComponent(BlockInputEvents) ?? this._panelNode.addComponent(BlockInputEvents);

        applyMaskVisual(this._maskNode, this.createContext?.maskPolicy, this.node);
        this.configurePanelLayout();
        this.syncPanelChrome();
        this.syncHeaderLabels();
        this.syncTopicList();
        this.syncViewport();
        this.syncCloseButton();
    }

    private configurePanelLayout(): void {
        if (!this._panelNode || !this._contentNode || !this._topicListNode || !this._articleFrameNode || !this._viewportNode || !this._viewportContentNode) {
            return;
        }

        const panelTransform = this._panelNode.getComponent(UITransform) ?? this._panelNode.addComponent(UITransform);
        panelTransform.setContentSize(PANEL_WIDTH, PANEL_HEIGHT);
        this._panelNode.setPosition(0, 0, 0);

        const contentTransform = this._contentNode.getComponent(UITransform) ?? this._contentNode.addComponent(UITransform);
        contentTransform.setContentSize(CONTENT_WIDTH, CONTENT_HEIGHT);
        this._contentNode.setPosition(0, 0, 0);

        const titleNode = this.findRequiredNode(this._contentNode, "TitleLabel");
        const subtitleNode = this.findRequiredNode(this._contentNode, "SubtitleLabel");
        const bodyNode = this.findRequiredNode(this._contentNode, "BodyLabel");
        const hintNode = this.findRequiredNode(this._contentNode, "HintLabel");
        if (!titleNode || !subtitleNode || !bodyNode || !hintNode) {
            return;
        }

        this.configureLabel(titleNode, 0, 158, 650, 38, 26, 34, HORIZONTAL_ALIGN_CENTER, true);
        this.configureLabel(subtitleNode, 0, 126, 650, 28, 14, 20, HORIZONTAL_ALIGN_CENTER, false);
        hintNode.active = false;
        bodyNode.active = false;

        this._topicListNode.setSiblingIndex(0);
        this._articleFrameNode.setSiblingIndex(1);
        this._viewportNode.setSiblingIndex(2);
        titleNode.setSiblingIndex(3);
        subtitleNode.setSiblingIndex(4);
        hintNode.setSiblingIndex(5);

        const topicListTransform = this._topicListNode.getComponent(UITransform) ?? this._topicListNode.addComponent(UITransform);
        topicListTransform.setContentSize(TOPIC_LIST_WIDTH, TOPIC_LIST_HEIGHT);
        this._topicListNode.setPosition(SIDEBAR_X, CONTENT_AREA_Y, 0);

        const articleFrameTransform =
            this._articleFrameNode.getComponent(UITransform) ?? this._articleFrameNode.addComponent(UITransform);
        articleFrameTransform.setContentSize(ARTICLE_VIEWPORT_WIDTH, ARTICLE_VIEWPORT_HEIGHT);
        this._articleFrameNode.setPosition(CONTENT_VIEWPORT_X, CONTENT_AREA_Y, 0);

        const viewportTransform = this._viewportNode.getComponent(UITransform) ?? this._viewportNode.addComponent(UITransform);
        viewportTransform.setContentSize(ARTICLE_VIEWPORT_WIDTH, ARTICLE_VIEWPORT_HEIGHT);
        viewportTransform.setAnchorPoint(0.5, 1);
        this._viewportNode.setPosition(CONTENT_VIEWPORT_X, CONTENT_AREA_Y + ARTICLE_VIEWPORT_HEIGHT / 2, 0);
        this._viewportNode.getComponent(BlockInputEvents) ?? this._viewportNode.addComponent(BlockInputEvents);

        const viewportContentTransform =
            this._viewportContentNode.getComponent(UITransform) ?? this._viewportContentNode.addComponent(UITransform);
        viewportContentTransform.setContentSize(ARTICLE_VIEWPORT_WIDTH, ARTICLE_VIEWPORT_HEIGHT);
        viewportContentTransform.setAnchorPoint(0.5, 1);
        this._viewportContentNode.setPosition(0, 0, 0);
    }

    private syncPanelChrome(): void {
        if (!this._panelNode) {
            return;
        }

        const graphics = this._panelNode.getComponent(Graphics) ?? this._panelNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = PANEL_BACKGROUND_COLOR;
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 28);
        graphics.fill();
        graphics.lineWidth = 2.5;
        graphics.strokeColor = PANEL_BORDER_COLOR;
        graphics.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 28);
        graphics.stroke();

        const accentNode = this.findRequiredNode(this._panelNode, "AccentBar");
        if (!accentNode) {
            return;
        }
        const accentTransform = accentNode.getComponent(UITransform) ?? accentNode.addComponent(UITransform);
        accentTransform.setContentSize(650, 5);
        accentNode.setPosition(0, 184, 0);

        const accentGraphics = accentNode.getComponent(Graphics) ?? accentNode.addComponent(Graphics);
        accentGraphics.clear();
        accentGraphics.fillColor = PANEL_ACCENT_COLOR;
        accentGraphics.roundRect(-325, -2.5, 650, 5, 3);
        accentGraphics.fill();
    }

    private syncHeaderLabels(): void {
        this.updateHeaderText();

        const hintLabel = this._contentNode?.getChildByName("HintLabel")?.getComponent(Label) ?? null;
        if (hintLabel) {
            hintLabel.string = GUIDE_HINT;
            hintLabel.color = new Color(164, 183, 208, 255);
        }
    }

    private syncTopicList(): void {
        if (!this._topicListNode) {
            return;
        }

        const graphics = this._topicListNode.getComponent(Graphics) ?? this._topicListNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = SIDEBAR_FILL_COLOR;
        graphics.roundRect(-TOPIC_LIST_WIDTH / 2, -TOPIC_LIST_HEIGHT / 2, TOPIC_LIST_WIDTH, TOPIC_LIST_HEIGHT, 18);
        graphics.fill();
        graphics.lineWidth = 1.5;
        graphics.strokeColor = SIDEBAR_BORDER_COLOR;
        graphics.roundRect(-TOPIC_LIST_WIDTH / 2, -TOPIC_LIST_HEIGHT / 2, TOPIC_LIST_WIDTH, TOPIC_LIST_HEIGHT, 18);
        graphics.stroke();

        const validTopicNodeNames = new Set(TEMPLATE_GUIDE_TOPIC_DEFINITIONS.map((definition) => `${definition.id}-topic`));
        for (const child of this._topicListNode.children) {
            if (child.name.endsWith("-topic") && !validTopicNodeNames.has(child.name)) {
                child.active = false;
            }
        }

        const totalHeight =
            TEMPLATE_GUIDE_TOPIC_DEFINITIONS.length * TOPIC_BUTTON_HEIGHT
            + (TEMPLATE_GUIDE_TOPIC_DEFINITIONS.length - 1) * TOPIC_BUTTON_GAP;
        const startY = totalHeight / 2 - TOPIC_BUTTON_HEIGHT / 2;

        for (let index = 0; index < TEMPLATE_GUIDE_TOPIC_DEFINITIONS.length; index++) {
            const definition = TEMPLATE_GUIDE_TOPIC_DEFINITIONS[index];
            const buttonNode = this.ensureNode(this._topicListNode, `${definition.id}-topic`);
            const posY = startY - index * (TOPIC_BUTTON_HEIGHT + TOPIC_BUTTON_GAP);

            buttonNode.active = true;
            const buttonTransform = buttonNode.getComponent(UITransform) ?? buttonNode.addComponent(UITransform);
            buttonTransform.setContentSize(TOPIC_BUTTON_WIDTH, TOPIC_BUTTON_HEIGHT);
            buttonNode.setPosition(0, posY, 0);
            buttonNode.getComponent(BlockInputEvents) ?? buttonNode.addComponent(BlockInputEvents);

            const labelNode = this.ensureNode(buttonNode, "Label");
            this.configureLabel(
                labelNode,
                0,
                0,
                TOPIC_BUTTON_WIDTH - 20,
                TOPIC_BUTTON_HEIGHT - 8,
                12,
                15,
                HORIZONTAL_ALIGN_CENTER,
                true
            );

            const label = labelNode.getComponent(Label);
            if (label) {
                label.string = definition.label;
            }

            buttonNode.targetOff(this);
            buttonNode.on(Node.EventType.TOUCH_END, () => {
                this.applySelectedTopic(definition.id, true);
            }, this);

            this._topicButtonNodes.set(definition.id, buttonNode);
        }

        this.refreshTopicButtonVisuals();
    }

    private syncViewport(): void {
        if (!this._articleFrameNode || !this._viewportNode || !this._viewportContentNode) {
            return;
        }

        this._articleFrameNode.setSiblingIndex(1);
        this._viewportNode.setSiblingIndex(2);

        const frameGraphics = this._articleFrameNode.getComponent(Graphics) ?? this._articleFrameNode.addComponent(Graphics);
        frameGraphics.clear();
        frameGraphics.fillColor = ARTICLE_FILL_COLOR;
        frameGraphics.roundRect(
            -ARTICLE_VIEWPORT_WIDTH / 2,
            -ARTICLE_VIEWPORT_HEIGHT / 2,
            ARTICLE_VIEWPORT_WIDTH,
            ARTICLE_VIEWPORT_HEIGHT,
            18
        );
        frameGraphics.fill();
        frameGraphics.lineWidth = 1.5;
        frameGraphics.strokeColor = ARTICLE_BORDER_COLOR;
        frameGraphics.roundRect(
            -ARTICLE_VIEWPORT_WIDTH / 2,
            -ARTICLE_VIEWPORT_HEIGHT / 2,
            ARTICLE_VIEWPORT_WIDTH,
            ARTICLE_VIEWPORT_HEIGHT,
            18
        );
        frameGraphics.stroke();

        const viewportGraphics = this._viewportNode.getComponent(Graphics) ?? this._viewportNode.addComponent(Graphics);
        viewportGraphics.clear();
        viewportGraphics.fillColor = new Color(255, 255, 255, 1);
        viewportGraphics.rect(-ARTICLE_VIEWPORT_WIDTH / 2, -ARTICLE_VIEWPORT_HEIGHT, ARTICLE_VIEWPORT_WIDTH, ARTICLE_VIEWPORT_HEIGHT);
        viewportGraphics.fill();

        const viewportMask = this._viewportNode.getComponent(Mask) ?? this._viewportNode.addComponent(Mask);
        const maskTypes = Mask.Type as unknown as { RECT?: unknown; GRAPHICS_RECT?: unknown };
        viewportMask.type = (maskTypes.RECT ?? maskTypes.GRAPHICS_RECT ?? viewportMask.type) as typeof viewportMask.type;

        if (!this._itemTemplateNode || !this._itemTemplateNode.isValid) {
            this._itemTemplateNode = this.createItemTemplateNode();
        }

        this._listView = this._viewportNode.getComponent(VirtualScrollView) ?? this._viewportNode.addComponent(VirtualScrollView);
        this._listView.content = this._viewportContentNode;
        this._listView.useVirtualList = true;
        this._listView.direction = ScrollDirection.VERTICAL;
        this._listView.itemCreationMode = ItemCreationMode.NODE;
        this._listView.useDynamicSize = true;
        this._listView.itemPrefabs = [];
        this._listView.itemNodes = this._itemTemplateNode ? [this._itemTemplateNode] : [];
        this._listView.spacing = 12;
        this._listView.headerSpacing = 12;
        this._listView.footerSpacing = 12;
        this._listView.buffer = 1;
        this._listView.disableBounce = true;
        this._listView.pixelAlign = false;
        this._listView.totalCount = this._guideItems.length;
        this._listView.getItemTypeIndexFn = () => 0;
        this._listView.renderItemFn = (node: Node, index: number) => {
            const item = this._guideItems[index];
            if (!item) {
                return;
            }

            this.renderGuideItem(node, item);
        };
        this._listView.getItemHeightFn = (index: number) => this._guideItems[index]?.height ?? 160;
    }

    private syncCloseButton(): void {
        if (!this._closeButtonNode) {
            return;
        }

        const buttonTransform = this._closeButtonNode.getComponent(UITransform) ?? this._closeButtonNode.addComponent(UITransform);
        buttonTransform.setContentSize(76, 30);
        this._closeButtonNode.setPosition(314, 184, 0);
        this._closeButtonNode.getComponent(BlockInputEvents) ?? this._closeButtonNode.addComponent(BlockInputEvents);

        const graphics = this._closeButtonNode.getComponent(Graphics) ?? this._closeButtonNode.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(24, 42, 68, 255);
        graphics.roundRect(-38, -15, 76, 30, 10);
        graphics.fill();
        graphics.lineWidth = 1.8;
        graphics.strokeColor = new Color(119, 171, 239, 255);
        graphics.roundRect(-38, -15, 76, 30, 10);
        graphics.stroke();

        const labelNode = this.findRequiredNode(this._closeButtonNode, "Label");
        if (!labelNode) {
            return;
        }
        this.configureLabel(labelNode, 0, 0, 56, 20, 14, 18, HORIZONTAL_ALIGN_CENTER, false);
        const label = labelNode.getComponent(Label);
        if (label) {
            label.string = "关闭";
            label.color = new Color(244, 247, 252, 255);
        }
    }

    private bindInteractions(): void {
        if (this._maskNode) {
            bindMaskClose(this._maskNode, this._closeByMaskHandler, this.createContext?.closePolicy, this.createContext?.maskPolicy);
        }

        if (this._closeButtonNode) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
            this._closeButtonNode.on(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
        }
    }

    private unbindInteractions(): void {
        if (this._maskNode) {
            bindMaskClose(this._maskNode, null, this.createContext?.closePolicy, this.createContext?.maskPolicy);
        }

        if (this._closeButtonNode) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END, this._closeByButtonHandler, this);
        }
    }

    private closeSelf(closeReason: "button" | "mask"): void {
        if (this.createContext?.closePolicy?.allowUserClose === false) {
            return;
        }

        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (!uiModule.hasUICtrl(this.UIID)) {
            return;
        }

        uiModule.closeUICtrl(this.UIID, {
            source: "TemplateGuideUICtrl",
            closeReason,
            topicId: this._selectedTopicId
        });
    }

    private applySelectedTopic(topicId: GuideTopicId, resetScroll: boolean): void {
        this._selectedTopicId = topicId;
        this._runtimeRefreshElapsed = RUNTIME_REFRESH_INTERVAL;
        this._guideItems = this.buildGuideItems(topicId);
        this._runtimeDigest = this.buildRuntimeDigest();
        if (this._listView) {
            this._listView.totalCount = this._guideItems.length;
        }

        this.updateHeaderText();
        this.refreshTopicButtonVisuals();

        this.scheduleOnce(() => {
            if (!this._listView) {
                return;
            }

            this._listView.refreshList(this._guideItems);
            if (resetScroll) {
                this._listView.flashToTop();
            }
        }, 0);
    }

    private refreshRuntimeTopicIfNeeded(): void {
        if (this._selectedTopicId !== "runtime") {
            return;
        }

        const digest = this.buildRuntimeDigest();
        if (digest === this._runtimeDigest) {
            return;
        }

        this._guideItems = this.buildGuideItems("runtime");
        this._runtimeDigest = digest;
        this.scheduleOnce(() => {
            if (!this._listView) {
                return;
            }

            this._listView.refreshList(this._guideItems);
        }, 0);
    }

    private buildGuideItems(topicId: GuideTopicId): GuideCardModel[] {
        const definition = getTemplateGuideTopicDefinition(topicId);
        const items: GuideCardModel[] = [];
        const heroFootnote = topicId === "overview"
            ? `${definition.subtitle}\n${GUIDE_HINT}`
            : definition.subtitle;
        items.push(this.createGuideItem(`hero-${topicId}`, "hero", definition.label, definition.heroBody, "FRAME", heroFootnote));

        if (topicId === "runtime") {
            const snapshot = TemplateLaunchState.snapshot();
            items.push(
                this.createGuideItem(
                    "runtime-config",
                    "runtime",
                    "启动阶段 / 热更 / 网络",
                    [
                        `配置：${this.toChineseStatus(snapshot.configStatus)} / ${snapshot.configMessage}`,
                        `热更：${this.toChineseStatus(snapshot.hotUpdateStatus)} / ${snapshot.hotUpdateProgress.phase} / ${Math.round(snapshot.hotUpdateProgress.progress * 100)}%`,
                        `网络：${this.toChineseStatus(snapshot.networkStatus)} / ${snapshot.networkProgress.phase} / ${Math.round(snapshot.networkProgress.progress * 100)}%`
                    ].join("\n"),
                    "RT1",
                    "这部分直接反映当前示例工程启动阶段，不是静态文案。"
                ),
                this.createGuideItem(
                    "runtime-handshake",
                    "runtime",
                    "项目配置 / 握手",
                    [
                        `项目：${snapshot.bootstrapConfig?.projectName ?? "未初始化"}`,
                        `环境：${snapshot.bootstrapConfig?.environment ?? "未初始化"}`,
                        `协议：${snapshot.handshakeResult?.protocol ?? "未初始化"}`,
                        `网关：${snapshot.handshakeResult?.gatewayName ?? "未初始化"}`,
                        `会话：${snapshot.handshakeResult?.sessionId ?? "未初始化"}`
                    ].join("\n"),
                    "RT2"
                ),
                this.createGuideItem(
                    "runtime-ui",
                    "runtime",
                    "当前示例状态",
                    [
                        `说明页：${this.describeUIVisible(this.UIID)}`,
                        `Popup：${this.describeUIVisible(TEMPLATE_POPUP_UI_ID)}`,
                        `Overlay：${this.describeUIVisible(TEMPLATE_OVERLAY_UI_ID)}`,
                        `Toast：${this.describeUIVisible(TEMPLATE_TOAST_UI_ID)}`,
                        "快捷键：H 打开说明页，P 打开 Popup，O 打开 Overlay，T 打开 Toast，ESC 关闭顶层界面。"
                    ].join("\n"),
                    "RT3"
                )
            );
            return items;
        }

        const sections = getTemplateGuideStaticSections(topicId);
        for (let index = 0; index < sections.length; index++) {
            const section = sections[index];
            items.push(
                this.createGuideItem(
                    `${topicId}-${index}`,
                    "section",
                    section.title,
                    section.body,
                    section.badge ?? `${index + 1}`,
                    section.footnote
                )
            );
        }

        return items;
    }

    private createGuideItem(
        id: string,
        tone: GuideCardTone,
        title: string,
        body: string,
        badge?: string,
        footnote?: string
    ): GuideCardModel {
        const height = this.measureItemHeight(title, body, footnote, tone);
        return {
            id,
            tone,
            badge,
            title,
            body,
            footnote,
            height
        };
    }

    private measureItemHeight(title: string, body: string, footnote: string | undefined, tone: GuideCardTone): number {
        const titleHeight = this.estimateTextHeight(title, 18, 30, 1);
        const bodyHeight = this.estimateTextHeight(body, 21, 22, tone === "hero" ? 3 : 2);
        const footnoteHeight = footnote ? this.estimateTextHeight(footnote, 22, 20, 1) + 18 : 0;
        const badgeHeight = 20;

        if (tone === "hero") {
            return Math.max(190, 34 + badgeHeight + titleHeight + bodyHeight + footnoteHeight + 36);
        }

        return Math.max(168, 30 + badgeHeight + titleHeight + bodyHeight + footnoteHeight + 34);
    }

    private estimateTextHeight(text: string, charsPerLine: number, lineHeight: number, minLines: number): number {
        const paragraphs = text.split("\n");
        let lines = 0;
        for (const paragraph of paragraphs) {
            const length = paragraph.trim().length;
            lines += Math.max(1, Math.ceil(Math.max(1, length) / charsPerLine));
        }

        return Math.max(minLines, lines) * lineHeight;
    }

    private renderGuideItem(node: Node, item: GuideCardModel): void {
        node.layer = this.node.layer;
        const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
        transform.setContentSize(ARTICLE_ITEM_WIDTH, item.height);
        transform.setAnchorPoint(0.5, 1);

        const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        const fillColor =
            item.tone === "hero"
                ? new Color(18, 34, 58, 245)
                : item.tone === "runtime"
                    ? new Color(16, 28, 46, 240)
                    : new Color(12, 23, 38, 236);
        const strokeColor =
            item.tone === "hero"
                ? new Color(255, 199, 96, 255)
                : item.tone === "runtime"
                    ? new Color(112, 186, 255, 255)
                    : new Color(70, 124, 196, 255);

        graphics.clear();
        graphics.fillColor = fillColor;
        graphics.roundRect(-ARTICLE_ITEM_WIDTH / 2, -item.height, ARTICLE_ITEM_WIDTH, item.height, 18);
        graphics.fill();
        graphics.lineWidth = 1.8;
        graphics.strokeColor = strokeColor;
        graphics.roundRect(-ARTICLE_ITEM_WIDTH / 2, -item.height, ARTICLE_ITEM_WIDTH, item.height, 18);
        graphics.stroke();

        const badgeNode = this.ensureNode(node, "BadgeLabel");
        const titleNode = this.ensureNode(node, "TitleLabel");
        const bodyNode = this.ensureNode(node, "BodyLabel");
        const footnoteNode = this.ensureNode(node, "FootnoteLabel");

        const contentLeft = -ARTICLE_TEXT_WIDTH / 2;
        const badgeLeft = -ARTICLE_ITEM_WIDTH / 2 + 26;
        const badgeVisible = Boolean(item.badge);
        badgeNode.active = badgeVisible;
        if (badgeVisible) {
            this.configureTopLabel(badgeNode, badgeLeft, -22, 76, 20, 12, 16, HORIZONTAL_ALIGN_LEFT, true);
            const badgeLabel = badgeNode.getComponent(Label);
            if (badgeLabel) {
                badgeLabel.string = item.badge ?? "";
                badgeLabel.color = item.tone === "hero" ? new Color(255, 208, 108, 255) : new Color(111, 186, 255, 255);
            }
        }

        const titleTop = badgeVisible ? -54 : -26;
        this.configureTopLabel(titleNode, contentLeft, titleTop, ARTICLE_TEXT_WIDTH, 36, 19, 26, HORIZONTAL_ALIGN_LEFT, true);
        const titleLabel = titleNode.getComponent(Label);
        if (titleLabel) {
            titleLabel.string = item.title;
            titleLabel.color = new Color(245, 247, 252, 255);
        }

        const bodyHeight = this.estimateTextHeight(item.body, 21, 22, item.tone === "hero" ? 3 : 2);
        this.configureTopLabel(bodyNode, contentLeft, titleTop - 54, ARTICLE_TEXT_WIDTH, bodyHeight + 8, 14, 22, HORIZONTAL_ALIGN_LEFT, false);
        const bodyLabel = bodyNode.getComponent(Label);
        if (bodyLabel) {
            bodyLabel.string = item.body;
            bodyLabel.color = new Color(227, 236, 246, 255);
        }

        if (item.footnote) {
            const footnoteHeight = this.estimateTextHeight(item.footnote, 22, 20, 1);
            footnoteNode.active = true;
            this.configureLabel(
                footnoteNode,
                contentLeft + ARTICLE_TEXT_WIDTH / 2,
                -item.height + 22 + footnoteHeight / 2,
                ARTICLE_TEXT_WIDTH,
                footnoteHeight + 4,
                14,
                20,
                HORIZONTAL_ALIGN_LEFT,
                false,
                VERTICAL_ALIGN_TOP
            );
            const footnoteLabel = footnoteNode.getComponent(Label);
            if (footnoteLabel) {
                footnoteLabel.string = item.footnote;
                footnoteLabel.color = new Color(159, 181, 207, 255);
            }
        } else {
            footnoteNode.active = false;
        }
    }

    private updateHeaderText(): void {
        const definition = getTemplateGuideTopicDefinition(this._selectedTopicId);
        const titleLabel = this._contentNode?.getChildByName("TitleLabel")?.getComponent(Label) ?? null;
        const subtitleLabel = this._contentNode?.getChildByName("SubtitleLabel")?.getComponent(Label) ?? null;
        if (titleLabel) {
            titleLabel.string = GUIDE_TITLE;
            titleLabel.color = new Color(240, 246, 255, 255);
        }
        if (subtitleLabel) {
            subtitleLabel.string = `${definition.label}：${definition.subtitle}`;
            subtitleLabel.color = new Color(196, 214, 236, 255);
        }
    }

    private refreshTopicButtonVisuals(): void {
        for (const definition of TEMPLATE_GUIDE_TOPIC_DEFINITIONS) {
            const buttonNode = this._topicButtonNodes.get(definition.id);
            if (!buttonNode) {
                continue;
            }

            const selected = definition.id === this._selectedTopicId;
            const graphics = buttonNode.getComponent(Graphics) ?? buttonNode.addComponent(Graphics);
            graphics.clear();
            graphics.fillColor = selected ? new Color(31, 57, 92, 255) : new Color(15, 28, 46, 230);
            graphics.roundRect(-TOPIC_BUTTON_WIDTH / 2, -TOPIC_BUTTON_HEIGHT / 2, TOPIC_BUTTON_WIDTH, TOPIC_BUTTON_HEIGHT, 12);
            graphics.fill();
            graphics.lineWidth = 1.5;
            graphics.strokeColor = selected ? new Color(255, 198, 94, 255) : new Color(74, 126, 198, 255);
            graphics.roundRect(-TOPIC_BUTTON_WIDTH / 2, -TOPIC_BUTTON_HEIGHT / 2, TOPIC_BUTTON_WIDTH, TOPIC_BUTTON_HEIGHT, 12);
            graphics.stroke();

            const label = buttonNode.getChildByName("Label")?.getComponent(Label) ?? null;
            if (label) {
                label.color = selected ? new Color(255, 239, 205, 255) : new Color(212, 224, 240, 255);
            }
        }
    }

    private createItemTemplateNode(): Node {
        const node = new Node("GuideItemTemplate");
        node.layer = this.node.layer;
        const transform = node.addComponent(UITransform);
        transform.setContentSize(ARTICLE_ITEM_WIDTH, 180);
        transform.setAnchorPoint(0.5, 1);
        node.addComponent(Graphics);

        const badgeNode = new Node("BadgeLabel");
        badgeNode.layer = this.node.layer;
        node.addChild(badgeNode);
        badgeNode.addComponent(UITransform);
        badgeNode.addComponent(Label);

        const titleNode = new Node("TitleLabel");
        titleNode.layer = this.node.layer;
        node.addChild(titleNode);
        titleNode.addComponent(UITransform);
        titleNode.addComponent(Label);

        const bodyNode = new Node("BodyLabel");
        bodyNode.layer = this.node.layer;
        node.addChild(bodyNode);
        bodyNode.addComponent(UITransform);
        bodyNode.addComponent(Label);

        const footnoteNode = new Node("FootnoteLabel");
        footnoteNode.layer = this.node.layer;
        node.addChild(footnoteNode);
        footnoteNode.addComponent(UITransform);
        footnoteNode.addComponent(Label);
        node.active = false;
        return node;
    }

    private configureLabel(
        node: Node,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        horizontalAlign: number,
        bold: boolean,
        verticalAlign: number = VERTICAL_ALIGN_CENTER
    ): void {
        const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
        transform.setContentSize(width, height);
        transform.setAnchorPoint(0.5, 0.5);
        node.setPosition(posX, posY, 0);

        const label = node.getComponent(Label) ?? node.addComponent(Label);
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = verticalAlign;
        label.overflow = Label.Overflow.CLAMP;
        label.enableWrapText = true;
        label.isBold = bold;
    }

    private configureTopLabel(
        node: Node,
        posX: number,
        posY: number,
        width: number,
        height: number,
        fontSize: number,
        lineHeight: number,
        horizontalAlign: number,
        bold: boolean
    ): void {
        const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
        transform.setContentSize(width, height);
        transform.setAnchorPoint(0, 1);
        node.setPosition(posX, posY, 0);

        const label = node.getComponent(Label) ?? node.addComponent(Label);
        label.fontSize = fontSize;
        label.lineHeight = lineHeight;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = VERTICAL_ALIGN_TOP;
        label.overflow = Label.Overflow.CLAMP;
        label.enableWrapText = true;
        label.isBold = bold;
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

    private findRequiredNode(parent: Node, nodeName: string): Node | null {
        const node = parent.getChildByName(nodeName);
        if (!node) {
            console.error(`[fl-framework][cocos-start-template] Missing prefab node: ${parent.name}/${nodeName}`);
            return null;
        }

        node.layer = parent.layer;
        return node;
    }

    private resolveInitialTopic(userData?: GuideOpenUserData): GuideTopicId {
        const topicId = userData?.initialTopic;
        if (topicId && TEMPLATE_GUIDE_TOPIC_DEFINITIONS.some((item) => item.id === topicId)) {
            return topicId;
        }
        return "overview";
    }

    private describeUIVisible(uiId: number): string {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        if (uiModule.hasUICtrl(uiId)) {
            return "显示";
        }
        if (uiModule.isLoadingUICtrl(uiId)) {
            return "加载中";
        }
        return "隐藏";
    }

    private buildRuntimeDigest(): string {
        const snapshot = TemplateLaunchState.snapshot();
        return JSON.stringify({
            configStatus: snapshot.configStatus,
            configMessage: snapshot.configMessage,
            hotUpdateStatus: snapshot.hotUpdateStatus,
            hotUpdatePhase: snapshot.hotUpdateProgress.phase,
            hotUpdateProgress: snapshot.hotUpdateProgress.progress,
            networkStatus: snapshot.networkStatus,
            networkPhase: snapshot.networkProgress.phase,
            networkProgress: snapshot.networkProgress.progress,
            gateway: snapshot.handshakeResult?.gatewayName ?? null,
            guideVisible: this.describeUIVisible(this.UIID),
            popupVisible: this.describeUIVisible(TEMPLATE_POPUP_UI_ID),
            overlayVisible: this.describeUIVisible(TEMPLATE_OVERLAY_UI_ID),
            toastVisible: this.describeUIVisible(TEMPLATE_TOAST_UI_ID)
        });
    }

    private normalizeRendererMaterials(): void {
        const renderers = this.node.getComponentsInChildren(UIRenderer);
        for (const renderer of renderers) {
            const maybeMaterial = renderer.customMaterial as unknown as { passes?: unknown[] } | null;
            if (maybeMaterial && !Array.isArray(maybeMaterial.passes)) {
                renderer.customMaterial = null;
            }
        }
    }

    private toChineseStatus(status: string): string {
        switch (status) {
            case "idle":
                return "未开始";
            case "running":
                return "进行中";
            case "success":
                return "成功";
            case "failed":
                return "失败";
            default:
                return status;
        }
    }
}
