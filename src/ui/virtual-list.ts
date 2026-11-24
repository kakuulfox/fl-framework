export type VirtualListItemKey = string | number;

/**
 * 虚拟列表视口采样数据。
 */
export interface VirtualListViewport {
    /** 数据总条数。 */
    readonly itemCount: number;
    /** 单条固定高度或宽度，当前控制器按固定尺寸计算。 */
    readonly itemSize: number;
    /** 当前滚动偏移。 */
    readonly scrollOffset: number;
    /** 可视区域尺寸。 */
    readonly viewportSize: number;
    /** 额外预渲染条数，用于降低滚动露白。 */
    readonly overscan?: number;
}

/**
 * 虚拟列表本帧需要渲染的数据范围。
 */
export interface VirtualListRange {
    /** 可见区间起始下标。 */
    readonly startIndex: number;
    /** 可见区间结束下标，空列表时为 -1。 */
    readonly endIndex: number;
    /** 本帧需要渲染的条数。 */
    readonly visibleCount: number;
    /** 完整内容尺寸。 */
    readonly totalSize: number;
    /** 起始下标之前的占位尺寸。 */
    readonly offsetBefore: number;
}

/**
 * 单条可见数据的渲染描述。
 */
export interface VirtualListItemView<T> {
    /** 数据下标。 */
    readonly index: number;
    /** 原始数据。 */
    readonly item: T;
    /** 稳定 key，用于宿主复用节点。 */
    readonly key: VirtualListItemKey;
    /** 当前条目相对完整内容的偏移。 */
    readonly offset: number;
    /** 当前条目尺寸。 */
    readonly size: number;
}

/**
 * 虚拟列表本帧输出给宿主引擎的渲染帧。
 */
export interface VirtualListRenderFrame<T> {
    /** 本帧可见范围。 */
    readonly range: VirtualListRange;
    /** 本帧可见条目。 */
    readonly items: readonly VirtualListItemView<T>[];
}

/**
 * 虚拟列表数据源。
 */
export interface VirtualListDataSource<T> {
    /** 完整数据集合。 */
    readonly items: readonly T[];
    /** 可选稳定 key 生成函数。 */
    readonly getKey?: (item: T, index: number) => VirtualListItemKey;
}

export function calculateVirtualListRange(viewport: VirtualListViewport): VirtualListRange {
    const rawItemCount = Number.isFinite(viewport.itemCount) ? viewport.itemCount : 0;
    const rawItemSize = Number.isFinite(viewport.itemSize) ? viewport.itemSize : 1;
    const rawViewportSize = Number.isFinite(viewport.viewportSize) ? viewport.viewportSize : 0;
    const rawScrollOffset = Number.isFinite(viewport.scrollOffset) ? viewport.scrollOffset : 0;
    const rawOverscan = Number.isFinite(viewport.overscan) ? (viewport.overscan as number) : 1;

    const itemCount = Math.max(0, Math.floor(rawItemCount));
    const itemSize = Math.max(1, rawItemSize);
    const viewportSize = Math.max(0, rawViewportSize);
    const scrollOffset = Math.max(0, rawScrollOffset);
    const overscan = Math.max(0, Math.floor(rawOverscan));

    if (itemCount === 0 || viewportSize === 0) {
        return {
            startIndex: 0,
            endIndex: -1,
            visibleCount: 0,
            totalSize: itemCount * itemSize,
            offsetBefore: 0
        };
    }

    const rawStart = Math.floor(scrollOffset / itemSize);
    const rawVisibleCount = Math.ceil(viewportSize / itemSize);
    const startIndex = Math.max(0, rawStart - overscan);
    const endIndex = Math.min(itemCount - 1, rawStart + rawVisibleCount + overscan);

    return {
        startIndex,
        endIndex,
        visibleCount: endIndex >= startIndex ? endIndex - startIndex + 1 : 0,
        totalSize: itemCount * itemSize,
        offsetBefore: startIndex * itemSize
    };
}

export class VirtualListController<T> {
    private _items: readonly T[] = [];
    private _getKey: (item: T, index: number) => VirtualListItemKey = (_, index) => index;

    setDataSource(source: VirtualListDataSource<T>): void {
        this._items = source.items;
        this._getKey = source.getKey ?? ((_, index) => index);
    }

    get itemCount(): number {
        return this._items.length;
    }

    render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T> {
        const safeItemSize = Math.max(1, Number.isFinite(viewport.itemSize) ? viewport.itemSize : 1);
        const range = calculateVirtualListRange({
            ...viewport,
            itemSize: safeItemSize,
            itemCount: this._items.length
        });
        const views: VirtualListItemView<T>[] = [];
        for (let index = range.startIndex; index <= range.endIndex; index += 1) {
            const item = this._items[index];
            if (item === undefined) {
                continue;
            }
            views.push({
                index,
                item,
                key: this._getKey(item, index),
                offset: index * safeItemSize,
                size: safeItemSize
            });
        }

        return {
            range,
            items: views
        };
    }

    getScrollOffsetForIndex(index: number, itemSize: number): number {
        const safeIndex = Number.isFinite(index) ? Math.floor(index) : 0;
        const safeItemSize = Math.max(1, Number.isFinite(itemSize) ? itemSize : 1);
        const normalizedIndex = Math.min(Math.max(0, safeIndex), Math.max(0, this._items.length - 1));
        return normalizedIndex * safeItemSize;
    }
}
