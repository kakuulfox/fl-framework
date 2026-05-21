import {
    BlockInputEvents,
    Color,
    director,
    Graphics,
    Label,
    Layers,
    Node,
    UITransform,
    view,
    Widget
} from "cc";
import type { ITemplateHotUpdateProgress } from "../services/template-bootstrap-config";

export interface TemplateHotUpdatePromptOptions {
    currentVersion: string;
    mode?: "activate" | "preload";
    requireConfirm?: boolean;
    remoteVersion: string;
    totalBytes: number;
    totalFiles: number;
}

const PROMPT_ROOT_NAME = "TemplateHotUpdatePrompt";
const PANEL_WIDTH = 620;
const PANEL_HEIGHT = 390;
const TRACK_WIDTH = 460;
const TRACK_HEIGHT = 14;

export class TemplateHotUpdatePrompt {
    private readonly _root: Node;
    private readonly _confirmButton: Node;
    private readonly _statusLabel: Label;
    private readonly _progressLabel: Label;
    private readonly _progressFill: Node;
    private _confirmResolver: (() => void) | null = null;
    private _confirmed = false;

    private constructor(root: Node, confirmButton: Node, statusLabel: Label, progressLabel: Label, progressFill: Node) {
        this._root = root;
        this._confirmButton = confirmButton;
        this._statusLabel = statusLabel;
        this._progressLabel = progressLabel;
        this._progressFill = progressFill;
    }

    static show(options: TemplateHotUpdatePromptOptions): TemplateHotUpdatePrompt {
        const parent = this.resolveOverlayParent();
        parent.getChildByName(PROMPT_ROOT_NAME)?.destroy();

        const root = new Node(PROMPT_ROOT_NAME);
        root.layer = Layers.Enum.UI_2D;
        parent.addChild(root);
        root.setSiblingIndex(parent.children.length - 1);
        root.addComponent(BlockInputEvents);
        const size = this.resolveDesignSize();
        root.addComponent(UITransform).setContentSize(size.width, size.height);
        const widget = root.addComponent(Widget);
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.left = 0;
        widget.right = 0;
        widget.top = 0;
        widget.bottom = 0;
        widget.updateAlignment();

        this.drawRect(root, size.width, size.height, new Color(3, 8, 16, 196));

        const panel = this.createNode(root, "Panel", 0, 0, PANEL_WIDTH, PANEL_HEIGHT);
        panel.addComponent(BlockInputEvents);
        this.drawRounded(panel, PANEL_WIDTH, PANEL_HEIGHT, 28, new Color(9, 21, 37, 252), new Color(89, 156, 240, 255), 2);

        const accent = this.createNode(panel, "Accent", 0, PANEL_HEIGHT / 2 - 52, PANEL_WIDTH - 92, 6);
        this.drawRounded(accent, PANEL_WIDTH - 92, 6, 3, new Color(255, 196, 91, 255), new Color(255, 196, 91, 255), 0);

        const mode = options.mode ?? "activate";
        const requireConfirm = options.requireConfirm !== false;
        this.createLabel(panel, "TagLabel", mode === "preload" ? "资源预下载" : "资源更新", 0, 126, 460, 24, 15, new Color(255, 211, 102, 255), 1, true);
        this.createLabel(
            panel,
            "TitleLabel",
            mode === "preload" ? `预下载资源 ${options.remoteVersion}` : `发现新版本 ${options.remoteVersion}`,
            0,
            88,
            500,
            44,
            30,
            new Color(245, 248, 252, 255),
            1,
            true
        );
        this.createLabel(
            panel,
            "BodyLabel",
            [
                `当前资源版本：${options.currentVersion || "unknown"}`,
                `服务器资源版本：${options.remoteVersion || "unknown"}`,
                mode === "preload"
                    ? "正在提前下载资源，本次启动仍使用当前版本，等待后续激活门控后再生效。"
                    : "确认后将下载热更资源，完成后自动重启进入最新内容。"
            ].join("\n"),
            0,
            22,
            500,
            78,
            17,
            new Color(207, 220, 238, 255),
            1,
            false
        );

        const track = this.createNode(panel, "ProgressTrack", 0, -86, TRACK_WIDTH, TRACK_HEIGHT);
        this.drawRounded(track, TRACK_WIDTH, TRACK_HEIGHT, TRACK_HEIGHT / 2, new Color(20, 35, 55, 255), new Color(67, 114, 179, 255), 1);
        const fill = this.createNode(track, "ProgressFill", -TRACK_WIDTH / 2 + TRACK_HEIGHT / 2, 0, TRACK_HEIGHT, TRACK_HEIGHT);
        this.drawRounded(fill, TRACK_HEIGHT, TRACK_HEIGHT, TRACK_HEIGHT / 2, new Color(255, 196, 91, 255), new Color(255, 196, 91, 255), 0);

        const progressLabel = this.createLabel(
            panel,
            "ProgressLabel",
            requireConfirm ? "等待确认" : "准备预下载",
            0,
            -118,
            500,
            26,
            15,
            new Color(179, 201, 230, 255),
            1,
            false
        );
        const statusLabel = this.createLabel(
            panel,
            "StatusLabel",
            this.formatInitialStatus(options),
            0,
            -146,
            500,
            24,
            14,
            new Color(154, 178, 210, 255),
            1,
            false
        );

        const confirmButton = this.createNode(panel, "ConfirmButton", 0, -184, 210, 46);
        confirmButton.addComponent(BlockInputEvents);
        this.drawRounded(confirmButton, 210, 46, 18, new Color(22, 63, 95, 255), new Color(255, 196, 91, 255), 2);
        this.createLabel(confirmButton, "ConfirmLabel", "确认更新", 0, 0, 170, 28, 17, new Color(246, 249, 253, 255), 1, true);
        confirmButton.active = requireConfirm;

        const prompt = new TemplateHotUpdatePrompt(root, confirmButton, statusLabel, progressLabel, fill);
        confirmButton.on(Node.EventType.TOUCH_END, prompt.handleConfirm, prompt);
        return prompt;
    }

