/*
 * @Author: Feeling
 * @Date: 2025-03-21 18:26:59
 * @LastEditTime: 2025-03-21 18:27:11
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\decorator\fl-decorator.ts
 * @Description: 
 */

/**
 * 检查子类是否调用了父类的方法。
 * @param target 目标对象。
 * @param methodName 方法名称。
 * @param descriptor 属性描述符。
 */
export function CheckSuperCall(
    target: Object,
    methodName: string,
    descriptor: PropertyDescriptor
) {
    const originalMethod = descriptor.value;
    descriptor.value = function (...args: any[]) {
        const superMethod = (Object.getPrototypeOf(Object.getPrototypeOf(this)) as any)[methodName];
        let isSuperCalled = false;

        // 临时替换 super 方法以检测调用
        const originalSuper = (this as any)[methodName];
        (this as any)[methodName] = (...args: any[]) => {
            isSuperCalled = true;
            return superMethod.apply(this, args);
        };

        // 执行子类方法
        const result = originalMethod.apply(this, args);

        if (!isSuperCalled) {
            throw new Error(`必须调用 super.${methodName}()`);
        }

        // 还原原始方法
        (this as any)[methodName] = originalSuper;
        return result;
    };
}