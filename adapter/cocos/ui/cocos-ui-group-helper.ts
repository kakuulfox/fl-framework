import { Node } from "cc";
import { ui } from "../../../src/fl-framework-core";

/**
 * Cocos UI 组辅助器。
 * 负责把框架中的 UI 组深度同步到具体节点层级。
 */
export class CocosUIGroupHelper implements ui.IUIGroupHelper {
    private _depth = 0;

    /**
     * @param root 当前 UI 组挂载的根节点。
     */
    constructor(public readonly root: Node) {
    }

    /**
     * 设置 UI 组深度，并同步到根节点 siblingIndex。
     * @param depth UI 组深度值。
     */
    setDepth(depth: number): void {
        this._depth = depth;
        this.root.setSiblingIndex(depth);
    }

    /**
     * 获取当前 UI 组深度。
     */
    get depth(): number {
        return this._depth;
    }
}
