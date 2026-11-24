import { FlFrameworkException } from "../framework/core/fl-framework-exception";

/**
 * 确保子类重写方法在执行期间调用了父类同名方法（兼容 ES2022 词法 `super` 解析与异常安全恢复）。
 * @param target 子类原型对象。
 * @param methodName 方法名。
 * @param descriptor 属性描述符。
 */
export function CheckSuperCall(
    target: Object,
    methodName: string,
    descriptor: PropertyDescriptor
): void {
    const originalMethod = descriptor?.value;
    if (typeof originalMethod !== "function") {
        return;
    }

    descriptor.value = function (...args: any[]) {
        const parentProto = Object.getPrototypeOf(target) as Record<string, any> | null;
        if (!parentProto || typeof parentProto[methodName] !== "function") {
            return originalMethod.apply(this, args);
        }

        const originalSuper = parentProto[methodName];
        const currentSelf = this;
        let isSuperCalled = false;

        parentProto[methodName] = function (...superArgs: any[]) {
            if (this === currentSelf) {
                isSuperCalled = true;
            }
            return originalSuper.apply(this, superArgs);
        };

        try {
            const result = originalMethod.apply(this, args);
            if (!isSuperCalled) {
                throw new FlFrameworkException(`super.${methodName}() must be called.`);
            }
            return result;
        } finally {
            parentProto[methodName] = originalSuper;
        }
    };
}
