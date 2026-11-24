import { Node } from "cc";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { ui } from "../../../src/fl-framework-core";

/**
 * Cocos 单次 freeze 会话生成的显示替身结果。
 */
export interface CocosUIFreezeDisplay {
    /**
     * 挂载到 freeze 宿主节点上的显示替身节点。
     */
    displayNode: Node;

    /**
     * 用于回收临时截图资源的可选释放回调。
     */
    release?: () => void;
}

/**
 * 为当前请求创建可视化 freeze 替身的回调。
 */
export type CocosUIFreezeDisplayFactory = (request: Readonly<ui.UIFreezeRequest>) => CocosUIFreezeDisplay | null;

/**
 * Cocos freeze 后端配置。
 */
export interface CocosUIFreezeBackendOptions {
    /**
     * 显式指定的 freeze 宿主根节点。
     * 未传入时，后端会尝试在 `hostParent` 下延迟创建。
     */
    freezeRoot?: Node | null;

    /**
     * 后端自动创建 freeze 根节点时使用的父节点。
     */
    hostParent?: Node | null;

    /**
     * 延迟创建的 freeze 根节点名称。
     */
    freezeRootName?: string;

    /**
     * 为当前 freeze 请求创建显示替身节点的工厂。
     * 未提供时，后端会平滑返回 `supported: false`。
     */
    displayFactory?: CocosUIFreezeDisplayFactory;

    /**
     * 会话结束时是否销毁显示替身节点。
     * 默认值为 `true`。
     */
    destroyDisplayNodeOnRelease?: boolean;
}

type CocosUIFreezeSession = ui.UIFreezeSession & {
    readonly displayNode: Node;
    readonly releaseDisplay?: () => void;
    readonly targetNode: Node;
    readonly targetNodeWasActive: boolean;
};

/**
 * 框架 freeze 后端的 Cocos 实现。
 * 负责宿主节点挂载与会话清理，可视化捕获由适配器层钩子提供。
 */
export class CocosUIFreezeBackend implements ui.IUIFreezeBackend {
    private readonly _freezeRootName: string;
    private readonly _destroyDisplayNodeOnRelease: boolean;
    private readonly _displayFactory: CocosUIFreezeDisplayFactory | null;
    private _freezeRoot: Node | null;
    private _hostParent: Node | null;

    constructor(options?: CocosUIFreezeBackendOptions) {
        this._freezeRoot = options?.freezeRoot ?? null;
        this._hostParent = options?.hostParent ?? null;
        this._freezeRootName = options?.freezeRootName ?? "FLUIFreezeRoot";
        this._displayFactory = options?.displayFactory ?? null;
        this._destroyDisplayNodeOnRelease = options?.destroyDisplayNodeOnRelease ?? true;
    }

    /**
     * 更新延迟创建 freeze 根节点时使用的宿主父节点。
     * @param hostParent 父节点。
     */
    public setHostParent(hostParent: Node | null): void {
        this._hostParent = hostParent;
    }

    /**
     * 替换显式指定的 freeze 根节点。
     * @param freezeRoot freeze 宿主根节点。
     */
    public setFreezeRoot(freezeRoot: Node | null): void {
        this._freezeRoot = freezeRoot;
    }

    /**
     * 获取当前 freeze 根节点；不存在时返回 `null`。
     */
    public get freezeRoot(): Node | null {
        return this._freezeRoot;
    }

    getCapability(request: Readonly<ui.UIFreezeRequest>): ui.UIFreezeCapability {
        if (!request || request.targetLayer !== ui.UILayerName.Page) {
            return {
                supported: false,
                mode: "none",
                reason: "Only Page layer freeze is supported in the first Cocos spike."
            };
        }

        if (!this.resolveTargetNode(request)) {
            return {
                supported: false,
                mode: "none",
                reason: "Cocos freeze backend requires uiCtrl.uiHandler to be a Node."
            };
        }

        if (!this.canTouchNode(this._freezeRoot) && !this.canTouchNode(this._hostParent)) {
            return {
                supported: false,
                mode: "none",
                reason: "Missing freeze host root and host parent."
            };
        }

        if (!this._displayFactory) {
            return {
                supported: false,
                mode: "none",
                reason: "Missing Cocos freeze display factory."
            };
        }

        return {
            supported: true,
            mode: "screenshot"
        };
    }

    createSession(request: Readonly<ui.UIFreezeRequest>): ui.UIFreezeSession | null {
        const capability = this.getCapability(request);
        if (!capability.supported || capability.mode === "none") {
            return null;
        }

        const targetNode = this.resolveTargetNode(request);
        const freezeRoot = this.ensureFreezeRoot(true);
        if (!targetNode || !freezeRoot || !this._displayFactory) {
            return null;
        }

        const display = this._displayFactory(request);
        if (!display?.displayNode) {
            return null;
        }

        display.displayNode.setParent(freezeRoot);
        const targetNodeWasActive = this.readNodeActive(targetNode);
        this.writeNodeActive(targetNode, false);

        return {
            sessionKey: request.sessionKey,
            mode: "screenshot",
            uiCtrl: request.uiCtrl,
            targetLayer: request.targetLayer,
            displayNode: display.displayNode,
            releaseDisplay: display.release,
            targetNode,
            targetNodeWasActive
        } as CocosUIFreezeSession;
    }

    releaseSession(session: ui.UIFreezeSession): void {
        const cocosSession = session as CocosUIFreezeSession | null;
        if (!cocosSession) {
            return;
        }

        this.writeNodeActive(cocosSession.targetNode, cocosSession.targetNodeWasActive);
        cocosSession.releaseDisplay?.();

        if (cocosSession.displayNode) {
            if (typeof (cocosSession.displayNode as unknown as { removeFromParent?: () => void }).removeFromParent === "function") {
                cocosSession.displayNode.removeFromParent();
            } else {
                cocosSession.displayNode.setParent(null);
            }
            if (this._destroyDisplayNodeOnRelease && this.canTouchNode(cocosSession.displayNode)) {
                cocosSession.displayNode.destroy();
            }
        }
    }

    private ensureFreezeRoot(createIfMissing: boolean): Node | null {
        if (this.canTouchNode(this._freezeRoot)) {
            return this._freezeRoot;
        }

        if (!createIfMissing || !this.canTouchNode(this._hostParent)) {
            return null;
        }

        const freezeRoot = new Node(this._freezeRootName);
        if ("layer" in (this._hostParent as unknown as object)) {
            freezeRoot.layer = this._hostParent.layer;
        }
        freezeRoot.setParent(this._hostParent);
        this._freezeRoot = freezeRoot;
        return freezeRoot;
    }

    private resolveTargetNode(request: Readonly<ui.UIFreezeRequest>): Node | null {
        const uiHandler = request?.uiCtrl?.uiHandler as Node | null | undefined;
        return this.canTouchNode(uiHandler) ? uiHandler : null;
    }

    private canTouchNode(node: Node | null | undefined): node is Node {
        return Boolean(node && typeof node.setParent === "function");
    }

    private readNodeActive(node: Node): boolean {
        return (node as unknown as { active?: boolean }).active !== false;
    }

    private writeNodeActive(node: Node, active: boolean): void {
        if (!this.canTouchNode(node)) {
            return;
        }

        if (!("active" in (node as unknown as object))) {
            throw new FlFrameworkException("Cocos freeze backend target node does not expose an active flag.");
        }

        (node as unknown as { active: boolean }).active = active;
    }
}
