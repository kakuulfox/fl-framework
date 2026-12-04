export type VirtualListItemKey = string | number;

/**
 * 虚拟列表视口与布局采样数据。
 * 支持单列定高、网格多列（`columns` + 行列间距）、首尾内边距以及单列不等高（`itemSizeResolver`）布局。
 */
export interface VirtualListViewport {
    /** 数据总条数。 */
    readonly itemCount: number;
    /** 单条默认主轴尺寸（高度或宽度，支持小于 1 的世界单位正数）。 */
    readonly itemSize: number;
    /** 当前主轴滚动偏移。 */
    readonly scrollOffset: number;
    /** 可视区域主轴尺寸。 */
    readonly viewportSize: number;
    /** 额外预渲染行数（单列下即额外条数），默认 `1`。 */
    readonly overscan?: number;
    /** 网格交叉轴列数（或水平滚动时的行数），默认 `1`。 */
    readonly columns?: number;
    /** 主轴相邻行（或单列相邻条目）间距，默认 `0`。 */
    readonly rowGap?: number;
    /** 交叉轴相邻列间距，默认 `0`。 */
    readonly columnGap?: number;
    /** 交叉轴单格尺寸（用于计算网格条目的 `crossOffset`），默认 `0`。 */
    readonly crossItemSize?: number;
    /** 主轴起始内边距，默认 `0`。 */
    readonly paddingStart?: number;
    /** 主轴末尾内边距，默认 `0`。 */
    readonly paddingEnd?: number;
    /** 可选单列不等高尺寸解析器（当 `columns === 1` 时生效）。 */
    readonly itemSizeResolver?: (index: number) => number;
}

/**
 * 虚拟列表跳转偏移计算配置。
 */
export type VirtualListScrollTargetOptions = Omit<VirtualListViewport, "itemCount" | "scrollOffset" | "viewportSize" | "overscan">;

/**
 * 虚拟列表本帧需要渲染的数据范围。
 */
