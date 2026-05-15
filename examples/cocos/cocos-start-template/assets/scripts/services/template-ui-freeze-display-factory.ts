import { Color, Graphics, Label, Layers, Node, UITransform, Vec3, view } from "cc";
import { getUILayerGroupName, type CocosUIFreezeDisplay, type ui } from "fl-framework";

type FreezeRequest = ui.UIFreezeRequest;
type FreezeDisplay = CocosUIFreezeDisplay;

type FreezeSnapshot = {
    title: string;
    subtitle: string;
    body: string;
    hint: string;
};

type FreezeSnapshotProvider = {
    buildFreezeSnapshot?: () => FreezeSnapshot;
};

export function createTemplateUIFreezeDisplay(
    request: Readonly<FreezeRequest>
): FreezeDisplay | null {
    const targetNode = request.uiCtrl.uiHandler as Node | null;
    if (!targetNode) {
        return null;
    }

    const snapshot = resolveFreezeSnapshot(request);
    const size = resolveDisplaySize(targetNode);
    const displayNode = new Node(`TemplateFreezeDisplay-${request.uiCtrl.UIID}`);
    displayNode.layer = targetNode.layer || Layers.Enum.UI_2D;
    displayNode.setPosition(Vec3.ZERO);

    const rootTransform = displayNode.addComponent(UITransform);
    rootTransform.setContentSize(size.width, size.height);

    const backdrop = new Node("Backdrop");
    backdrop.layer = displayNode.layer;
    backdrop.setParent(displayNode);
    const backdropTransform = backdrop.addComponent(UITransform);
    backdropTransform.setContentSize(size.width, size.height);
    const backdropGraphics = backdrop.addComponent(Graphics);
    backdropGraphics.fillColor = new Color(8, 15, 28, 242);
    backdropGraphics.rect(-size.width / 2, -size.height / 2, size.width, size.height);
    backdropGraphics.fill();

    const panel = new Node("Panel");
    panel.layer = displayNode.layer;
    panel.setParent(displayNode);
    const panelTransform = panel.addComponent(UITransform);
    panelTransform.setContentSize(Math.min(size.width - 180, 720), Math.min(size.height - 220, 420));
    const panelGraphics = panel.addComponent(Graphics);
    panelGraphics.fillColor = new Color(15, 27, 44, 255);
    panelGraphics.roundRect(
        -panelTransform.contentSize.width / 2,
        -panelTransform.contentSize.height / 2,
        panelTransform.contentSize.width,
        panelTransform.contentSize.height,
        26
    );
    panelGraphics.fill();
    panelGraphics.lineWidth = 3;
    panelGraphics.strokeColor = new Color(88, 152, 240, 255);
    panelGraphics.roundRect(
        -panelTransform.contentSize.width / 2,
        -panelTransform.contentSize.height / 2,
        panelTransform.contentSize.width,
        panelTransform.contentSize.height,
        26
    );
    panelGraphics.stroke();

    addLabel(panel, "FreezeTag", "页面冻结中", 0, 118, 420, 24, 14, new Color(255, 211, 102, 255));
    addLabel(panel, "Title", snapshot.title, 0, 82, 540, 40, 30, new Color(245, 247, 250, 255));
    addLabel(panel, "Subtitle", snapshot.subtitle, 0, 48, 540, 28, 17, new Color(191, 212, 255, 255));
    addLabel(panel, "Body", snapshot.body, 0, -12, 540, 120, 18, new Color(224, 233, 243, 255));
    addLabel(panel, "Hint", snapshot.hint, 0, -118, 540, 38, 15, new Color(255, 226, 164, 255));

    return {
        displayNode
    };
}

function resolveFreezeSnapshot(request: Readonly<FreezeRequest>): FreezeSnapshot {
    const provider = request.uiCtrl as FreezeSnapshotProvider;
    const snapshot = provider.buildFreezeSnapshot?.();
    if (snapshot) {
        return snapshot;
    }

    return {
        title: "页面快照已启用",
        subtitle: `会话：${request.sessionKey}`,
        body: [
            "目标页面已进入冻结会话。",
            `目标层级：${formatUILayerName(request.targetLayer)}`,
            `来源层级：${request.sourceLayers.map(formatUILayerName).join(" / ")}`
        ].join("\n"),
        hint: "关闭顶部模态界面后，真实页面会恢复显示。"
    };
}

function formatUILayerName(layer: ui.UILayerName): string {
    return getUILayerGroupName(layer) ?? String(layer);
}

function resolveDisplaySize(targetNode: Node): { width: number; height: number } {
    const transform = targetNode.getComponent(UITransform);
    if (transform && transform.contentSize.width > 0 && transform.contentSize.height > 0) {
        return {
            width: transform.contentSize.width,
            height: transform.contentSize.height
        };
    }

    const designSize = view.getDesignResolutionSize();
    if (designSize.width > 0 && designSize.height > 0) {
        return {
            width: designSize.width,
            height: designSize.height
        };
    }

    const visibleSize = view.getVisibleSize();
    return {
        width: visibleSize.width,
        height: visibleSize.height
    };
}

function addLabel(
    parent: Node,
    name: string,
    text: string,
    posX: number,
    posY: number,
    width: number,
    height: number,
    fontSize: number,
    color: Color
): void {
    const node = new Node(name);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(posX, posY, 0);

    const transform = node.addComponent(UITransform);
    transform.setContentSize(width, height);

    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 10;
    label.enableWrapText = true;
    label.color = color;
}
