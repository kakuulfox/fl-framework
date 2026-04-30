import { VirtualListController, VirtualListDataSource, VirtualListRenderFrame, VirtualListViewport } from "../../../src/ui/virtual-list";

/**
 * Cocos 虚拟列表宿主桥接，项目侧可用 VScrollView 或自研列表实现这些方法。
 */
export interface CocosVirtualScrollViewBridge<T> {
    /** 写入完整数据源。 */
    /**
     * 写入完整数据源。
     * @param items 最新的全量列表数据。
     */
    setItems?(items: readonly T[]): void;
    /** 接收框架计算出的可见帧。 */
    /**
     * 接收框架计算出的可见帧。
     * @param frame 本帧需要在 Cocos 侧复用渲染的列表帧。
     */
    renderFrame?(frame: VirtualListRenderFrame<T>): void;
    /** 请求宿主列表刷新。 */
    reloadData?(): void;
    /** 请求宿主列表滚动到指定下标。 */
    /**
     * 请求宿主列表滚动到指定下标。
     * @param index 需要定位的数据下标。
     */
    scrollToIndex?(index: number): void;
}

/**
 * Cocos 虚拟列表绑定结果。
 */
export interface CocosVirtualListBinding<T> {
    /** 跨引擎虚拟列表控制器。 */
    readonly controller: VirtualListController<T>;
    /** 更新数据源。 */
    /**
     * 更新数据源。
     * @param source 新的虚拟列表数据源。
     */
    setDataSource(source: VirtualListDataSource<T>): void;
    /** 按当前视口渲染一帧。 */
    /**
     * 按当前视口渲染一帧。
     * @param viewport 当前 Cocos 列表视口状态。
     * @returns 本帧可见数据帧。
     */
    render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T>;
    /** 滚动到指定下标。 */
    /**
     * 滚动到指定下标。
     * @param index 需要定位的数据下标。
     */
    scrollToIndex(index: number): void;
}

export function bindCocosVirtualList<T>(
    bridge: CocosVirtualScrollViewBridge<T>,
    source: VirtualListDataSource<T>
): CocosVirtualListBinding<T> {
    const controller = new VirtualListController<T>();
    controller.setDataSource(source);
    bridge.setItems?.(source.items);
    bridge.reloadData?.();

    return {
        controller,
        setDataSource(nextSource: VirtualListDataSource<T>): void {
            controller.setDataSource(nextSource);
            bridge.setItems?.(nextSource.items);
            bridge.reloadData?.();
        },
        render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T> {
            const frame = controller.render(viewport);
            bridge.renderFrame?.(frame);
            return frame;
        },
        scrollToIndex(index: number): void {
            bridge.scrollToIndex?.(index);
        }
    };
}
