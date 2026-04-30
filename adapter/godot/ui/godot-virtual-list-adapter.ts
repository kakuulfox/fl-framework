import { VirtualListController, VirtualListDataSource, VirtualListRenderFrame, VirtualListViewport } from "../../../src/ui/virtual-list";

/**
 * Godot 虚拟列表宿主桥接，项目侧通常用 ScrollContainer 加行节点复用实现。
 */
export interface GodotVirtualListBridge<T> {
    /** 写入框架计算出的可见帧。 */
    /**
     * 写入框架计算出的可见帧。
     * @param frame 本帧需要在 Godot 侧复用渲染的列表帧。
     */
    setVirtualList?(frame: VirtualListRenderFrame<T>): void;
    /** 读取当前滚动偏移。 */
    /**
     * 读取当前滚动偏移。
     * @returns 当前 ScrollContainer 的滚动偏移。
     */
    getScrollOffset?(): number;
    /** 读取当前可视区域尺寸。 */
    /**
     * 读取当前可视区域尺寸。
     * @returns 当前虚拟列表可视区域高度或宽度。
     */
    getViewportSize?(): number;
}

/**
 * Godot 虚拟列表绑定结果。
 */
export interface GodotVirtualListBinding<T> {
    /** 跨引擎虚拟列表控制器。 */
    readonly controller: VirtualListController<T>;
    /** 更新数据源。 */
    /**
     * 更新数据源。
     * @param source 新的虚拟列表数据源。
     */
    setDataSource(source: VirtualListDataSource<T>): void;
    /** 按指定视口渲染一帧。 */
    /**
     * 按指定视口渲染一帧。
     * @param viewport 当前 Godot 列表视口状态。
     * @returns 本帧可见数据帧。
     */
    render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T>;
    /** 从 Godot 宿主读取滚动状态并渲染一帧。 */
    /**
     * 从 Godot 宿主读取滚动状态并渲染一帧。
     * @param defaultViewport 除滚动偏移和可视尺寸之外的默认视口参数。
     * @returns 本帧可见数据帧。
     */
    renderFromBridge(defaultViewport: Omit<VirtualListViewport, "itemCount" | "scrollOffset" | "viewportSize">): VirtualListRenderFrame<T>;
}

export function bindGodotVirtualList<T>(
    bridge: GodotVirtualListBridge<T>,
    source: VirtualListDataSource<T>
): GodotVirtualListBinding<T> {
    const controller = new VirtualListController<T>();
    controller.setDataSource(source);

    return {
        controller,
        setDataSource(nextSource: VirtualListDataSource<T>): void {
            controller.setDataSource(nextSource);
        },
        render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T> {
            const frame = controller.render(viewport);
            bridge.setVirtualList?.(frame);
            return frame;
        },
        renderFromBridge(defaultViewport: Omit<VirtualListViewport, "itemCount" | "scrollOffset" | "viewportSize">): VirtualListRenderFrame<T> {
            return this.render({
                ...defaultViewport,
                scrollOffset: bridge.getScrollOffset?.() ?? 0,
                viewportSize: bridge.getViewportSize?.() ?? 0
            });
        }
    };
}
