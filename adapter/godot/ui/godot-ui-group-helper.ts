import * as fl from "../../../src/fl-framework-core";

/**
 * Godot UI 分组帮助器构造参数。
 */
export interface GodotUIGroupHelperOptions {
    /**
     * 宿主侧 UI 分组根对象。
     * 例如 CanvasLayer、Control 根节点或项目自定义包装节点。
     */
    hostRoot?: Object;

    /**
     * UI 深度变更回调。
     * 项目可以在这里把框架深度映射到 CanvasLayer 层级、节点顺序等宿主能力。
     * @param depth 目标深度值。
     * @param hostRoot 宿主侧 UI 分组根对象。
     */
    setDepth?: (depth: number, hostRoot?: Object) => void;
}

/**
 * Godot UI 分组帮助器。
 * 默认只缓存深度值；如果项目传入 `setDepth`，则会在深度变化时同步通知宿主层。
 */
export class GodotUIGroupHelper implements fl.ui.IUIGroupHelper {
    private readonly _setDepthHandler?: GodotUIGroupHelperOptions["setDepth"];
    private _depth = 0;

    /**
     * 宿主侧 UI 分组根对象。
     */
    public readonly hostRoot?: Object;

    /**
     * 创建 Godot UI 分组帮助器。
     * @param options 宿主根对象或构造参数。
     */
    constructor(options?: Object | GodotUIGroupHelperOptions) {
        if (this.isOptions(options)) {
            this.hostRoot = options.hostRoot;
            this._setDepthHandler = options.setDepth;
            return;
        }

        this.hostRoot = options;
    }

    /**
     * 设置分组深度。
     * @param depth 分组深度。
     */
    setDepth(depth: number): void {
        this._depth = depth;
        this._setDepthHandler?.(depth, this.hostRoot);
    }

    /**
     * 当前缓存的分组深度。
     */
    get depth(): number {
        return this._depth;
    }

    /**
     * 判断入参是否为构造参数对象。
     * @param value 待判断参数。
     * @returns 是否为配置对象。
     */
    private isOptions(value?: Object | GodotUIGroupHelperOptions): value is GodotUIGroupHelperOptions {
        return typeof value === "object"
            && value != null
            && ("hostRoot" in value || "setDepth" in value);
    }
}
