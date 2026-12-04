import { DisposableEntry, DisposableGroup } from "../util/disposable-group";
import { MVVMDataBase, MVVMDataFields, MVVMDataSubscribeOptions } from "./mvvm-data-base";

/**
 * 具备文本属性的目标控件契约（兼容 Cocos `Label.string`、Godot `Label.text`/`Button.text` 与 Unity `TMP_Text.text`）。
 */
export interface MVVMTextTargetLike {
    /** 通用文本字段（Godot / Unity / Web）。 */
    text?: string;
    /** Cocos `Label` / `RichText` 文本字段。 */
    string?: string;
}

/**
 * 具备显隐属性的目标节点契约（兼容 Godot `CanvasItem.visible` 与 Cocos `Node.active`）。
 */
export interface MVVMVisibleTargetLike {
    /** Godot / 通用可见性字段。 */
    visible?: boolean;
    /** Cocos 节点激活字段。 */
    active?: boolean;
}

/**
 * 具备禁用或可交互属性的目标按钮契约（兼容 Godot `BaseButton.disabled` 与 Cocos/Unity `Button.interactable`）。
 */
export interface MVVMDisabledTargetLike {
    /** 禁用态字段（`true` 表示禁用）。 */
    disabled?: boolean;
    /** 可交互态字段（`false` 表示禁用）。 */
    interactable?: boolean;
}

/**
 * 跨引擎声明式 UI <-> `MVVMDataBase` 绑定器。
 * 统一收集属性监听、格式化映射以及附加的事件/定时器释放句柄，在界面关闭（`onClose`）或热重载时一键安全清理。
 */
export class MVVMViewBinder {
    private readonly _context: object;
    private readonly _disposables = new DisposableGroup();
    private readonly _models = new Set<MVVMDataBase>();

    /**
     * 创建声明式视图绑定器。
     * @param context 可选绑定上下文标识对象（默认自动创建独立上下文令牌）。
     */
    public constructor(context?: object) {
        this._context = context ?? {};
    }

    /**
     * 当前已托管的绑定与释放条目总数。
     */
    public get count(): number {
        return this._disposables.count;
    }

    /**
     * 附加任意外部可释放句柄（如 `eventModule.subscribe(...)` 或 `timerModule.every(...)`），随本绑定器一并释放。
     * @param entry 可释放条目。
     * @returns 原样返回传入的 `entry`。
     */
    public add<T extends DisposableEntry>(entry: T): T {
        return this._disposables.add(entry);
    }

    /**
     * 监听 `MVVMDataBase` 指定字段并在变化时触发回调。
     * @param model 数据模型实例。
     * @param property 字段名。
     * @param callback 变化回调。
     * @param optionsOrFireImmediately 布尔值（控制 `fireImmediately`，默认 `true`）或完整订阅选项。
     * @returns 单条解绑函数。
     */
    public watch<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(
        model: M,
        property: K,
        callback: (value: MVVMDataFields<M>[K], oldValue: MVVMDataFields<M>[K]) => void,
        optionsOrFireImmediately: boolean | MVVMDataSubscribeOptions<MVVMDataFields<M>[K]> = true
    ): () => void {
        this._models.add(model);
        const options: MVVMDataSubscribeOptions<MVVMDataFields<M>[K]> = typeof optionsOrFireImmediately === "boolean"
            ? { fireImmediately: optionsOrFireImmediately }
            : { fireImmediately: true, ...optionsOrFireImmediately };
        const unsub = model.subscribe(property, callback, this._context, options);
        return this._disposables.add(unsub);
    }

    /**
     * 将模型字段单向绑定到文本控件（自动识别 `target.text` 或 Cocos `target.string`）或自定义赋值函数。
     * @param target 文本控件或 `(text: string) => void` 回调。
     * @param model 数据模型实例。
     * @param property 字段名。
     * @param formatter 可选纯视图层文本格式化函数。
     * @returns 单条解绑函数。
     */
    public bindText<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(
        target: MVVMTextTargetLike | ((text: string) => void),
        model: M,
        property: K,
        formatter?: (value: MVVMDataFields<M>[K]) => string
    ): () => void {
        return this.watch(model, property, (value) => {
            const text = formatter ? formatter(value) : String(value ?? "");
            if (typeof target === "function") {
                target(text);
                return;
            }
            if ("string" in target && !("text" in target)) {
                target.string = text;
            } else {
                target.text = text;
            }
        });
    }

    /**
     * 将模型字段单向绑定到节点显隐状态（自动识别 `target.visible` 或 Cocos `target.active`）或自定义赋值函数。
     * @param target 节点对象或 `(visible: boolean) => void` 回调。
     * @param model 数据模型实例。
     * @param property 字段名。
     * @param predicate 可选布尔转换谓词（默认 `Boolean(value)`）。
     * @returns 单条解绑函数。
     */
    public bindVisible<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(
        target: MVVMVisibleTargetLike | ((visible: boolean) => void),
        model: M,
        property: K,
        predicate?: (value: MVVMDataFields<M>[K]) => boolean
    ): () => void {
        return this.watch(model, property, (value) => {
            const visible = predicate ? predicate(value) : Boolean(value);
            if (typeof target === "function") {
                target(visible);
                return;
            }
            if ("active" in target && !("visible" in target)) {
                target.active = visible;
            } else {
                target.visible = visible;
            }
        });
    }

    /**
     * 将模型字段单向绑定到按钮禁用状态（自动识别 Godot `target.disabled` 与 Cocos/Unity `target.interactable`）。
     * @param target 按钮对象或 `(disabled: boolean) => void` 回调。
     * @param model 数据模型实例。
     * @param property 字段名。
     * @param predicate 返回 `true` 时禁用按钮的谓词函数。
     * @returns 单条解绑函数。
     */
    public bindDisabled<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(
        target: MVVMDisabledTargetLike | ((disabled: boolean) => void),
        model: M,
        property: K,
        predicate: (value: MVVMDataFields<M>[K]) => boolean
    ): () => void {
        return this.watch(model, property, (value) => {
            const disabled = Boolean(predicate(value));
            if (typeof target === "function") {
                target(disabled);
                return;
            }
            if ("interactable" in target && !("disabled" in target)) {
                target.interactable = !disabled;
            } else {
                target.disabled = disabled;
            }
        });
    }

    /**
     * 释放全部已注册的视图绑定、附加句柄及模型上下文索引，清空后可在池化界面的下次打开时继续复用。
     */
    public dispose(): void {
        this._disposables.dispose();
        for (const model of this._models) {
            try {
                model.unSubscribeByContext(this._context);
            } catch {
                // Ignore if model was already destroyed.
            }
        }
        this._models.clear();
    }

    /**
     * `dispose()` 的语义别名。
     */
    public clear(): void {
        this.dispose();
    }
}