export interface VirtualListRange {
    /** 可见区间起始下标。 */
    readonly startIndex: number;
    /** 可见区间结束下标，空列表或不可见时为 `-1`。 */
    readonly endIndex: number;
    /** 本帧需要渲染的条数。 */
    readonly visibleCount: number;
    /** 完整内容主轴总尺寸（含内边距与间距）。 */
    readonly totalSize: number;
    /** 起始可见行之前的占位主轴偏移。 */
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
    /** 当前条目相对完整内容起点的主轴偏移。 */
    readonly offset: number;
    /** 当前条目主轴尺寸。 */
    readonly size: number;
    /** 所在行下标（单列时等于 `index`）。 */
    readonly rowIndex: number;
    /** 所在列下标（单列时恒为 `0`）。 */
    readonly columnIndex: number;
    /** 交叉轴偏移（`columnIndex * (crossItemSize + columnGap)`）。 */
    readonly crossOffset: number;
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

type NormalizedVirtualLayout = {
    readonly itemCount: number;
    readonly itemSize: number;
    readonly viewportSize: number;
    readonly scrollOffset: number;
    readonly overscan: number;
    readonly columns: number;
    readonly rowGap: number;
    readonly columnGap: number;
    readonly crossItemSize: number;
    readonly paddingStart: number;
    readonly paddingEnd: number;
    readonly itemSizeResolver: ((index: number) => number) | undefined;
}

function normalizePositiveSize(raw: number | undefined, fallback: number): number {
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

function normalizeNonNegative(raw: number | undefined): number {
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 0;
}

function normalizeLayout(viewport: VirtualListViewport): NormalizedVirtualLayout {
    const rawItemCount = Number.isFinite(viewport.itemCount) ? viewport.itemCount : 0;
    const rawOverscan = Number.isFinite(viewport.overscan) ? (viewport.overscan as number) : 1;
    const rawColumns = Number.isFinite(viewport.columns) ? (viewport.columns as number) : 1;

    return {
        itemCount: Math.max(0, Math.floor(rawItemCount)),
        itemSize: normalizePositiveSize(viewport.itemSize, 1),
        viewportSize: normalizeNonNegative(viewport.viewportSize),
        scrollOffset: normalizeNonNegative(viewport.scrollOffset),
        overscan: Math.max(0, Math.floor(rawOverscan)),
        columns: Math.max(1, Math.floor(rawColumns)),
        rowGap: normalizeNonNegative(viewport.rowGap),
        columnGap: normalizeNonNegative(viewport.columnGap),
        crossItemSize: normalizeNonNegative(viewport.crossItemSize),
        paddingStart: normalizeNonNegative(viewport.paddingStart),
        paddingEnd: normalizeNonNegative(viewport.paddingEnd),
        itemSizeResolver: typeof viewport.itemSizeResolver === "function" ? viewport.itemSizeResolver : undefined
    };
}

function buildVariableOffsets(
    itemCount: number,
    defaultSize: number,
    rowGap: number,
    paddingStart: number,
    resolver: (index: number) => number
): { offsets: Float64Array; sizes: Float64Array; contentEnd: number } {
    const offsets = new Float64Array(itemCount);
    const sizes = new Float64Array(itemCount);
    let cursor = paddingStart;
    for (let i = 0; i < itemCount; i++) {
        const resolved = resolver(i);
        const size = typeof resolved === "number" && Number.isFinite(resolved) && resolved > 0 ? resolved : defaultSize;
        offsets[i] = cursor;
        sizes[i] = size;
        cursor += size + (i + 1 < itemCount ? rowGap : 0);
    }
    return { offsets, sizes, contentEnd: cursor };
}

function findFirstVisibleVariableIndex(offsets: Float64Array, sizes: Float64Array, targetScroll: number): number {
    let low = 0;
    let high = offsets.length - 1;
    let answer = offsets.length - 1;
    while (low <= high) {
        const mid = (low + high) >>> 1;
        if (offsets[mid] + sizes[mid] > targetScroll) {
            answer = mid;
            high = mid - 1;
        } else {
            low = mid + 1;
        }
    }
    return answer;
}

function findLastVisibleVariableIndex(offsets: Float64Array, viewportEnd: number, minIndex: number): number {
    let low = minIndex;
    let high = offsets.length - 1;
    let answer = minIndex;
    while (low <= high) {
        const mid = (low + high) >>> 1;
        if (offsets[mid] < viewportEnd) {
            answer = mid;
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return answer;
}

/**
 * 计算虚拟列表可见区间（纯函数，支持单列、多列网格与不等高模式）。
 * @param viewport 视口与布局参数。
 * @returns 可见范围描述。
 */
export function calculateVirtualListRange(viewport: VirtualListViewport): VirtualListRange {
    const layout = normalizeLayout(viewport);
    const { itemCount, itemSize, viewportSize, scrollOffset, overscan, columns, rowGap, paddingStart, paddingEnd, itemSizeResolver } = layout;

    if (itemCount === 0) {
        return {
            startIndex: 0,
            endIndex: -1,
            visibleCount: 0,
            totalSize: paddingStart + paddingEnd,
            offsetBefore: 0
        };
    }

    if (columns === 1 && itemSizeResolver) {
        const { offsets, sizes, contentEnd } = buildVariableOffsets(itemCount, itemSize, rowGap, paddingStart, itemSizeResolver);
        const totalSize = contentEnd + paddingEnd;
        if (viewportSize === 0) {
            return {
                startIndex: 0,
                endIndex: -1,
                visibleCount: 0,
                totalSize,
                offsetBefore: 0
            };
        }
        const firstRaw = findFirstVisibleVariableIndex(offsets, sizes, scrollOffset);
        const lastRaw = findLastVisibleVariableIndex(offsets, scrollOffset + viewportSize, firstRaw);
        const startIndex = Math.max(0, firstRaw - overscan);
        const endIndex = Math.min(itemCount - 1, lastRaw + overscan);
        return {
            startIndex,
            endIndex,
            visibleCount: endIndex >= startIndex ? endIndex - startIndex + 1 : 0,
            totalSize,
            offsetBefore: offsets[startIndex]
        };
    }

    const rowCount = Math.ceil(itemCount / columns);
    const rowStride = itemSize + rowGap;
    const totalSize = paddingStart + rowCount * itemSize + Math.max(0, rowCount - 1) * rowGap + paddingEnd;

    if (viewportSize === 0) {
        return {
            startIndex: 0,
            endIndex: -1,
            visibleCount: 0,
            totalSize,
            offsetBefore: 0
        };
    }

    const adjustedScroll = Math.max(0, scrollOffset - paddingStart);
    const rawStartRow = Math.min(rowCount - 1, Math.floor(adjustedScroll / rowStride));
    const viewportEnd = Math.max(0, scrollOffset + viewportSize - paddingStart);
    const rawEndRow = Math.min(
        rowCount - 1,
        Math.max(rawStartRow, Math.floor(viewportEnd / rowStride))
    );

    const startRow = Math.max(0, rawStartRow - overscan);
    const endRow = Math.min(rowCount - 1, rawEndRow + overscan);
    const startIndex = startRow * columns;
    const endIndex = Math.min(itemCount - 1, (endRow + 1) * columns - 1);
    const offsetBefore = startRow === 0 && paddingStart === 0 ? 0 : paddingStart + startRow * rowStride;

    return {
        startIndex,
        endIndex,
        visibleCount: endIndex >= startIndex ? endIndex - startIndex + 1 : 0,
        totalSize,
        offsetBefore
    };
}

/**
 * 跨引擎虚拟列表/虚拟网格状态控制器。
 * 在滚动未跨越可见索引边界且数据源未变化时自动复用上一帧渲染结果，实现滚动热路径零对象分配。
 */
export class VirtualListController<T> {
    private _items: readonly T[] = [];
    private _getKey: (item: T, index: number) => VirtualListItemKey = (_, index) => index;
    private _dataVersion = 0;

    private _cachedMeasureKey = "";
    private _cachedMeasureResolver: ((index: number) => number) | undefined;
    private _cachedOffsets: Float64Array | null = null;
    private _cachedSizes: Float64Array | null = null;
    private _cachedContentEnd = 0;

    private _cachedFrameSignature = "";
    private _cachedFrameResolver: ((index: number) => number) | undefined;
    private _cachedFrame: VirtualListRenderFrame<T> | null = null;

    /**
     * 绑定或更新完整数据源（自动触发测量与渲染缓存失效）。
     * @param source 数据源描述。
     */
    setDataSource(source: VirtualListDataSource<T>): void {
        this._items = source.items;
        this._getKey = source.getKey ?? ((_, index) => index);
        this.invalidate();
    }

    /**
     * 当外部原地修改数组内容或不等高尺寸发生变化时，手动标记缓存失效。
     */
    invalidate(): void {
        this._dataVersion += 1;
        this._cachedOffsets = null;
        this._cachedSizes = null;
        this._cachedFrame = null;
    }

    /** 当前数据源总条数。 */
    get itemCount(): number {
        return this._items.length;
    }

    /**
     * 根据当前视口采样输出可见条目视图帧。
     * @param viewport 视口与布局配置。
     * @returns 可见范围与条目描述。
     */
    render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T> {
        const layout = normalizeLayout({
            ...viewport,
            itemCount: this._items.length
        });

        let range: VirtualListRange;
        let varOffsets: Float64Array | null = null;
        let varSizes: Float64Array | null = null;

        if (layout.columns === 1 && layout.itemSizeResolver && layout.itemCount > 0) {
            const measureKey = `${this._dataVersion}|${layout.itemCount}|${layout.itemSize}|${layout.rowGap}|${layout.paddingStart}`;
            if (
                this._cachedOffsets &&
                this._cachedSizes &&
                this._cachedMeasureKey === measureKey &&
                this._cachedMeasureResolver === layout.itemSizeResolver
            ) {
                varOffsets = this._cachedOffsets;
                varSizes = this._cachedSizes;
            } else {
                const built = buildVariableOffsets(
                    layout.itemCount,
                    layout.itemSize,
                    layout.rowGap,
                    layout.paddingStart,
                    layout.itemSizeResolver
                );
                varOffsets = built.offsets;
                varSizes = built.sizes;
                this._cachedOffsets = varOffsets;
                this._cachedSizes = varSizes;
                this._cachedContentEnd = built.contentEnd;
                this._cachedMeasureKey = measureKey;
                this._cachedMeasureResolver = layout.itemSizeResolver;
            }

            const totalSize = this._cachedContentEnd + layout.paddingEnd;
            if (layout.viewportSize === 0) {
                range = {
                    startIndex: 0,
                    endIndex: -1,
                    visibleCount: 0,
                    totalSize,
                    offsetBefore: 0
                };
            } else {
                const firstRaw = findFirstVisibleVariableIndex(varOffsets, varSizes, layout.scrollOffset);
                const lastRaw = findLastVisibleVariableIndex(varOffsets, layout.scrollOffset + layout.viewportSize, firstRaw);
                const startIndex = Math.max(0, firstRaw - layout.overscan);
                const endIndex = Math.min(layout.itemCount - 1, lastRaw + layout.overscan);
                range = {
                    startIndex,
                    endIndex,
                    visibleCount: endIndex >= startIndex ? endIndex - startIndex + 1 : 0,
                    totalSize,
                    offsetBefore: varOffsets[startIndex]
                };
            }
        } else {
            range = calculateVirtualListRange(layout);
        }

        const frameSignature = `${this._dataVersion}|${range.startIndex}|${range.endIndex}|${range.totalSize}|${range.offsetBefore}|${layout.itemSize}|${layout.columns}|${layout.rowGap}|${layout.columnGap}|${layout.crossItemSize}|${layout.paddingStart}`;
        if (
            this._cachedFrame &&
            this._cachedFrameSignature === frameSignature &&
            this._cachedFrameResolver === layout.itemSizeResolver
        ) {
            return this._cachedFrame;
        }

        const views: VirtualListItemView<T>[] = [];
        const rowStride = layout.itemSize + layout.rowGap;
        const colStride = layout.crossItemSize + layout.columnGap;

        for (let index = range.startIndex; index <= range.endIndex; index += 1) {
            const item = this._items[index];
            if (item === undefined) {
                continue;
            }
            const rowIndex = layout.columns === 1 ? index : Math.floor(index / layout.columns);
            const columnIndex = layout.columns === 1 ? 0 : index % layout.columns;
            const offset = varOffsets ? varOffsets[index] : layout.paddingStart + rowIndex * rowStride;
            const size = varSizes ? varSizes[index] : layout.itemSize;
            const crossOffset = columnIndex === 0 ? 0 : columnIndex * colStride;

            views.push({
                index,
                item,
                key: this._getKey(item, index),
                offset,
                size,
                rowIndex,
                columnIndex,
                crossOffset
            });
        }

        const frame: VirtualListRenderFrame<T> = {
            range,
            items: views
        };
        this._cachedFrameSignature = frameSignature;
        this._cachedFrameResolver = layout.itemSizeResolver;
        this._cachedFrame = frame;
        return frame;
    }

    /**
     * 计算滚动至指定数据下标所需的主轴偏移量。
     * @param index 目标数据下标。
     * @param itemSizeOrOptions 单条尺寸或完整布局参数（含 `columns` / `rowGap` / `itemSizeResolver`）。
     * @returns 目标滚动偏移量。
     */
    getScrollOffsetForIndex(index: number, itemSizeOrOptions: number | VirtualListScrollTargetOptions): number {
        if (this._items.length === 0) {
            return 0;
        }
        const safeIndex = Number.isFinite(index) ? Math.floor(index) : 0;
        const normalizedIndex = Math.min(Math.max(0, safeIndex), this._items.length - 1);

        if (typeof itemSizeOrOptions === "number") {
            const safeItemSize = normalizePositiveSize(itemSizeOrOptions, 1);
            return normalizedIndex * safeItemSize;
        }

        const layout = normalizeLayout({
            ...itemSizeOrOptions,
            itemCount: this._items.length,
            scrollOffset: 0,
            viewportSize: 1
        });

        if (layout.columns === 1 && layout.itemSizeResolver) {
            const { offsets } = buildVariableOffsets(
                layout.itemCount,
                layout.itemSize,
                layout.rowGap,
                layout.paddingStart,
                layout.itemSizeResolver
            );
            return offsets[normalizedIndex];
        }

        const rowIndex = Math.floor(normalizedIndex / layout.columns);
        return layout.paddingStart + rowIndex * (layout.itemSize + layout.rowGap);
    }
}