    waitForConfirm(): Promise<void> {
        if (this._confirmed) {
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            this._confirmResolver = resolve;
        });
    }

    setDownloading(message = "正在连接热更服务器..."): void {
        this._confirmButton.active = false;
        this._progressLabel.string = "0%";
        this._statusLabel.string = message;
        this.drawProgress(0);
    }

    updateProgress(progress: ITemplateHotUpdateProgress): void {
        const ratio = Math.max(0, Math.min(1, progress.progress));
        this.drawProgress(ratio);
        const percent = Math.floor(ratio * 100);
        const fileText = progress.totalFiles
            ? `，文件 ${progress.downloadedFiles ?? 0}/${progress.totalFiles}`
            : "";
        this._progressLabel.string = `${percent}%${fileText}`;
        this._statusLabel.string = progress.message || "正在下载热更资源...";
    }

    setApplying(message: string): void {
        this.drawProgress(1);
        this._progressLabel.string = "100%";
        this._statusLabel.string = message;
    }

    setPreloaded(message: string): void {
        this.drawProgress(1);
        this._progressLabel.string = "100%";
        this._statusLabel.string = message;
    }

    setFailed(message: string): void {
        this._confirmButton.active = false;
        this._statusLabel.string = message;
        this._progressLabel.string = "更新失败";
    }

    close(): void {
        this._confirmButton.off(Node.EventType.TOUCH_END, this.handleConfirm, this);
        if (this._root.isValid) {
            this._root.destroy();
        }
    }

    private handleConfirm(): void {
        if (this._confirmed) {
            return;
        }

        this._confirmed = true;
        this.setDownloading();
        this._confirmResolver?.();
        this._confirmResolver = null;
    }

    private drawProgress(progress: number): void {
        const width = Math.max(TRACK_HEIGHT, TRACK_WIDTH * progress);
        this._progressFill.getComponent(UITransform)?.setContentSize(width, TRACK_HEIGHT);
        this._progressFill.setPosition(-TRACK_WIDTH / 2 + width / 2, 0, 0);
        TemplateHotUpdatePrompt.drawRounded(
            this._progressFill,
            width,
            TRACK_HEIGHT,
            TRACK_HEIGHT / 2,
            new Color(255, 196, 91, 255),
            new Color(255, 196, 91, 255),
            0
        );
    }

    private static resolveOverlayParent(): Node {
        const scene = director.getScene();
        if (!scene) {
            throw new Error("Cocos scene is invalid.");
        }

        const canvas = scene.getChildByName("FrameworkRuntimeRoot")?.getChildByName("AppCanvas");
        return canvas?.getChildByName("OverlayRoot") ?? canvas ?? scene;
    }

    private static resolveDesignSize(): { width: number; height: number } {
        const design = view.getDesignResolutionSize();
        if (design.width > 0 && design.height > 0) {
            return {
                width: design.width,
                height: design.height
            };
        }

        const visible = view.getVisibleSize();
        return {
            width: visible.width || 1280,
            height: visible.height || 720
        };
    }

    private static createNode(parent: Node, name: string, x: number, y: number, width: number, height: number): Node {
        const node = new Node(name);
        node.layer = Layers.Enum.UI_2D;
        parent.addChild(node);
        node.setPosition(x, y, 0);
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    private static createLabel(
        parent: Node,
        name: string,
        content: string,
        x: number,
        y: number,
        width: number,
        height: number,
        fontSize: number,
        color: Color,
        horizontalAlign: number,
        bold: boolean
    ): Label {
        const node = this.createNode(parent, name, x, y, width, height);
        const label = node.addComponent(Label);
        label.string = content;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 8;
        label.color = color;
        label.enableWrapText = true;
        label.horizontalAlign = horizontalAlign;
        label.verticalAlign = 1;
        label.isBold = bold;
        return label;
    }

    private static drawRect(node: Node, width: number, height: number, color: Color): void {
        const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = color;
        graphics.rect(-width / 2, -height / 2, width, height);
        graphics.fill();
    }

    private static drawRounded(node: Node, width: number, height: number, radius: number, fill: Color, stroke: Color, lineWidth: number): void {
        const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = fill;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.fill();
        if (lineWidth <= 0) {
            return;
        }

        graphics.lineWidth = lineWidth;
        graphics.strokeColor = stroke;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.stroke();
    }

    private static formatInitialStatus(options: TemplateHotUpdatePromptOptions): string {
        if (options.totalFiles > 0 || options.totalBytes > 0) {
            return `预计更新：${options.totalFiles} 个文件，${this.formatBytes(options.totalBytes)}`;
        }

        if (options.mode === "preload") {
            return "正在准备预下载热更资源。";
        }

        return "确认后开始检查并下载热更资源。";
    }

    private static formatBytes(bytes: number): string {
        if (bytes <= 0) {
            return "0 B";
        }

        const units = ["B", "KB", "MB", "GB"];
        let value = bytes;
        let unitIndex = 0;
        while (value >= 1024 && unitIndex < units.length - 1) {
            value /= 1024;
            unitIndex++;
        }

        return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
    }
}
