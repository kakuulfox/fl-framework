import { FlFrameworkException } from "../framework/core/fl-framework-exception";

/*
 * @Author: Feeling
 * @Date: 2025-03-21 18:26:59
 * @LastEditTime: 2025-03-21 18:27:11
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\decorator\fl-decorator.ts
 * @Description:
 */

/**
 * Ensure a subclass method calls the parent implementation.
 * @param target Target object.
 * @param methodName Method name.
 * @param descriptor Property descriptor.
 */
export function CheckSuperCall(
    target: Object,
    methodName: string,
    descriptor: PropertyDescriptor
) {
    void target;
    const originalMethod = descriptor.value;
    descriptor.value = function (...args: any[]) {
        const superMethod = (Object.getPrototypeOf(Object.getPrototypeOf(this)) as any)[methodName];
        let isSuperCalled = false;

        const originalSuper = (this as any)[methodName];
        (this as any)[methodName] = (...superArgs: any[]) => {
            isSuperCalled = true;
            return superMethod.apply(this, superArgs);
        };

        const result = originalMethod.apply(this, args);

        if (!isSuperCalled) {
            throw new FlFrameworkException(`super.${methodName}() must be called.`);
        }

        (this as any)[methodName] = originalSuper;
        return result;
    };
}