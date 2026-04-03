/**
 * 错误收集器。
 * 用于在批量清理、销毁、回滚等流程中继续执行后续步骤，
 * 并在最后统一抛出首个错误。
 */
export class FLErrorCollector {
    private _error: unknown = null;

    /**
     * 获取当前已捕获的首个错误。
     * @returns 已捕获的错误；若不存在则返回空。
     */
    public get error(): unknown {
        return this._error;
    }

    /**
     * 捕获错误。
     * 仅记录第一个错误。
     * @param error 待捕获的错误。
     */
    public capture(error: unknown): void {
        this._error ??= error;
    }

    /**
     * 安全执行指定操作。
     * @param action 待执行操作。
     */
    public run(action: () => void): void {
        try {
            action();
        } catch (error) {
            this.capture(error);
        }
    }

    /**
     * 在存在错误时统一抛出。
     */
    public throwIfAny(): void {
        if (this._error != null) {
            throw this._error;
        }
    }
}
