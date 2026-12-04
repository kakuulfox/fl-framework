import * as fl from "../../../src/fl-framework-core";
import { isGodotNodeLike, syncGodotSiblingOrderBySortDepth } from "../runtime/godot-native-node-handle";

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

    /**
     * 当未传入自定义 `setDepth` 时，是否自动对 `CanvasLayer.layer` 或节点 `z_index` + 子节点序同步分组深度（默认 `true`）。
     */
    applyDefaultDepth?: boolean;
}

/**
 * Godot UI 分组帮助器。
 * 若传入自定义 `setDepth` 则调用自定义回调；否则默认将分组深度自动同步至 `CanvasLayer.layer` 或 `Control.z_index` 与父节点子序。
 */
export class GodotUIGroupHelper implements fl.ui.IUIGroupHelper {
    private readonly _setDepthHandler?: GodotUIGroupHelperOptions["setDepth"];
    private readonly _applyDefaultDepth: boolean;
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
            this._applyDefaultDepth = options.applyDefaultDepth ?? true;
            return;
        }

        this.hostRoot = options;
        this._applyDefaultDepth = true;
    }

    /**
     * 设置分组深度。
     * @param depth 分组深度。
     */
    setDepth(depth: number): void {
        this._depth = depth;
        if (this._setDepthHandler) {
            this._setDepthHandler(depth, this.hostRoot);
            return;
        }

        if (!this._applyDefaultDepth || !this.hostRoot || typeof this.hostRoot !== "object") {
            return;
        }

        const record = this.hostRoot as Record<string, unknown>;
        if ("layer" in record && typeof record.layer === "number") {
            try {
                record.layer = depth;
            } catch {
            }
            return;
        }

        if (isGodotNodeLike(this.hostRoot) || "z_index" in record || "zIndex" in record) {
            record.__flSortOrder = depth;
            try {
                if ("zIndex" in record && !("z_index" in record)) {
                    record.zIndex = depth;
                } else {
                    record.z_index = depth;
                }
            } catch {
            }
            if (isGodotNodeLike(this.hostRoot)) {
                syncGodotSiblingOrderBySortDepth(this.hostRoot, depth);
            }
        }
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
            && ("hostRoot" in value || "setDepth" in value || "applyDefaultDepth" in value);
    }
}
