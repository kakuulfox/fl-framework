import './text-encoding-shim';
import * as protobufjs from './protobufjs';

class FCEventHandler {
    // 改用 Set 存储处理器
    handlers = new Set();
    // 订阅事件（自动去重）
    subscribe(handler) {
        this.handlers.add(handler);
        return () => this.unsubscribe(handler);
    }
    // 取消订阅（更高效）
    unsubscribe(handler) {
        this.handlers.delete(handler);
    }
    clear() {
        this.handlers.clear();
    }
    // 触发事件（保持顺序）
    fire(sender, args) {
        // 复制 Set 避免遍历时修改
        const handlersCopy = new Set(this.handlers);
        handlersCopy.forEach(handler => handler(sender, args));
    }
    get isEmpty() {
        return this.handlers.size === 0;
    }
    get length() {
        return this.handlers.size;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-19 17:58:33
 * @LastEditTime: 2025-03-19 18:01:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\identifiable .ts
 * @Description: 唯一type类型标识，替代c# Type.getHash
 */
// 基类定义
class Identifiable {
    // 静态符号存储
    static _typeSymbols = new WeakMap();
    // 获取类标识符（类方法）
    static get typeId() {
        if (!this._typeSymbols.has(this)) {
            this._typeSymbols.set(this, Symbol(this.name));
        }
        return this._typeSymbols.get(this);
    }
    // 实例访问类标识符
    get typeId() {
        return this.constructor.typeId;
    }
}

class ConsoleFLLogger {
    buildLogArgs(message, ...optionalParams) {
        const prefix = `[${new Date().toISOString()}]`;
        if (typeof message === "string") {
            return [`${prefix} ${message}`, ...optionalParams];
        }
        if (message === undefined) {
            return [prefix, ...optionalParams];
        }
        return [prefix, message, ...optionalParams];
    }
    debug(message, ...optionalParams) {
        const logger = console;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.debug) {
            logger.debug(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }
    info(message, ...optionalParams) {
        const logger = console;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.info) {
            logger.info(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }
    warn(message, ...optionalParams) {
        const logger = console;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.warn) {
            logger.warn(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }
    error(message, ...optionalParams) {
        const logger = console;
        const args = this.buildLogArgs(message, ...optionalParams);
        if (logger?.error) {
            logger.error(...args);
            return;
        }
        if (logger?.log) {
            logger.log(...args);
        }
    }
    group(label, ...optionalParams) {
        const logger = console;
        const args = this.buildLogArgs(label, ...optionalParams);
        if (logger?.group) {
            logger.group(...args);
            return;
        }
        this.info(label, ...optionalParams);
    }
    groupEnd() {
        const logger = console;
        if (logger?.groupEnd) {
            logger.groupEnd();
        }
    }
}
/**
 * 框架日志门面。
 * 默认使用控制台输出，可在启动阶段替换为业务侧实现。
 */
class FLLogger {
    static _logger = new ConsoleFLLogger();
    /**
     * 获取当前日志实现。
     */
    static get logger() {
        return this._logger;
    }
    /**
     * 设置日志实现。传入空值时回退到默认控制台实现。
     * @param logger 日志实现实例。
     */
    static setLogger(logger) {
        this._logger = logger ?? new ConsoleFLLogger();
    }
    /**
     * 输出调试日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static debug(message, ...optionalParams) {
        this._logger.debug(message, ...optionalParams);
    }
    /**
     * 输出信息日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static info(message, ...optionalParams) {
        this._logger.info(message, ...optionalParams);
    }
    /**
     * 输出警告日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static warn(message, ...optionalParams) {
        this._logger.warn(message, ...optionalParams);
    }
    /**
     * 输出错误日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static error(message, ...optionalParams) {
        this._logger.error(message, ...optionalParams);
    }
    /**
     * 开始一个日志分组。
     * @param label 分组标题。
     * @param optionalParams 附加参数。
     */
    static group(label, ...optionalParams) {
        this._logger.group(label, ...optionalParams);
    }
    /**
     * 结束当前日志分组。
     */
    static groupEnd() {
        this._logger.groupEnd();
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:07:16
 * @LastEditTime: 2025-10-27 10:12:02
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\queue.ts
 * @Description:
 */
class Queue {
    // 入队栈（用于接收新元素）
    inputStack = [];
    // 出队栈（用于提供队列顺序）
    outputStack = [];
    constructor(...initialItems) {
        initialItems.forEach(item => this.enqueue(item));
    }
    /**
     * 入队操作（时间复杂度 O(1)）
     * @param item
     */
    enqueue(item) {
        this.inputStack.push(item);
    }
    /**
     * 出队操作（均摊时间复杂度 O(1)）
     * @returns
     */
    dequeue() {
        this.prepareOutputStack();
        return this.outputStack.pop();
    }
    /**
     * 查看队首元素（均摊时间复杂度 O(1)）
     * @returns
     */
    peek() {
        this.prepareOutputStack();
        return this.outputStack[this.outputStack.length - 1];
    }
    /**
     * 检查队列是否包含指定元素
     * 优化版本：避免重复搜索
     */
    contains(item) {
        // 先检查输出栈
        for (let i = this.outputStack.length - 1; i >= 0; i--) {
            if (this.outputStack[i] === item) {
                return true;
            }
        }
        // 再检查输入栈
        for (let i = 0; i < this.inputStack.length; i++) {
            if (this.inputStack[i] === item) {
                return true;
            }
        }
        return false;
    }
    // 判断队列是否为空
    isEmpty() {
        return this.inputStack.length === 0 && this.outputStack.length === 0;
    }
    // 获取队列元素总数
    get size() {
        return this.inputStack.length + this.outputStack.length;
    }
    // 清空队列
    clear() {
        this.inputStack = [];
        this.outputStack = [];
    }
    /**
    * 实现迭代器接口，支持 for...of 循环
    */
    [Symbol.iterator]() {
        // 创建一个包含所有元素的临时数组
        const elements = [];
        const tempQueue = new Queue();
        // 将元素移到临时数组和临时队列
        while (!this.isEmpty()) {
            const item = this.dequeue();
            elements.push(item);
            tempQueue.enqueue(item);
        }
        // 将元素移回原队列
        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue());
        }
        // 返回迭代器
        let index = 0;
        return {
            next: () => {
                if (index < elements.length) {
                    return { value: elements[index++], done: false };
                }
                else {
                    return { value: undefined, done: true };
                }
            }
        };
    }
    // 打印队列内容（调试用）
    print() {
        const combined = [...this.outputStack].reverse().concat(this.inputStack);
        FLLogger.info(combined.toString());
    }
    // 私有方法：当输出栈为空时转移元素
    prepareOutputStack() {
        if (this.outputStack.length === 0) {
            while (this.inputStack.length > 0) {
                this.outputStack.push(this.inputStack.pop());
            }
        }
    }
    /**
     * 遍历队列中的所有元素（不改变队列结构）
     * @param callback 对每个元素执行的回调函数
     */
    forEach(callback) {
        const tempQueue = new Queue();
        let index = 0;
        // 遍历并重新入队
        while (!this.isEmpty()) {
            const item = this.dequeue();
            callback(item, index++);
            tempQueue.enqueue(item);
        }
        // 将元素移回原队列
        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue());
        }
    }
    /**
     * 将队列转换为数组（不改变队列结构）
     * @returns 队列元素组成的数组
     */
    toArray() {
        const result = [];
        this.forEach(item => result.push(item));
        return result;
    }
    /**
     * 映射队列中的元素到新数组（不改变队列结构）
     * @param callback 映射函数
     * @returns 映射后的新数组
     */
    map(callback) {
        const result = [];
        let index = 0;
        const tempQueue = new Queue();
        while (!this.isEmpty()) {
            const item = this.dequeue();
            result.push(callback(item, index++));
            tempQueue.enqueue(item);
        }
        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue());
        }
        return result;
    }
    /**
     * 过滤队列中的元素（不改变队列结构）
     * @param predicate 过滤条件函数
     * @returns 过滤后的新队列
     */
    filter(predicate) {
        const result = new Queue();
        const tempQueue = new Queue();
        let index = 0;
        while (!this.isEmpty()) {
            const item = this.dequeue();
            tempQueue.enqueue(item);
            if (predicate(item, index++)) {
                result.enqueue(item);
            }
        }
        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue());
        }
        return result;
    }
    /**
     * 批量入队操作
     * @param items 要入队的元素数组
     */
    batchEnqueue(items) {
        for (const item of items) {
            this.enqueue(item);
        }
    }
    /**
     * 批量出队操作
     * @param count 要出队的元素数量
     * @returns 出队的元素数组
     */
    batchDequeue(count) {
        const result = [];
        const actualCount = Math.min(count, this.size);
        for (let i = 0; i < actualCount; i++) {
            result.push(this.dequeue());
        }
        return result;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-18 17:56:08
 * @LastEditTime: 2025-03-18 17:56:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\fl-framework-exception.ts
 * @Description: 游戏框架异常类。
 */
class FlFrameworkException extends Error {
}

/*
 * @Author: Feeling
 * @Date: 2025-03-13 23:28:25
 * @LastEditTime: 2025-07-23 17:22:27
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\reference-pool\reference-collection.ts
 * @Description:
 */
// ReferenceCollection 类
class ReferenceCollection {
    _referenceQueue;
    _referenceType;
    _usingReferenceCount;
    _acquireReferenceCount;
    _releaseReferenceCount;
    _addReferenceCount;
    _removeReferenceCount;
    constructor(referenceType) {
        this._referenceQueue = new Queue();
        this._referenceType = referenceType;
        this._usingReferenceCount = 0;
        this._acquireReferenceCount = 0;
        this._releaseReferenceCount = 0;
        this._addReferenceCount = 0;
        this._removeReferenceCount = 0;
    }
    get usingReferenceCount() {
        return this._usingReferenceCount;
    }
    get acquireReferenceCount() {
        return this._acquireReferenceCount;
    }
    get releaseReferenceCount() {
        return this._releaseReferenceCount;
    }
    get addReferenceCount() {
        return this._addReferenceCount;
    }
    get removeReferenceCount() {
        return this._removeReferenceCount;
    }
    get size() {
        return this._referenceQueue.size;
    }
    get referenceType() {
        return this._referenceType;
    }
    acquire(type) {
        if (type && type != this._referenceType) {
            throw new FlFrameworkException("Invalid reference type.");
        }
        else if (!type && !this._referenceType) {
            throw new FlFrameworkException("Reference type is invalid.");
        }
        if (!type) {
            type = this._referenceType;
        }
        this._usingReferenceCount++;
        this._acquireReferenceCount++;
        if (this._referenceQueue.size > 0) {
            let reference = this._referenceQueue.dequeue();
            reference.reuse?.();
            return reference;
        }
        this._addReferenceCount++;
        return new type();
    }
    release(reference, enableStrictCheck) {
        let releaseError = null;
        if (reference) {
            try {
                reference.clear();
            }
            catch (error) {
                releaseError = error;
            }
        }
        if (this._referenceQueue) {
            if (this._referenceQueue.contains(reference)) {
                if (enableStrictCheck) {
                    throw new FlFrameworkException("The reference has been repeat released.");
                }
                return;
            }
            this._referenceQueue.enqueue(reference);
        }
        this._releaseReferenceCount++;
        this._usingReferenceCount--;
        if (releaseError != null) {
            throw releaseError;
        }
    }
    add(count, type) {
        if (type && type != this._referenceType) {
            throw new FlFrameworkException("Invalid reference type.");
        }
        else if (!type && !this._referenceType) {
            throw new FlFrameworkException("Reference type is invalid.");
        }
        if (!type) {
            type = this._referenceType;
        }
        this._addReferenceCount += count;
        while (count--) {
            this._referenceQueue.enqueue(new type());
        }
    }
    remove(count) {
        if (count > this._referenceQueue.size) {
            count = this._referenceQueue.size;
        }
        this._removeReferenceCount += count;
        while (count--) {
            if (this._referenceQueue.size > 0) {
                this._referenceQueue.dequeue();
            }
        }
    }
    removeAll() {
        this._removeReferenceCount += this._referenceQueue.size;
        this._referenceQueue.clear();
    }
}

class ReferencePoolInfo {
    /**引用池类类型 */
    referenceType;
    /**未使用的引用数量 */
    unusedReferenceCount;
    /**正在使用的引用数量 */
    usingReferenceCount;
    /**获取引用数量 */
    acquireReferenceCount;
    /**释放引用数量 */
    releaseReferenceCount;
    /**添加引用数量 */
    addReferenceCount;
    /**移除引用数量 */
    removeReferenceCount;
    /**
     *
     * @param referenceType 引用池类类型
     * @param unusedReferenceCount 未使用的引用数量
     * @param usingReferenceCount 正在使用的引用数量
     * @param acquireReferenceCount 获取引用数量
     * @param releaseReferenceCount 释放引用数量
     * @param addReferenceCount 添加引用数量
     * @param removeReferenceCount 移除引用数量
     */
    constructor(referenceType, unusedReferenceCount, usingReferenceCount, acquireReferenceCount, releaseReferenceCount, addReferenceCount, removeReferenceCount) {
        this.referenceType = referenceType;
        this.unusedReferenceCount = unusedReferenceCount;
        this.usingReferenceCount = usingReferenceCount;
        this.acquireReferenceCount = acquireReferenceCount;
        this.releaseReferenceCount = releaseReferenceCount;
        this.addReferenceCount = addReferenceCount;
        this.removeReferenceCount = removeReferenceCount;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-13 23:22:42
 * @LastEditTime: 2025-03-31 17:28:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\reference-pool\reference-pool.ts
 * @Description: 引用池
 */
class ReferencePool {
    static _referenceMap = new Map();
    /**开启严格检测，重复回收引用将会抛出异常 */
    static _enableStrictCheck = false;
    static get enableStrictCheck() {
        return this._enableStrictCheck;
    }
    static set enableStrictCheck(value) {
        this._enableStrictCheck = value;
    }
    /**
     * 获取引用池的数量
     */
    static get size() {
        return this._referenceMap.size;
    }
    /**
     * 获取所有引用池的信息
     */
    static getAllReferencePoolInfos(results) {
        let index = 0;
        results = results || [];
        // results.length = this._referenceMap.size;
        this._referenceMap.forEach((value, key) => {
            results[index++] = new ReferencePoolInfo(key, value.size, value.usingReferenceCount, value.acquireReferenceCount, value.releaseReferenceCount, value.addReferenceCount, value.removeReferenceCount);
        });
        return results;
    }
    /**
     * 清空所有引用池
     */
    static clearAll() {
        this._referenceMap.forEach((value, key) => {
            value.removeAll();
        });
        this._referenceMap.clear();
    }
    /**
     * 从引用池获取引用。
     * @param type 引用类型
     */
    static acquire(type) {
        return this.getReferenceCollection(type).acquire(type);
    }
    /**
     * 释放引用。
     * @param reference 引用
     */
    static release(reference) {
        if (!reference) {
            throw new FlFrameworkException("Reference is invalid.");
        }
        const type = reference.constructor;
        this.getReferenceCollection(type).release(reference, this.enableStrictCheck);
    }
    /**
     * 添加引用。
     * @param count 添加数量
     * @param type 引用类型
     */
    static add(type, count) {
        this.internalCheckReferenceType(type);
        this.getReferenceCollection(type).add(count, type);
    }
    /**
     * 移除引用。
     * @param count 移除数量
     * @param type 引用类型
     */
    static remove(type, count) {
        this.internalCheckReferenceType(type);
        this.getReferenceCollection(type).remove(count);
    }
    /**
     * 移除所有引用。
     * @param type 引用类型
     */
    static removeAll(type) {
        if (type) {
            this.internalCheckReferenceType(type);
        }
        this.getReferenceCollection(type).removeAll();
    }
    /**
     * 检查引用类型。
     * @param type 引用类型
     */
    static internalCheckReferenceType(type) {
        if (!this._enableStrictCheck) {
            return;
        }
        if (!type) {
            throw new FlFrameworkException("ReferenceType is invalid.");
        }
        // 检查 type 是否为函数（构造函数）
        if (typeof type !== 'function') {
            throw new FlFrameworkException("ReferenceType is not a valid constructor function.");
        }
    }
    /**
     * 获取引用池
     * @param type 引用类型
     */
    static getReferenceCollection(type) {
        if (!type) {
            throw new FlFrameworkException("ReferenceType is invalid.");
        }
        let referenceCollection = this._referenceMap.get(type);
        if (!referenceCollection) {
            referenceCollection = new ReferenceCollection(type);
            this._referenceMap.set(type, referenceCollection);
        }
        return this._referenceMap.get(type);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-18 18:25:53
 * @LastEditTime: 2025-07-23 21:34:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\linked-list.ts
 * @Description:
 */
/**
 * 链表节点类（类似 C# 的 LinkedListNode<T>）
 */
class LinkedListNode {
    value;
    list = null;
    next = null;
    prev = null;
    constructor(value) {
        this.value = value;
    }
}
/**
 * 链表实现（类似 C# 的 LinkedList<T>）
 */
class LinkedList {
    _head = null;
    _tail = null;
    _count = 0;
    // 类似 C# 的 First 属性
    get first() {
        return this._head;
    }
    // 类似 C# 的 Last 属性
    get last() {
        return this._tail;
    }
    // 类似 C# 的 Count 属性
    get count() {
        return this._count;
    }
    /**
     * 在链表头部添加节点 O(1)
     */
    addFirst(value) {
        if (value instanceof LinkedListNode) {
            return this.insertNodeBefore(this._tail, value);
        }
        else {
            return this._addValueBefore(this._tail, value);
        }
    }
    /**
     * 在链表尾部添加节点 O(1)
     */
    addLast(value) {
        if (value instanceof LinkedListNode) {
            return this.insertNodeAfter(this._tail, value);
        }
        else {
            return this._addValueAfter(this._tail, value);
        }
    }
    /**
     * 在指定节点前添加新节点 O(1)
     */
    addBefore(node, value) {
        this._validateNode(node);
        if (value instanceof LinkedListNode) {
            return this.insertNodeBefore(node, value);
        }
        else {
            return this._addValueBefore(node, value);
        }
    }
    /**
     * 在指定节点后添加新节点 O(1)
     */
    addAfter(node, value) {
        this._validateNode(node);
        if (value instanceof LinkedListNode) {
            return this.insertNodeAfter(node, value);
        }
        else {
            return this._addValueAfter(node, value);
        }
    }
    /**
     * 查找指定值节点 O(n)
     */
    find(value) {
        let current = this._head;
        while (current) {
            if (current.value === value)
                return current;
            current = current.next;
        }
        return null;
    }
    /**
     * 删除指定节点 O(1)
     */
    remove(node) {
        this._validateNode(node);
        if (node.prev)
            node.prev.next = node.next;
        else
            this._head = node.next;
        if (node.next)
            node.next.prev = node.prev;
        else
            this._tail = node.prev;
        node.list = null;
        this._count--;
        return true;
    }
    /**
     * 删除第一个匹配值 O(n)
     */
    removeValue(value) {
        const node = this.find(value);
        return node ? this.remove(node) : false;
    }
    /**
     * 清空链表 O(1)
     */
    clear() {
        let current = this._head;
        while (current) {
            const next = current.next;
            current.prev = null;
            current.next = null;
            current.list = null;
            current = next;
        }
        this._head = null;
        this._tail = null;
        this._count = 0;
    }
    /**
     * 实现迭代器
     */
    *[Symbol.iterator]() {
        let current = this._head;
        while (current) {
            yield current.value;
            current = current.next;
        }
    }
    /**
     * 节点遍历（类似 C# 的 EnumerateNodes）
     */
    *nodes() {
        let current = this._head;
        while (current) {
            yield current;
            current = current.next;
        }
    }
    /**
   * 类似 C# 的 foreach 遍历（新增方法）
   * @param callback 接收三个参数：当前值、当前节点、链表实例
   */
    forEach(callback) {
        let current = this._head;
        while (current) {
            callback(current.value, current, this);
            current = current.next;
        }
    }
    insertNodeBefore(nextNode, newNode) {
        if (newNode.list !== null) {
            throw new FlFrameworkException("Node already belongs to a list");
        }
        newNode.list = this;
        if (!nextNode) {
            // 空链表
            this._head = this._tail = newNode;
        }
        else {
            newNode.next = nextNode;
            newNode.prev = nextNode.prev;
            nextNode.prev = newNode;
            if (newNode.prev) {
                newNode.prev.next = newNode;
            }
            else {
                this._head = newNode;
            }
        }
        this._count++;
        return newNode;
    }
    insertNodeAfter(prevNode, newNode) {
        if (newNode.list !== null) {
            throw new FlFrameworkException("Node already belongs to a list");
        }
        newNode.list = this;
        if (!prevNode) {
            // 空链表
            this._head = this._tail = newNode;
        }
        else {
            newNode.prev = prevNode;
            newNode.next = prevNode.next;
            prevNode.next = newNode;
            if (newNode.next) {
                newNode.next.prev = newNode;
            }
            else {
                this._tail = newNode;
            }
        }
        this._count++;
        return newNode;
    }
    // 私有方法：添加节点到指定位置前
    _addValueBefore(nextNode, value) {
        const newNode = new LinkedListNode(value);
        newNode.list = this;
        if (!nextNode) { // 空链表情况
            this._head = this._tail = newNode;
        }
        else {
            newNode.next = nextNode;
            newNode.prev = nextNode.prev;
            nextNode.prev = newNode;
            if (newNode.prev) {
                newNode.prev.next = newNode;
            }
            else {
                this._head = newNode;
            }
        }
        this._count++;
        return newNode;
    }
    // 私有方法：添加节点到指定位置后
    _addValueAfter(prevNode, value) {
        const newNode = new LinkedListNode(value);
        newNode.list = this;
        if (!prevNode) { // 空链表情况
            this._head = this._tail = newNode;
        }
        else {
            newNode.prev = prevNode;
            newNode.next = prevNode.next;
            prevNode.next = newNode;
            if (newNode.next) {
                newNode.next.prev = newNode;
            }
            else {
                this._tail = newNode;
            }
        }
        this._count++;
        return newNode;
    }
    // 验证节点有效性
    _validateNode(node) {
        if (node.list && node.list !== this) {
            throw new FlFrameworkException("Node does not belong to this list");
        }
    }
    /**
  * 判断是否包含指定值（类似 C# 的 Contains）
  * 时间复杂度 O(n)
  */
    contains(value) {
        return this.find(value) !== null;
    }
    /**
    * 查找所有匹配值的节点（类似 LINQ 的 Where）
    * 时间复杂度 O(n)
    */
    findAll(predicate) {
        const results = [];
        let current = this._head;
        while (current) {
            if (predicate(current.value)) {
                results.push(current);
            }
            current = current.next;
        }
        return results;
    }
    /**
     * 将链表转为数组（类似 LINQ 的 ToArray）
     * 时间复杂度 O(n)
     */
    toArray() {
        return [...this];
    }
    /**
     * 查找最后一个匹配项（类似 C# 的 FindLast）
     * 时间复杂度 O(n)
     */
    findLast(value) {
        let current = this._tail;
        while (current) {
            if (current.value === value)
                return current;
            current = current.prev;
        }
        return null;
    }
    /**
   * 类似 C# 的 CopyTo 方法
   * @param array 目标数组
   * @param arrayIndex 起始索引
   * @throws {Error} 当遇到以下情况时抛出异常：
   * - 目标数组为 null
   * - 起始索引小于 0
   * - 目标数组剩余空间不足
   */
    copyTo(array, arrayIndex) {
        // 参数校验
        if (!array)
            throw new FlFrameworkException("目标数组不能为 null");
        if (arrayIndex < 0)
            throw new FlFrameworkException("起始索引不能小于 0");
        if (array.length - arrayIndex < this.count) {
            throw new FlFrameworkException("目标数组剩余空间不足");
        }
        // 优化：直接使用迭代器复制
        let index = arrayIndex;
        let current = this._head;
        while (current) {
            array[index++] = current.value;
            current = current.next;
        }
    }
    /**
     * 增强版 CopyTo（支持自定义转换）
     * @param converter 元素转换函数
     */
    copyToWith(array, arrayIndex, converter) {
        if (!array)
            throw new FlFrameworkException("目标数组不能为 null");
        if (arrayIndex < 0)
            throw new FlFrameworkException("起始索引不能小于 0");
        if (array.length - arrayIndex < this.count) {
            throw new FlFrameworkException("目标数组剩余空间不足");
        }
        let index = arrayIndex;
        let current = this._head;
        while (current) {
            array[index++] = converter(current.value);
            current = current.next;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-18 20:25:34
 * @LastEditTime: 2025-03-19 18:31:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\core\fl-framework-linkedlist.ts
 * @Description: 游戏框架链表类。
 */
class FLFrameworkLinkedList {
    _linkedList;
    _cachedNodes;
    constructor() {
        this._linkedList = new LinkedList();
        this._cachedNodes = new Queue();
    }
    /**
     * 链表长度。
     */
    get count() {
        return this._linkedList.count;
    }
    /**
     * 缓存的节点数量。
     */
    get cacheNodeCount() {
        return this._cachedNodes.size;
    }
    /**
     * 获取链表第一个节点。
     */
    get first() {
        return this._linkedList.first;
    }
    /**
     * 获取链表最后一个节点。
     */
    get last() {
        return this._linkedList.last;
    }
    /**
     * 链表是否只读。
     */
    get isReadOnly() {
        return false;
    }
    /**
     * 添加节点到链表末尾。
     * @param value 节点值。
     */
    addAfter(node, value) {
        if (value instanceof LinkedListNode) {
            this._linkedList.addAfter(node, value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addAfter(node, newNode);
        return newNode;
    }
    /**
     * 添加节点到链表头部。
     * @param value 节点值。
     */
    addBefore(node, value) {
        if (value instanceof LinkedListNode) {
            this._linkedList.addBefore(node, value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addBefore(node, newNode);
        return newNode;
    }
    addFirst(value) {
        if (value instanceof LinkedListNode) {
            this._linkedList.addFirst(value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addFirst(newNode);
        return newNode;
    }
    addLast(value) {
        if (value instanceof LinkedListNode) {
            this._linkedList.addLast(value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addLast(newNode);
        return newNode;
    }
    clear() {
        let current = this._linkedList.first;
        while (current) {
            this.releaseNode(current);
            const next = current.next;
            current = next;
        }
        this._linkedList.clear();
    }
    clearCacheNodes() {
        this._cachedNodes.clear();
    }
    contains(value) {
        return this._linkedList.contains(value);
    }
    copyTo(array, index) {
        this._linkedList.copyTo(array, index);
    }
    find(value) {
        return this._linkedList.find(value);
    }
    findLast(value) {
        return this._linkedList.findLast(value);
    }
    remove(node) {
        if (node instanceof LinkedListNode) {
            return this._linkedList.remove(node);
        }
        let value = this._linkedList.find(node);
        if (value) {
            this._linkedList.remove(value);
            this.releaseNode(value);
            return true;
        }
        return false;
    }
    removeFirst() {
        const node = this._linkedList.first;
        if (node) {
            this._linkedList.remove(node);
            this.releaseNode(node);
        }
        return node;
    }
    removeLast() {
        const node = this._linkedList.last;
        if (node) {
            this._linkedList.remove(node);
            this.releaseNode(node);
        }
        return node;
    }
    getEnumerator() {
        return this._linkedList[Symbol.iterator]();
    }
    acquireNode(value) {
        if (this._cachedNodes.size > 0) {
            const cachedNode = this._cachedNodes.dequeue();
            cachedNode.value = value;
            return cachedNode;
        }
        return new LinkedListNode(value);
    }
    releaseNode(node) {
        if (node instanceof LinkedListNode) {
            this._cachedNodes.enqueue(node);
            return;
        }
        this._cachedNodes.enqueue(node);
    }
    add(value) {
        if (value instanceof LinkedListNode) {
            this._linkedList.addLast(value);
            return;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addLast(newNode);
    }
    [Symbol.iterator]() {
        return this._linkedList[Symbol.iterator]();
    }
}

/**
 * 错误收集器。
 * 用于在批量清理、销毁、回滚等流程中继续执行后续步骤，
 * 并在最后统一抛出首个错误。
 */
class FLErrorCollector {
    _error = null;
    /**
     * 获取当前已捕获的首个错误。
     * @returns 已捕获的错误；若不存在则返回空。
     */
    get error() {
        return this._error;
    }
    /**
     * 捕获错误。
     * 仅记录第一个错误。
     * @param error 待捕获的错误。
     */
    capture(error) {
        this._error ??= error;
    }
    /**
     * 安全执行指定操作。
     * @param action 待执行操作。
     */
    run(action) {
        try {
            action();
        }
        catch (error) {
            this.capture(error);
        }
    }
    /**
     * 在存在错误时统一抛出。
     */
    throwIfAny() {
        if (this._error != null) {
            throw this._error;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-18 18:02:51
 * @LastEditTime: 2026-04-01 17:40:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\base\framework\fl-framework-module.ts
 * @Description: 游戏框架模块抽象基类。
 */
class FLFrameworkModule {
    /**
     * 模块优先级。
     */
    _priority = 0;
    get priority() {
        return this._priority;
    }
    set priority(value) {
        this._priority = value;
    }
    /**
     * 模块初始化。
     */
    init() {
    }
    /**
     * 模块销毁。
     */
    destroy() {
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-04-22 11:47:57
 * @LastEditTime: 2026-04-07 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\base\fl-framework-launch.ts
 * @Description:
 */
class FLFrameworkLaunch {
    static _frameworkModuleList = new FLFrameworkLinkedList();
    /**
     * 轮询所有框架模块。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒。
     */
    static update(elapseSeconds, realElapseSeconds) {
        let updateError = null;
        for (const module of this._frameworkModuleList) {
            try {
                module.update(elapseSeconds, realElapseSeconds);
            }
            catch (error) {
                updateError ??= error;
            }
        }
        if (updateError != null) {
            throw updateError;
        }
    }
    /**
     * 关闭框架并销毁全部已创建模块。
     */
    static shutdown() {
        let shutdownError = null;
        for (let current = this._frameworkModuleList.last; current != null; current = current.prev) {
            try {
                current.value.destroy();
            }
            catch (error) {
                shutdownError ??= error;
            }
        }
        this._frameworkModuleList.clear();
        ReferencePool.clearAll();
        // TODO: 后续如需统一注销日志系统，可在这里补充关闭流程。
        if (shutdownError != null) {
            throw shutdownError;
        }
    }
    /**
     * 获取指定类型的框架模块。
     * 若尚未创建，则会自动创建并初始化。
     * @param type 模块构造函数。
     * @returns 对应模块实例。
     */
    static getModule(type) {
        for (const module of this._frameworkModuleList) {
            if (module instanceof type) {
                return module;
            }
        }
        return this.createModule(type);
    }
    /**
     * 创建并初始化指定类型的框架模块。
     * 初始化失败时会回滚已插入的模块节点，避免残留半初始化状态。
     * @param type 模块构造函数。
     * @returns 已成功初始化的模块实例。
     */
    static createModule(type) {
        const module = new type();
        if (!module) {
            throw new FlFrameworkException(`cannot create module ${type}`);
        }
        if (!(module instanceof FLFrameworkModule)) {
            throw new FlFrameworkException(`${type} is not a subclass of FLFrameworkModule`);
        }
        let current = this._frameworkModuleList.first;
        while (current) {
            if (module.priority > current.value.priority) {
                break;
            }
            current = current.next;
        }
        if (current) {
            this._frameworkModuleList.addBefore(current, module);
        }
        else {
            this._frameworkModuleList.addLast(module);
        }
        try {
            module.init();
            return module;
        }
        catch (error) {
            const rollbackCollector = new FLErrorCollector();
            this._frameworkModuleList.remove(module);
            rollbackCollector.capture(error);
            rollbackCollector.run(() => module.destroy());
            rollbackCollector.throwIfAny();
            throw error;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-04-29 10:59:13
 * @LastEditTime: 2025-04-29 11:02:02
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\singleton\fl-singleton.ts
 * @Description:
*/
class FLSingleton {
    static _instance = undefined;
    static _instanceMap = new Map();
    static Instance(c, ...data) {
        let instance = this._instanceMap.get(c);
        if (instance === undefined) {
            instance = new c(...data);
            this._instanceMap.set(c, instance);
        }
        this._instance = instance;
        return instance;
    }
    static getInstance(c) {
        if (c) {
            return this._instanceMap.get(c);
        }
        return this._instance;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-05-06 14:06:12
 * @LastEditTime: 2025-12-02 09:38:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-queue.ts
 * @Description: 增强版异步任务队列，支持嵌套队列、顺序与并行执行、超时、重试、优先级与取消控制。
*/
/**
 * 任务队列执行模式。
 */
var FLAsyncTaskExecuteMode;
(function (FLAsyncTaskExecuteMode) {
    /**
     * 顺序执行。
    */
    FLAsyncTaskExecuteMode[FLAsyncTaskExecuteMode["SEQUENCE"] = 0] = "SEQUENCE";
    /**
     * 并行执行。
    */
    FLAsyncTaskExecuteMode[FLAsyncTaskExecuteMode["PARALLEL"] = 1] = "PARALLEL";
})(FLAsyncTaskExecuteMode || (FLAsyncTaskExecuteMode = {}));
class FLAsyncTaskData {
    _name;
    _runner;
    _weight;
    _delay = 0;
    _inputData;
    _outputData;
    _error = null;
    _timeout = 0; // 超时时间，单位为秒，0 表示不超时
    _retryCount = 0; // 重试次数
    _retryDelay = 1; // 重试间隔，单位为秒
    _priority = 0; // 任务优先级，数字越大优先级越高
    set delay(delay) { this._delay = delay; }
    get delay() { return this._delay; }
    /**
     * 设置任务超时时间。
     * 单位为秒，`0` 表示不设置超时。
     * @param timeout 超时时长。
     */
    set timeout(timeout) { this._timeout = timeout; }
    /**
     * 获取任务超时时间。
     */
    get timeout() { return this._timeout; }
    /**
     * 设置任务重试次数。
     * @param count 重试次数。
     */
    set retryCount(count) { this._retryCount = count; }
    /**
     * 获取任务重试次数。
     */
    get retryCount() { return this._retryCount; }
    /**
     * 设置任务重试间隔。
     * @param delay 间隔秒数。
     */
    set retryDelay(delay) { this._retryDelay = delay; }
    /**
     * 获取任务重试间隔。
     */
    get retryDelay() { return this._retryDelay; }
    /**
     * 设置任务优先级。
     * @param priority 优先级数值，越大越优先。
     */
    set priority(priority) { this._priority = priority; }
    /**
     * 获取任务优先级。
     */
    get priority() { return this._priority; }
    /**
     * 获取任务名称。
    */
    get name() { return this._name; }
    /**
     * 获取任务执行函数。
    */
    get runner() { return this._runner; }
    /**
     * 获取任务权重。
    */
    get weight() { return this._weight; }
    /**
     * 获取任务输入数据。
    */
    get inputData() { return this._inputData; }
    set inputData(data) { this._inputData = data; }
    /**
     * 获取任务输出数据。
    */
    get outputData() { return this._outputData; }
    set outputData(data) { this._outputData = data; }
    /**
     * 获取任务执行过程中的错误信息。
    */
    get error() { return this._error; }
    set error(err) { this._error = err; }
    constructor(name, runner, weight) {
        this._name = name;
        this._runner = runner;
        this._weight = weight;
    }
    static create(name, runner, weight) {
        const taskData = ReferencePool.acquire(FLAsyncTaskData);
        taskData._name = name;
        taskData._runner = runner;
        taskData._weight = weight;
        taskData._delay = 0;
        taskData._timeout = 0;
        taskData._retryCount = 0;
        taskData._retryDelay = 1;
        taskData._priority = 0;
        taskData._error = null;
        return taskData;
    }
    /**
     * 框架内部使用的父级取消令牌。
     */
    _parentCancellationToken = null;
    /**
     * 框架内部使用的子队列注册回调。
     */
    _registerChildQueueCallback = null;
    /**
     * 获取父级取消令牌，仅供内部使用。
     */
    get _internalParentCancellationToken() {
        return this._parentCancellationToken;
    }
    set _internalParentCancellationToken(token) {
        this._parentCancellationToken = token;
    }
    /**
     * 设置子队列注册回调，仅供内部使用。
     */
    set _internalRegisterChildQueueCallback(callback) {
        this._registerChildQueueCallback = callback;
    }
    /**
     * 注册子队列，供任务内部使用。
     */
    registerChildQueue(queue) {
        if (this._registerChildQueueCallback) {
            this._registerChildQueueCallback(queue);
        }
    }
    /**
     * 清理内部状态。
     */
    clear() {
        this._name = null;
        this._runner = null;
        this._weight = 0;
        this._delay = 0;
        this._timeout = 0;
        this._retryCount = 0;
        this._retryDelay = 1;
        this._priority = 0;
        this._inputData = null;
        this._outputData = null;
        this._error = null;
        this._parentCancellationToken = null;
        this._registerChildQueueCallback = null;
    }
}
/**
 * 信号量。
 * 用于控制并发数量。
 */
class Semaphore {
    _count;
    _maxCount;
    _waiting = [];
    constructor(maxCount) {
        if (maxCount <= 0) {
            throw new FlFrameworkException("Semaphore maxCount must be greater than 0");
        }
        this._maxCount = maxCount;
        this._count = maxCount;
    }
    /**
     * 获取一个并发许可。
     */
    async acquire() {
        if (this._count > 0) {
            this._count--;
            return;
        }
        return new Promise(resolve => {
            this._waiting.push(resolve);
        });
    }
    /**
     * 释放一个并发许可。
     */
    release() {
        if (this._waiting.length > 0) {
            const resolve = this._waiting.shift();
            resolve();
        }
        else {
            this._count = Math.min(this._count + 1, this._maxCount);
        }
    }
    /**
     * 获取当前可用许可数量。
     */
    get available() {
        return this._count;
    }
}
/**
 * 异步任务队列。
 * 支持顺序执行、并行执行、嵌套队列、取消、超时、重试和进度统计。
 */
class FLAsyncTaskQueue {
    /**
     * 任务列表，支持普通任务与嵌套队列。
     */
    _taskList = [];
    _taskWeights = [];
    _totalWeight = 0;
    _isRunning = false;
    _isCancelled = false; // 队列是否已取消
    _name;
    _executeMode = FLAsyncTaskExecuteMode.SEQUENCE;
    _openLog = false;
    _maxConcurrentTasks = 10; // 最大并发任务数
    _cancellationToken = null;
    /**
     * 获取队列名称。
    */
    get name() { return this._name; }
    /**
     * 获取队列是否正在运行。
    */
    get isRunning() { return this._isRunning; }
    /**
     * 获取队列是否已取消。
    */
    get isCancelled() { return this._isCancelled; }
    /**
     * 获取或设置最大并发任务数。
    */
    get maxConcurrentTasks() { return this._maxConcurrentTasks; }
    set maxConcurrentTasks(count) {
        if (count <= 0) {
            throw new FlFrameworkException("maxConcurrentTasks must be greater than 0");
        }
        if (this._isRunning) {
            FLLogger.warn(`Cannot change maxConcurrentTasks while queue '${this._name}' is running`);
            return;
        }
        this._maxConcurrentTasks = count;
    }
    /**
     * 全局错误处理回调。
     */
    _onErrorCallback = null;
    /**
     * 设置全局错误回调。
     * @param callback 错误回调。
     */
    setOnErrorCallback(callback) {
        this._onErrorCallback = callback;
        // 设置回调时，如果当前队列中已有错误任务，立即补发一次回调。
        if (this._taskList && this._taskList.length > 0) {
            for (const task of this._taskList) {
                if (task instanceof FLAsyncTaskData && task.error) {
                    callback(task.error, task);
                }
            }
        }
    }
    /**
     * 创建队列实例。
     * @param name 队列名称。
     */
    constructor(name = "TaskQueue") {
        this._name = name;
    }
    /**
     * 创建取消令牌。
     */
    createCancellationToken() {
        const dependencies = new Set();
        const token = {
            isCancelled: false,
            _dependencies: dependencies,
            cancel: () => {
                if (this.openLog && !token.isCancelled) {
                    FLLogger.info(`[CANCEL] Queue: ${this._name}`);
                }
                // 标记当前令牌为已取消。
                token.isCancelled = true;
                this._isCancelled = true;
                // 取消所有依赖令牌。
                dependencies.forEach(depToken => {
                    if (!depToken.isCancelled) {
                        depToken.cancel();
                    }
                });
            },
            addDependency: (depToken) => {
                dependencies.add(depToken);
                // 如果当前令牌已取消，则立即取消新添加的依赖令牌。
                if (token.isCancelled && !depToken.isCancelled) {
                    depToken.cancel();
                }
            },
            removeDependency: (depToken) => {
                dependencies.delete(depToken);
            }
        };
        this._cancellationToken = token;
        return token;
    }
    /**
     * 取消队列执行。
     */
    cancel() {
        if (this._cancellationToken) {
            this._cancellationToken.cancel();
        }
        else {
            this._isCancelled = true;
            if (this.openLog) {
                FLLogger.info(`[CANCEL] Queue: ${this._name}`);
            }
        }
    }
    /**
     * 设置队列是否开启日志输出。
     * @param openLog 是否开启日志输出。
     */
    set openLog(openLog) { this._openLog = openLog; }
    get openLog() { return this._openLog; }
    /**
     * 设置队列执行模式。
     * @param executeMode 执行模式，默认顺序执行。
     */
    set executeMode(executeMode) { this._executeMode = executeMode; }
    get executeMode() { return this._executeMode; }
    /**
     * 从对象池创建任务队列。
     * @param name 队列名称。
     * @param executeMode 执行模式。
     * @returns 队列实例。
     */
    static create(name = "TaskQueue", executeMode = FLAsyncTaskExecuteMode.SEQUENCE) {
        const queue = ReferencePool.acquire(FLAsyncTaskQueue);
        queue._name = name;
        queue._executeMode = executeMode;
        queue._taskList = [];
        queue._taskWeights = [];
        queue._totalWeight = 0;
        queue._isRunning = false;
        queue._isCancelled = false;
        queue._maxConcurrentTasks = 10;
        queue._openLog = false;
        queue._cancellationToken = null;
        queue._onErrorCallback = null;
        return queue;
    }
    /**
     * 添加单个任务到队列。
     * @param name 任务名称。
     * @param runner 任务执行函数。
     * @param weight 任务权重，用于计算进度。
     * @param delay 任务延迟执行时间，单位为秒。
     * @param priority 任务优先级，数字越大优先级越高。
     * @returns 队列实例，支持链式调用。
     */
    append(name, runner, weight = 1, delay = 0, priority = 0) {
        if (this._isRunning) {
            FLLogger.warn(`append task ${name} to queue '${this._name}' while it's running`);
        }
        const taskData = FLAsyncTaskData.create(name, runner, weight);
        taskData.delay = delay;
        taskData.priority = priority;
        this._taskList.push(taskData);
        this._taskWeights.push(weight);
        this._totalWeight += weight;
        return this;
    }
    /**
     * 添加嵌套任务队列。
     * @param queue 需要嵌套的任务队列。
     * @param weight 队列权重，默认使用子队列总权重。
     * @returns 队列实例，支持链式调用。
     */
    appendQueue(queue, weight = null) {
        if (this._isRunning) {
            FLLogger.warn(`append queue ${queue._name} to queue '${this._name}' while it's running`);
        }
        if (queue === this) {
            FLLogger.warn("Cannot append queue to itself");
            return this;
        }
        const actualWeight = weight !== null ? weight : queue._totalWeight;
        this._taskList.push(queue);
        this._taskWeights.push(actualWeight);
        this._totalWeight += actualWeight;
        return this;
    }
    /**
     * 添加基于任务类的任务到队列。
     * @param taskClass 任务类构造函数。
     * @param taskName 任务名称。
     * @param weight 任务权重。
     * @param delay 任务延迟执行时间，单位为秒。
     * @param priority 任务优先级，数字越大优先级越高。
     * @returns 任务实例，可继续配置任务参数。
    */
    appendTask(taskClass, config, taskName, weight = 1, delay = 0, priority = 0) {
        if (this._isRunning) {
            FLLogger.warn(`Cannot append task ${taskClass.name} to queue '${this._name}' while it's running`);
            // return null;
        }
        // 提前创建任务实例。
        const taskInstance = ReferencePool.acquire(taskClass);
        taskInstance.name = taskName || taskClass.name;
        taskInstance.weight = weight;
        taskInstance.config = config;
        // 创建包装执行函数，统一接入内部完成流程与错误处理。
        const runner = async (taskData, progress) => {
            try {
                return await taskInstance.internalExecuteWithCompletion(taskData, progress);
            }
            catch (error) {
                // 确保任务执行错误会被记录。
                FLLogger.error(`[ERROR] Task execution failed: ${taskInstance.name}:`, error);
                // 调用错误回调。
                if (this._onErrorCallback) {
                    this._onErrorCallback(error, taskData);
                }
                // 继续抛出错误，交给上层重试或统一处理。
                throw error;
            }
            finally {
                // 任务实例来自对象池，这里统一释放。
                ReferencePool.release(taskInstance);
            }
        };
        const taskData = FLAsyncTaskData.create(taskInstance.name, runner, weight);
        taskData.delay = delay;
        taskData.priority = priority;
        this._taskList.push(taskData);
        this._taskWeights.push(weight);
        this._totalWeight += weight;
        return taskInstance;
    }
    /**
     * 清空队列中的所有任务。
     */
    clear() {
        if (this._isRunning) {
            FLLogger.warn(`Cannot clear queue '${this._name}' while it's running`);
            return;
        }
        // 释放所有任务资源。
        for (const task of this._taskList) {
            if (task instanceof FLAsyncTaskData) {
                ReferencePool.release(task);
            }
            else if (task instanceof FLAsyncTaskQueue) {
                task.clear();
                ReferencePool.release(task);
            }
        }
        this._taskList = [];
        this._taskWeights = [];
        this._totalWeight = 0;
        this._name = "TaskQueue";
        this._isRunning = false;
        this._isCancelled = false;
        this._cancellationToken = null;
        this._onErrorCallback = null;
        this._openLog = false;
    }
    /**
     * 根据优先级对任务进行排序。
     */
    _sortTasksByPriority() {
        const taskEntries = this._taskList.map((task, index) => ({
            task,
            weight: this._taskWeights[index]
        }));
        // 仅对普通任务排序，嵌套队列保持原顺序。
        taskEntries.sort((aEntry, bEntry) => {
            const a = aEntry.task;
            const b = bEntry.task;
            if (a instanceof FLAsyncTaskQueue && b instanceof FLAsyncTaskQueue) {
                return 0; // 嵌套队列保持原顺序。
            }
            if (a instanceof FLAsyncTaskQueue) {
                return -1; // 嵌套队列排在前面。
            }
            if (b instanceof FLAsyncTaskQueue) {
                return 1; // 嵌套队列排在前面。
            }
            // 按优先级排序，优先级高的排在前面。
            return b.priority - a.priority;
        });
        this._taskList = taskEntries.map((entry) => entry.task);
        this._taskWeights = taskEntries.map((entry) => entry.weight);
    }
    /**
     * 执行单个任务，支持超时和重试。
     */
    async _executeTaskWithTimeoutAndRetry(task, progressWrapper, cancellationToken) {
        // 保存任务执行过程中创建的子任务队列。
        const childQueues = [];
        const childQueueTokens = [];
        // 设置内部状态，而不是修改 inputData。
        task._internalParentCancellationToken = cancellationToken;
        task._internalRegisterChildQueueCallback = (queue) => {
            childQueues.push(queue);
            // 如果存在取消令牌，则把子队列令牌登记为依赖。
            if (cancellationToken) {
                const childToken = queue.createCancellationToken();
                cancellationToken.addDependency(childToken);
                childQueueTokens.push(childToken);
            }
        };
        // 任务执行完成后统一清理。
        try {
            let attempts = 0;
            const maxAttempts = task.retryCount + 1;
            while (attempts < maxAttempts) {
                if (cancellationToken?.isCancelled || this._isCancelled) {
                    // 取消时同步取消所有已创建的子队列。
                    childQueues.forEach(queue => queue.cancel());
                    return false;
                }
                // 原有任务执行逻辑。
                attempts++;
                const attemptPrefix = maxAttempts > 1 ? `[Attempt ${attempts}/${maxAttempts}] ` : '';
                if (this.openLog && attempts > 1) {
                    FLLogger.info(`${attemptPrefix}Retrying task: ${task.name}`);
                }
                try {
                    // 创建任务执行 Promise。
                    const taskPromise = task.runner(task, progressWrapper);
                    // 设置了超时时，使用 Promise.race 控制。
                    if (task.timeout > 0) {
                        const timeoutPromise = new Promise((_, reject) => {
                            setTimeout(() => {
                                reject(new Error(`Task ${task.name} timed out after ${task.timeout} seconds`));
                            }, task.timeout * 1000);
                        });
                        const success = await Promise.race([taskPromise, timeoutPromise]);
                        if (success)
                            return true;
                    }
                    else {
                        const success = await taskPromise;
                        if (success)
                            return true;
                    }
                }
                catch (error) {
                    const errorMessage = error instanceof Error ? error.message : String(error);
                    FLLogger.error(`${attemptPrefix}[ERROR] Task: ${task.name}:`, error);
                    task.error = error instanceof Error ? error : new Error(errorMessage);
                    // 调用错误回调。
                    if (this._onErrorCallback) {
                        this._onErrorCallback(error, task);
                    }
                }
                // 不是最后一次尝试时，按配置延迟后重试。
                if (attempts < maxAttempts) {
                    if (this.openLog) {
                        FLLogger.info(`${attemptPrefix}Retrying in ${task.retryDelay}s...`);
                    }
                    await new Promise(resolve => setTimeout(resolve, task.retryDelay * 1000));
                }
            }
            return false; // 所有重试均失败。
        }
        finally {
            // 清理内部状态，而不是修改 inputData。
            task._internalParentCancellationToken = null;
            task._internalRegisterChildQueueCallback = null;
            // 取消所有子队列。
            childQueues.forEach(queue => queue.cancel());
            childQueueTokens.forEach(childToken => cancellationToken?.removeDependency(childToken));
        }
    }
    /**
     * 运行顺序任务，支持嵌套队列。
     * @param progress 进度回调函数。
     * @param thisObj 回调函数的 this 对象。
     * @returns 是否全部任务执行成功。
     */
    async runSequence(progress, thisObj) {
        if (this._isRunning) {
            if (this.openLog) {
                FLLogger.warn(`Queue '${this._name}' is already running`);
            }
            return false;
        }
        this._isRunning = true;
        this._isCancelled = false;
        let accumulatedWeight = 0;
        let totalTime = Date.now();
        let success = true; // 提前定义 success，便于 finally 中统一收尾。
        let outputData = null;
        try {
            // 按优先级排序任务。
            this._sortTasksByPriority();
            // 初始化进度。
            progress?.call(thisObj, 0);
            // 开始队列日志分组。
            const shouldCloseGroup = this.openLog;
            if (shouldCloseGroup) {
                FLLogger.group(`[${FLAsyncTaskExecuteMode[this._executeMode]}] Queue: ${this._name}`);
            }
            for (let i = 0; i < this._taskList.length; i++) {
                const task = this._taskList[i];
                const entryWeight = this._taskWeights[i];
                if (!success || this._isCancelled)
                    break;
                const taskType = task instanceof FLAsyncTaskData ? 'Task' : 'Queue';
                const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;
                if (this.openLog) {
                    FLLogger.info(`[BEGIN] ${taskType}: ${taskName}`);
                }
                const taskStartTime = Date.now();
                try {
                    if (task instanceof FLAsyncTaskData) {
                        // 普通任务。
                        task.inputData = outputData;
                        const taskWeight = entryWeight;
                        // 为单个任务创建进度包装器。
                        const taskProgressWrapper = (p) => {
                            const currentProgress = (accumulatedWeight + taskWeight * p) / this._totalWeight;
                            progress?.call(thisObj, currentProgress);
                            if (this.openLog && p > 0 && p < 1) {
                                FLLogger.info(`  [PROGRESS] ${task.name}: ${Math.round(p * 100)}%`);
                            }
                        };
                        if (task.delay > 0) {
                            if (this.openLog) {
                                FLLogger.info(`  [DELAY] ${task.name}: ${task.delay}s`);
                            }
                            await new Promise(resolve => {
                                const timer = setTimeout(resolve, task.delay * 1000);
                                // 支持取消等待中的延时。
                                if (this._cancellationToken) {
                                    const checkCancelled = () => {
                                        if (this._cancellationToken?.isCancelled) {
                                            clearTimeout(timer);
                                            resolve(null);
                                        }
                                        else {
                                            setTimeout(checkCancelled, 100);
                                        }
                                    };
                                    checkCancelled();
                                }
                            });
                            if (this._isCancelled)
                                break;
                        }
                        // 使用带超时和重试的执行方式。
                        success = await this._executeTaskWithTimeoutAndRetry(task, taskProgressWrapper, this._cancellationToken);
                        if (this.openLog) {
                            FLLogger.info(`[COMPLETE] ${taskType}: ${taskName} - Success: ${success}, Cost: ${Date.now() - taskStartTime}ms`);
                        }
                        outputData = task.outputData;
                    }
                    else if (task instanceof FLAsyncTaskQueue) {
                        // 嵌套队列。
                        const queueWeight = this._totalWeight > 0 ? entryWeight : 0;
                        // 为嵌套队列创建进度包装器。
                        const queueProgressWrapper = (p) => {
                            const currentProgress = (accumulatedWeight + queueWeight * p) / this._totalWeight;
                            progress?.call(thisObj, currentProgress);
                        };
                        // 确保嵌套队列日志状态与父队列一致。
                        const nestedQueueOriginalLogState = task.openLog;
                        task.openLog = this.openLog;
                        // 建立父子取消依赖关系。
                        let nestedCancellationToken = null;
                        if (this._cancellationToken) {
                            nestedCancellationToken = task.createCancellationToken();
                            this._cancellationToken.addDependency(nestedCancellationToken);
                        }
                        try {
                            // 执行嵌套队列。
                            success = await task.run(queueProgressWrapper, thisObj);
                        }
                        finally {
                            // 移除依赖关系。
                            if (this._cancellationToken && nestedCancellationToken) {
                                this._cancellationToken.removeDependency(nestedCancellationToken);
                            }
                            // 恢复嵌套队列原始日志状态。
                            task.openLog = nestedQueueOriginalLogState;
                        }
                    }
                    // 更新已完成权重。
                    accumulatedWeight += entryWeight;
                    const currentProgress = accumulatedWeight / this._totalWeight;
                    progress?.call(thisObj, currentProgress);
                }
                catch (error) {
                    FLLogger.error(`[ERROR] ${taskType}: ${taskName}:`, error);
                    if (task instanceof FLAsyncTaskData) {
                        task.error = error instanceof Error ? error : new Error(String(error));
                    }
                    success = false;
                }
            }
            return success && !this._isCancelled;
        }
        finally {
            // 确保日志分组被关闭，并记录最终状态。
            if (this.openLog) {
                const status = this._isCancelled ? "CANCELLED" : (success ? "SUCCESS" : "FAILED");
                // 关闭 group，让起始与结束日志处于同一层级。
                FLLogger.groupEnd();
                // 使用 CSS 样式突出结束日志。
                FLLogger.info('%c[FINISH] ' + FLAsyncTaskExecuteMode[this._executeMode] + ' Queue: ' + this._name +
                    ' - Status: ' + status + ', Total Cost: ' + (Date.now() - totalTime) + 'ms', 'font-weight: bold; color:rgb(0, 0, 0); background-color: #E8F5E9; padding: 2px 6px; border-radius: 3px;');
            }
            this._isRunning = false;
            this._isCancelled = false;
        }
    }
    /**
     * 运行并行任务，支持嵌套队列。
     * @param progress 进度回调函数。
     * @param thisObj 回调函数的 this 对象。
     * @returns 是否全部任务执行成功。
     */
    async runParallel(progress, thisObj) {
        if (this._isRunning) {
            if (this.openLog) {
                FLLogger.warn(`Queue '${this._name}' is already running`);
            }
            return false;
        }
        this._isRunning = true;
        this._isCancelled = false;
        const completedTasks = new Set();
        const totalTime = Date.now();
        let allSuccess = true; // 提前定义 allSuccess，便于 finally 中统一收尾。
        // 创建信号量，控制并发数量。
        const semaphore = new Semaphore(this._maxConcurrentTasks);
        try {
            // 按优先级排序任务。
            this._sortTasksByPriority();
            // 初始化进度。
            progress?.call(thisObj, 0);
            // 开始队列日志分组。
            if (this.openLog) {
                FLLogger.group(`[${FLAsyncTaskExecuteMode[this._executeMode]}] Queue: ${this._name}`);
                FLLogger.info(`[INFO] Parallel tasks count: ${this._taskList.length}, Max concurrent: ${this._maxConcurrentTasks}`);
            }
            // 创建任务执行 Promise 数组。
            const taskPromises = this._taskList.map(async (task, index) => {
                // 先获取信号量，控制并发数量。
                await semaphore.acquire();
                try {
                    if (this._isCancelled) {
                        return false;
                    }
                    const taskName = task instanceof FLAsyncTaskData ? task.name : task.name;
                    const taskType = task instanceof FLAsyncTaskData ? 'Task' : 'Queue';
                    if (this.openLog) {
                        FLLogger.info(`[BEGIN] ${taskType}: ${taskName}`);
                    }
                    const taskStartTime = Date.now();
                    let success = false;
                    try {
                        if (task instanceof FLAsyncTaskData) {
                            // 普通任务。
                            const taskProgressWrapper = (p) => {
                                this._updateProgress(completedTasks, progress, thisObj, index, p);
                                if (this.openLog && p > 0 && p < 1) {
                                    FLLogger.info(`  [PROGRESS] ${task.name}: ${Math.round(p * 100)}%`);
                                }
                            };
                            if (task.delay > 0) {
                                if (this.openLog) {
                                    FLLogger.info(`  [DELAY] ${task.name}: ${task.delay}s`);
                                }
                                await new Promise(resolve => {
                                    const timer = setTimeout(resolve, task.delay * 1000);
                                    if (this._cancellationToken) {
                                        const checkCancelled = () => {
                                            if (this._cancellationToken?.isCancelled) {
                                                clearTimeout(timer);
                                                resolve(null);
                                            }
                                            else {
                                                setTimeout(checkCancelled, 100);
                                            }
                                        };
                                        checkCancelled();
                                    }
                                });
                                if (this._isCancelled)
                                    return false;
                            }
                            // 使用带超时和重试的执行方式。
                            success = await this._executeTaskWithTimeoutAndRetry(task, taskProgressWrapper, this._cancellationToken);
                            if (this.openLog) {
                                FLLogger.info(`[COMPLETE] ${taskType}: ${taskName} - Success: ${success}, Cost: ${Date.now() - taskStartTime}ms`);
                            }
                        }
                        else if (task instanceof FLAsyncTaskQueue) {
                            // 嵌套队列。
                            const queueProgressWrapper = (p) => {
                                this._updateProgress(completedTasks, progress, thisObj, index, p);
                            };
                            // 确保嵌套队列日志状态与父队列一致。
                            const nestedQueueOriginalLogState = task.openLog;
                            task.openLog = this.openLog;
                            // 建立父子取消依赖关系。
                            let nestedCancellationToken = null;
                            if (this._cancellationToken) {
                                nestedCancellationToken = task.createCancellationToken();
                                this._cancellationToken.addDependency(nestedCancellationToken);
                            }
                            try {
                                // 执行嵌套队列。
                                success = await task.run(queueProgressWrapper, thisObj);
                            }
                            finally {
                                // 移除依赖关系。
                                if (this._cancellationToken && nestedCancellationToken) {
                                    this._cancellationToken.removeDependency(nestedCancellationToken);
                                }
                                // 恢复嵌套队列原始日志状态。
                                task.openLog = nestedQueueOriginalLogState;
                            }
                        }
                        // 标记任务完成。
                        completedTasks.add(index);
                        this._updateProgress(completedTasks, progress, thisObj, index, 1);
                        return success;
                    }
                    catch (error) {
                        FLLogger.error(`[ERROR] ${taskType}: ${taskName}:`, error);
                        if (task instanceof FLAsyncTaskData) {
                            task.error = error instanceof Error ? error : new Error(String(error));
                        }
                        // 标记任务完成，状态为失败。
                        completedTasks.add(index);
                        this._updateProgress(completedTasks, progress, thisObj, index, 1);
                        return false;
                    }
                }
                finally {
                    // 释放信号量。
                    semaphore.release();
                }
            });
            // 等待所有任务完成。
            const results = await Promise.all(taskPromises);
            // 检查是否所有任务都执行成功。
            allSuccess = results.every(result => result);
            return allSuccess && !this._isCancelled;
        }
        finally {
            // 确保日志分组被关闭，并记录最终状态。
            if (this.openLog) {
                const status = this._isCancelled ? "CANCELLED" : (allSuccess ? "SUCCESS" : "FAILED");
                // 关闭 group，让起始与结束日志处于同一层级。
                FLLogger.groupEnd();
                // 使用 CSS 样式突出结束日志。
                FLLogger.info('%c[FINISH] ' + FLAsyncTaskExecuteMode[this._executeMode] + ' Queue: ' + this._name +
                    ' - Status: ' + status + ', Total Cost: ' + (Date.now() - totalTime) + 'ms', 'font-weight: bold; color:rgb(0, 0, 0); background-color: #E8F5E9; padding: 2px 6px; border-radius: 3px;');
            }
            this._isRunning = false;
            this._isCancelled = false;
        }
    }
    /**
    * 根据预设执行模式运行队列。
    * @param progress 进度回调函数。
    * @param thisObj 回调函数的 this 对象。
    * @returns 是否全部任务执行成功。
    */
    async run(progress, thisObj) {
        if (this._executeMode === FLAsyncTaskExecuteMode.SEQUENCE) {
            return this.runSequence(progress, thisObj);
        }
        else {
            return this.runParallel(progress, thisObj);
        }
    }
    /**
     * 更新任务进度。
     * @param completedTasks 已完成任务集合。
     * @param progress 进度回调。
     * @param thisObj 回调 this 对象。
     * @param currentTaskIndex 当前正在更新进度的任务索引。
     * @param currentTaskProgress 当前任务进度，范围为 0-1。
     */
    _updateProgress(completedTasks, progress, thisObj, currentTaskIndex, currentTaskProgress = 0) {
        if (!progress)
            return;
        if (this._totalWeight <= 0) {
            progress.call(thisObj, completedTasks.size >= this._taskList.length ? 1 : 0);
            return;
        }
        let totalCompletedWeight = 0;
        let currentTaskWeight = 0;
        // 计算已完成任务与当前任务的权重。
        for (let i = 0; i < this._taskList.length; i++) {
            const weight = this._taskWeights[i];
            if (i === currentTaskIndex) {
                currentTaskWeight = weight;
            }
            else if (completedTasks.has(i)) {
                totalCompletedWeight += weight;
            }
        }
        // 计算整体进度。
        const overallProgress = (totalCompletedWeight + currentTaskWeight * currentTaskProgress) / this._totalWeight;
        progress.call(thisObj, Math.min(1, Math.max(0, overallProgress)));
    }
    /**
     * 获取队列中任务的总数。
     */
    getTaskCount() {
        let count = 0;
        for (const task of this._taskList) {
            if (task instanceof FLAsyncTaskQueue) {
                count += task.getTaskCount();
            }
            else {
                count++;
            }
        }
        return count;
    }
    /**
     * 获取队列总权重。
     */
    getTotalWeight() {
        return this._totalWeight;
    }
}
function testAsyncTask() {
    // 创建顺序执行队列。
    const sequenceQueue = FLAsyncTaskQueue.create("SequenceQueue", FLAsyncTaskExecuteMode.SEQUENCE);
    sequenceQueue.append("Task1", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        progress(1);
        return true;
    });
    sequenceQueue.append("Task2", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        progress(1);
        return true;
    });
    // 创建并行执行队列。
    const parallelQueue = FLAsyncTaskQueue.create("ParallelQueue", FLAsyncTaskExecuteMode.PARALLEL);
    parallelQueue.append("TaskA", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1500));
        progress(1);
        return true;
    });
    parallelQueue.append("TaskB", async (task, progress) => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        progress(1);
        return true;
    });
    // 统一使用 run 方法执行，无需区分顺序或并行。
    sequenceQueue.run((progress) => {
        FLLogger.info(`Sequence queue progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        FLLogger.info(`Sequence queue execution ${success ? 'succeeded' : 'failed'}`);
    });
    parallelQueue.run((progress) => {
        FLLogger.info(`Parallel queue progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        FLLogger.info(`Parallel queue execution ${success ? 'succeeded' : 'failed'}`);
    });
    // 嵌套队列示例。
    const mainQueue = FLAsyncTaskQueue.create("MainQueue");
    mainQueue.appendQueue(sequenceQueue);
    mainQueue.appendQueue(parallelQueue);
    mainQueue.run((progress) => {
        FLLogger.info(`Main queue progress: ${Math.round(progress * 100)}%`);
    });
    // 创建任务队列并配置最大并发数。
    const queue = FLAsyncTaskQueue.create("OptimizedQueue", FLAsyncTaskExecuteMode.PARALLEL);
    queue.maxConcurrentTasks = 5; // 限制最大并发数
    queue.openLog = true; // 开启日志输出
    // 创建取消令牌。
    const token = queue.createCancellationToken();
    // 添加带优先级、超时和重试的任务。
    queue.append("HighPriorityTask", async (task, progress) => {
        // 任务逻辑。
        return true;
    }, 1, 0, 100 // 高优先级
    );
    // 配置任务超时与重试。
    const task = FLAsyncTaskData.create("RetryableTask", async (task, progress) => {
        // 可能失败的任务逻辑。
        return false;
    }, 1);
    task.timeout = 5; // 5 秒超时
    task.retryCount = 3; // 失败后重试 3 次
    task.retryDelay = 2; // 重试间隔 2 秒
    // 执行队列。
    queue.run((progress) => {
        FLLogger.info(`Progress: ${Math.round(progress * 100)}%`);
    }).then(success => {
        FLLogger.info(`Execution ${success ? 'succeeded' : 'failed'}`);
    });
    // 需要时可以取消队列。
    setTimeout(() => {
        token.cancel();
    }, 10000);
}

/*
 * @Author: Feeling
 * @Date: 2025-06-26 10:54:40
 * @LastEditTime: 2025-06-26 11:14:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task.ts
 * @Description: 封装 promise，防止重复调用 resolve 函数报错以及添加超时功能，可重复使用
*/
class FLAsyncTask {
    _task;
    _isFinished = false;
    _finishCallback;
    _rejectCallback;
    _timeout = 0;
    _timeoutTimer = null;
    clear() {
        this._task = null;
        this._isFinished = false;
        this._finishCallback = null;
        this._rejectCallback = null;
        this._timeout = 0;
        if (this._timeoutTimer) {
            clearTimeout(this._timeoutTimer);
            this._timeoutTimer = null;
        }
    }
    get task() {
        return this._task;
    }
    static create(finishStatus, timeout) {
        const task = ReferencePool.acquire((FLAsyncTask));
        task._isFinished = finishStatus;
        task._timeout = timeout;
        if (finishStatus) {
            task._task = new Promise((resolve) => {
                resolve(null);
            });
        }
        else {
            task._reset();
        }
        return task;
    }
    finish(finishStatus, data, reason) {
        if (this._isFinished) {
            return;
        }
        if (finishStatus) {
            this._finishCallback(data);
        }
        else {
            this._isFinished = true;
            this._rejectCallback(reason ?? new Error("Async task failed."));
            this._finishCallback = null;
            this._rejectCallback = null;
            if (this._timeoutTimer) {
                clearTimeout(this._timeoutTimer);
                this._timeoutTimer = null;
            }
        }
    }
    _reset() {
        this._isFinished = false;
        this._task = new Promise((resolve, reject) => {
            this._finishCallback = (data) => {
                resolve(data);
                this._isFinished = true;
                this._finishCallback = null;
                this._rejectCallback = null;
                if (this._timeoutTimer) {
                    clearTimeout(this._timeoutTimer);
                    this._timeoutTimer = null;
                }
            };
            this._rejectCallback = (reason) => {
                reject(reason);
            };
            if (this._timeout) {
                if (this._timeoutTimer) {
                    clearTimeout(this._timeoutTimer);
                    this._timeoutTimer = null;
                }
                this._timeoutTimer = setTimeout(() => {
                    this._timeoutTimer = null;
                    this.finish(false, undefined, new Error("Async task timeout."));
                }, this._timeout);
            }
        });
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-11-17 11:21:03
 * @LastEditTime: 2025-12-02 10:14:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\fl-async-task-queue\fl-async-task-base.ts
 * @Description:
 */
/**
 * 异步任务基类。
 * 子类通过实现 `execute` 定义任务逻辑；若任务完成依赖外部异步回调，
 * 也可以在回调中调用 `finishTask` 主动结束任务。
 */
class FLAsyncTaskBase {
    /** 任务名称。 */
    _name = null;
    /** 任务权重，用于进度计算。 */
    _weight = 1;
    /** 任务配置，由业务层按需定义。 */
    _config = null;
    /** 当前执行时绑定的任务数据。 */
    _taskData = null;
    /** 任务是否已经结束。 */
    _isCompleted = false;
    /** 任务结束时是否成功。 */
    _isSuccess = false;
    /** 内部完成回调，用于桥接同步返回与异步手动结束。 */
    _completionResolver = null;
    /**
     * 初始化任务实例。
     * @param name 任务名称。
     * @param weight 任务权重，用于总体进度折算。
     * @param config 任务配置对象，由具体任务自行解释。
     */
    initialize(name, weight = 1, config) {
        this._name = name;
        this._weight = weight;
        this._config = config;
        this._isCompleted = false;
        this._isSuccess = false;
        this._taskData = null;
        this._completionResolver = null;
    }
    /**
     * 设置任务名称。
     * @param value 任务名称。
     */
    set name(value) { this._name = value; }
    /**
     * 获取任务名称。
     */
    get name() { return this._name; }
    /**
     * 设置任务权重。
     * @param value 任务权重。
     */
    set weight(value) { this._weight = value; }
    /**
     * 获取任务权重。
     */
    get weight() { return this._weight; }
    /**
     * 设置任务配置。
     * @param value 任务配置对象。
     */
    set config(value) { this._config = value; }
    /**
     * 获取任务配置。
     */
    get config() { return this._config; }
    /**
     * 获取任务是否已经结束。
     */
    get isCompleted() {
        return this._isCompleted;
    }
    /**
     * 获取任务是否成功完成。
     */
    get isSuccess() {
        return this._isSuccess;
    }
    /**
     * 将任务标记为成功结束。
     */
    completeSuccess() {
        if (this._isCompleted) {
            return;
        }
        this._isCompleted = true;
        this._isSuccess = true;
        if (this._completionResolver) {
            this._completionResolver(true);
        }
    }
    /**
     * 将任务标记为失败结束。
     */
    completeFailure() {
        if (this._isCompleted) {
            return;
        }
        this._isCompleted = true;
        this._isSuccess = false;
        if (this._completionResolver) {
            this._completionResolver(false);
        }
    }
    /**
     * 供子类在异步回调中主动结束任务。
     * @param success 任务是否成功。
     */
    finishTask(success) {
        if (success) {
            this.completeSuccess();
        }
        else {
            this.completeFailure();
        }
    }
    /**
     * 框架内部执行入口。
     * 兼容两种任务完成方式：
     * 1. `execute` 直接返回布尔结果；
     * 2. 子类在外部异步回调中调用 `finishTask`。
     * @param taskData 任务上下文数据。
     * @param progress 进度回调。
     * @returns 任务是否执行成功。
     */
    internalExecuteWithCompletion(taskData, progress) {
        this._taskData = taskData;
        return new Promise(async (resolve) => {
            this._completionResolver = resolve;
            try {
                const originalResult = await this.execute(taskData, progress);
                if (!this._isCompleted) {
                    this._isCompleted = true;
                    this._isSuccess = originalResult;
                    resolve(originalResult);
                }
            }
            catch (error) {
                if (!this._isCompleted) {
                    this._isCompleted = true;
                    this._isSuccess = false;
                    resolve(false);
                }
                throw error;
            }
        });
    }
    /**
     * 获取父级队列传入的取消令牌。
     * 用于子任务读取上层取消状态。
     */
    getParentCancellationToken() {
        if (this._taskData) {
            return this._taskData._internalParentCancellationToken;
        }
        return null;
    }
    /**
     * 注册子任务队列。
     * 子任务内部创建的新队列会交由父级队列统一取消与管理。
     * @param queue 子任务队列实例。
     */
    registerChildQueue(queue) {
        if (this._taskData) {
            this._taskData.registerChildQueue(queue);
        }
    }
    /**
     * 清理引用对象状态。
     */
    clear() {
        this._name = null;
        this._weight = 1;
        this._config = null;
        this._taskData = null;
        this._isCompleted = false;
        this._isSuccess = false;
        this._completionResolver = null;
    }
}
/**
 * 任务链。
 * 用于把多个 `FLAsyncTaskBase` 子任务按顺序组织为一个复合任务，
 * 前一个子任务的输出会作为下一个子任务的输入。
 */
class FLAsyncTaskChain extends FLAsyncTaskBase {
    /** 顺序子任务定义列表。 */
    _subTasks = [];
    /**
     * 初始化任务链。
     * @param name 任务链名称。
     * @param weight 任务链整体权重。
     * @param config 任务链配置。
     */
    initialize(name, weight = 1, config) {
        super.initialize(name, weight, config);
        this._subTasks.length = 0;
    }
    /**
     * 向任务链追加一个子任务。
     * @param taskClass 子任务类型构造函数。
     * @param taskName 子任务名称。
     * @param weight 子任务权重。
     * @param config 子任务配置。
     * @returns 当前任务链实例，便于链式调用。
     */
    addSubTask(taskClass, taskName, weight = 1, config) {
        this._subTasks.push({ class: taskClass, name: taskName, weight, config });
        return this;
    }
    /**
     * 顺序执行任务链中的所有子任务。
     * @param taskData 任务上下文数据。
     * @param progress 进度回调。
     * @returns 是否全部执行成功。
     */
    async execute(taskData, progress) {
        if (this._subTasks.length === 0) {
            progress(1);
            this.finishTask(true);
            return true;
        }
        let accumulatedWeight = 0;
        const totalWeight = this._subTasks.reduce((sum, t) => sum + t.weight, 0);
        let currentInputData = taskData.inputData;
        for (const subTaskInfo of this._subTasks) {
            const subTaskProgressWrapper = (p) => {
                const currentProgress = (accumulatedWeight + subTaskInfo.weight * p) / totalWeight;
                progress(currentProgress);
            };
            const subTaskData = FLAsyncTaskData.create(subTaskInfo.name, () => Promise.resolve(true), subTaskInfo.weight);
            subTaskData.inputData = currentInputData;
            subTaskData._internalParentCancellationToken = taskData._internalParentCancellationToken;
            subTaskData._internalRegisterChildQueueCallback = taskData._internalRegisterChildQueueCallback;
            const subTaskInstance = ReferencePool.acquire(subTaskInfo.class);
            subTaskInstance.initialize(subTaskInfo.name, subTaskInfo.weight, subTaskInfo.config);
            let success = false;
            let subTaskOutputData = null;
            try {
                success = await subTaskInstance.internalExecuteWithCompletion(subTaskData, subTaskProgressWrapper);
                subTaskOutputData = subTaskData.outputData;
            }
            catch (error) {
                taskData.error = error instanceof Error ? error : new Error(String(error));
                success = false;
            }
            finally {
                ReferencePool.release(subTaskInstance);
                ReferencePool.release(subTaskData);
            }
            if (!success) {
                this.finishTask(false);
                return false;
            }
            taskData.outputData = subTaskOutputData;
            currentInputData = subTaskOutputData;
            accumulatedWeight += subTaskInfo.weight;
        }
        progress(1);
        this.finishTask(true);
        return true;
    }
    /**
     * 清理任务链状态。
     */
    clear() {
        super.clear();
        this._subTasks.length = 0;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:18:57
 * @LastEditTime: 2025-03-16 17:49:30
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\type-name-pair.ts
 * @Description:
 */
class TypeNamePair {
    /**
     * 类型名称。
     */
    _name;
    /**
     * 类型。
     */
    _type;
    constructor(type, name) {
        if (!type || !type.constructor) {
            throw new FlFrameworkException("type is null");
        }
        this._type = type;
        this._name = name || "";
    }
    get name() {
        return this._name;
    }
    get type() {
        return this._type;
    }
    equals(other) {
        return other instanceof TypeNamePair && other.type === this._type && other.name === this._name;
    }
    toString() {
        if (!this._type) {
            throw new FlFrameworkException("Type is invalid.");
        }
        const typeName = this._type.name;
        return this._name ? `${typeName}.${this._name}` : typeName;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-16 14:58:17
 * @LastEditTime: 2025-03-16 15:09:23
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\variable\i-variable.ts
 * @Description:
 */
class IVariable {
}

/*
 * @Author: Feeling
 * @Date: 2025-03-16 15:03:48
 * @LastEditTime: 2025-03-23 12:46:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\variable\generic-variable.ts
 * @Description:
 */
class Variable extends IVariable {
    _value;
    constructor() {
        super();
        this._value = null;
    }
    get type() {
        if (!this._value) {
            throw new FlFrameworkException("Value is invalid.");
        }
        return this._value.constructor;
    }
    set value(value) {
        this._value = value;
    }
    get value() {
        return this._value;
    }
    getValue() {
        return this._value;
    }
    setValue(value) {
        this._value = value;
    }
    clear() {
        this._value = null;
    }
    toString() {
        if (!this._value) {
            throw new FlFrameworkException("Value is invalid.");
        }
        return this._value.toString();
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:03:48
 * @LastEditTime: 2025-03-20 10:11:50
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\stack.ts
 * @Description:
 */
class Stack {
    items;
    constructor(...initialItems) {
        this.items = initialItems;
    }
    // 入栈
    push(item) {
        this.items.push(item);
    }
    // 出栈（返回栈顶元素并移除）
    pop() {
        return this.items.pop();
    }
    // 查看栈顶元素（不移除）
    peek() {
        return this.items[this.items.length - 1];
    }
    // 判断栈是否为空
    isEmpty() {
        return this.items.length === 0;
    }
    // 获取栈的大小
    get size() {
        return this.items.length;
    }
    // 清空栈
    clear() {
        this.items = [];
    }
    // 打印栈内容（可选，用于调试）
    print() {
        FLLogger.info(this.items.toString());
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-23 11:52:16
 * @LastEditTime: 2025-09-02 11:09:34
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\uuid-generator.ts
 * @Description: UUID生成器
 */
class UUIDGenerator {
    static _uuidMap = new Map();
    static getNextUUID(name) {
        if (!this._uuidMap.get(name)) {
            this._uuidMap.set(name, 1);
            return 1;
        }
        const nextId = this._uuidMap.get(name) + 1;
        this._uuidMap.set(name, nextId);
        return nextId;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-12 18:28:01
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fsm\fsm-state.ts
 * @Description: 有限状态机状态基类。
 */
class FsmState {
    /**
     * 切换到目标状态。
     * @param fsm 所属状态机。
     * @param state 目标状态类型。
     */
    changeState(fsm, state) {
        const fsmImplement = fsm;
        if (!fsmImplement) {
            throw new FlFrameworkException("FSM is invalid.");
        }
        fsmImplement.changeState(state);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-12 23:13:13
 * @LastEditTime: 2025-03-12 23:17:37
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\fsm-base.ts
 * @Description:
 */
class FsmBase {
    _name;
    constructor() {
        this._name = "";
    }
    get name() {
        return this._name;
    }
    set name(value) {
        this._name = value;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-12 23:12:10
 * @LastEditTime: 2025-03-20 22:47:43
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\fsm.ts
 * @Description:
 */
class Fsm extends FsmBase {
    _owner;
    _stateMap;
    _currentState;
    _dataMap;
    _currentStateTime;
    _isDestroyed;
    constructor() {
        super();
        this._stateMap = new Map();
        this._dataMap = null;
        this._currentStateTime = 0;
        this._isDestroyed = false;
        this._currentState = null;
        this._owner = null;
    }
    /**
     * 获取有限状态机中状态的数量。
     */
    get fsmStateCount() {
        return this._stateMap.size;
    }
    /**
     * 获取有限状态机是否正在运行。
     */
    get isRunning() {
        return this._currentState != null;
    }
    /**
     * 获取有限状态机是否被销毁。
     */
    get isDestroyed() {
        return this._isDestroyed;
    }
    get fullName() {
        const ownerType = this.ownerType;
        return new TypeNamePair(ownerType, this.name).toString();
    }
    /**
     * 获取有限状态机持有者。
     */
    get owner() {
        return this._owner;
    }
    /**
     * 获取当前有限状态机状态。
     */
    get currentState() {
        return this._currentState;
    }
    /**
     * 获取有限状态机持有者类型。与c#的typeof()方法不一致，需要修改。
     */
    get ownerType() {
        return this._owner ? this._owner.constructor : null;
    }
    /**
     * 获取当前有限状态机状态名称。
     */
    get currentStateName() {
        return this._currentState != null ? this._currentState.constructor.name : null;
    }
    /**
     * 获取当前有限状态机状态持续时间。
     */
    get currentStateTime() {
        return this._currentStateTime;
    }
    /**
     * 创建有限状态机。
     * @param name 有限状态机名称。
     * @param owner 有限状态机持有者。
     * @param states 有限状态机状态集合。
     * @returns 创建的有限状态机。
     */
    static create(name, owner, ...states) {
        if (!owner) {
            throw new FlFrameworkException("FSM owner is invalid.");
        }
        if (states == null || states.length == 0) {
            throw new FlFrameworkException("FSM state is invalid.");
        }
        const fsm = ReferencePool.acquire((Fsm));
        fsm.name = name;
        fsm._owner = owner;
        fsm._isDestroyed = false;
        try {
            states.forEach((state) => {
                if (!state) {
                    throw new FlFrameworkException("FSM states is invalid.");
                }
                const type = state.constructor;
                if (fsm._stateMap.has(type)) {
                    throw new FlFrameworkException(`FSM ${new TypeNamePair(owner.constructor, name).toString()} state ${type.name} is already exist.`);
                }
                fsm._stateMap.set(type, state);
                state.onInit(fsm);
            });
        }
        catch (error) {
            ReferencePool.release(fsm);
            throw error;
        }
        return fsm;
    }
    clear() {
        let clearError = null;
        if (this._currentState) {
            try {
                this._currentState.onExit(this, true);
            }
            catch (error) {
                clearError ??= error;
            }
        }
        this._stateMap.forEach((state) => {
            try {
                state.onDestroy(this);
            }
            catch (error) {
                clearError ??= error;
            }
        });
        this.name = null;
        this._owner = null;
        this._stateMap.clear();
        if (this._dataMap) {
            this._dataMap.forEach((value) => {
                if (!value) {
                    return;
                }
                try {
                    ReferencePool.release(value);
                }
                catch (error) {
                    clearError ??= error;
                }
            });
            this._dataMap.clear();
        }
        this._currentState = null;
        this._currentStateTime = 0;
        this._isDestroyed = true;
        if (clearError != null) {
            throw clearError;
        }
    }
    /**
     * 启动有限状态机。
     * @param stateType 有限状态机状态类型。
     */
    start(stateType) {
        if (this.isRunning) {
            throw new FlFrameworkException("FSM is running.");
        }
        const state = this.getState(stateType);
        if (!state) {
            throw new FlFrameworkException("FSM state is invalid.");
        }
        const previousState = this._currentState;
        const previousStateTime = this._currentStateTime;
        this._currentStateTime = 0;
        this._currentState = state;
        try {
            state.onEnter(this);
        }
        catch (error) {
            this._currentState = previousState;
            this._currentStateTime = previousStateTime;
            throw error;
        }
    }
    /**
     * 获取有限状态机状态。
     * @param stateType 有限状态机状态类型。
     * @returns 有限状态机状态。
     */
    hasState(stateType) {
        return this._stateMap.has(stateType);
    }
    /**
     * 获取有限状态机状态。
     * @param stateType 有限状态机状态类型。
     * @returns 有限状态机状态。
     */
    getState(state) {
        return this._stateMap.get(state);
    }
    /**
     * 获取有限状态机状态集合。
     * @returns 有限状态机状态集合。
     */
    getAllStates(outList) {
        if (!outList) {
            return [...this._stateMap.values()];
        }
        outList.length = 0;
        outList.push(...this._stateMap.values());
        return outList;
    }
    /**
     * 获取有限状态机数据。
     * @param key 有限状态机数据键。
     * @returns 有限状态机数据。
     */
    hasData(key) {
        if (!key) {
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if (!this._dataMap) {
            return false;
        }
        return this._dataMap.has(key);
    }
    /**
     * 获取有限状态机数据。
     * @param key 有限状态机数据键。
     * @returns 有限状态机数据。
     */
    getData(key) {
        if (!key) {
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if (!this._dataMap) {
            return null;
        }
        return this._dataMap.get(key);
    }
    /**
     * 设置有限状态机数据。
     * @param key 有限状态机数据键。
     * @param value 有限状态机数据。
     */
    setData(key, value) {
        if (!key) {
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if (!this._dataMap) {
            this._dataMap = new Map();
        }
        const oldData = this.getData(key);
        if (oldData) {
            ReferencePool.release(oldData);
        }
        this._dataMap.set(key, value);
    }
    /**
     * 移除有限状态机数据。
     * @param key 有限状态机数据键。
     * @returns 是否移除成功。
     */
    removeData(key) {
        if (!key) {
            throw new FlFrameworkException("FSM data key is invalid.");
        }
        if (!this._dataMap) {
            return false;
        }
        const oldData = this.getData(key);
        if (oldData) {
            ReferencePool.release(oldData);
        }
        return this._dataMap.delete(key);
    }
    /**
     * 更新有限状态机。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    update(elapseSeconds, realElapseSeconds) {
        if (!this._currentState) {
            return;
        }
        this._currentStateTime += elapseSeconds;
        this._currentState.onUpdate(this, elapseSeconds, realElapseSeconds);
    }
    /**
     * 销毁有限状态机。
     */
    shutdown() {
        ReferencePool.release(this);
    }
    changeState(stateType) {
        if (!this._currentState) {
            throw new FlFrameworkException("FSM current state is invalid.");
        }
        const state = this.getState(stateType);
        if (!state) {
            throw new FlFrameworkException("FSM state is invalid.");
        }
        const previousState = this._currentState;
        const previousStateTime = this._currentStateTime;
        previousState.onExit(this, false);
        this._currentStateTime = 0;
        this._currentState = state;
        try {
            state.onEnter(this);
        }
        catch (error) {
            this._currentState = previousState;
            this._currentStateTime = previousStateTime;
            throw error;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:16:23
 * @LastEditTime: 2026-03-27 20:35:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\fsm\fsm-module.ts
 * @Description: 有限状态机模块实现。
 */
/**
 * 有限状态机模块。
 * 负责创建、查询、更新和销毁框架内的所有状态机实例。
 */
class FsmModule extends FLFrameworkModule {
    /**
     * 初始化状态机模块。
     */
    init() {
    }
    /**
     * 销毁状态机模块。
     */
    destroy() {
        this.shutdown();
    }
    _fsmMap;
    _tempFsmList;
    constructor() {
        super();
        this._fsmMap = new Map();
        this._tempFsmList = [];
    }
    /**
     * 获取框架模块优先级。
     * 优先级较高的模块会更早执行更新，关闭时更晚销毁。
     * @returns 模块优先级。
     */
    get priority() {
        return 60;
    }
    /**
     * 获取当前已创建的有限状态机数量。
     * @returns 状态机数量。
     */
    get count() {
        return this._fsmMap.size;
    }
    /**
     * 轮询有限状态机。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
     */
    update(elapseSeconds, realElapseSeconds) {
        this._tempFsmList.length = 0;
        if (this._fsmMap.size <= 0) {
            return;
        }
        this._fsmMap.forEach((fsm) => {
            this._tempFsmList.push(fsm);
        });
        for (let i = 0; i < this._tempFsmList.length; i++) {
            const fsm = this._tempFsmList[i];
            fsm.update(elapseSeconds, realElapseSeconds);
        }
    }
    /**
     * 关闭有限状态机管理器。
     */
    shutdown() {
        let shutdownError = null;
        this._fsmMap.forEach((fsm) => {
            try {
                fsm.shutdown();
            }
            catch (error) {
                shutdownError ??= error;
            }
        });
        this._fsmMap.clear();
        this._tempFsmList.length = 0;
        if (shutdownError != null) {
            throw shutdownError;
        }
    }
    /**
     * 检查指定类型和名称的状态机是否存在。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 是否存在匹配的状态机。
     */
    hasFsm(type, name) {
        return this.internalHasFsm(new TypeNamePair(type, name));
    }
    /**
     * 获取指定类型和名称的状态机。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 状态机实例；不存在时返回 `null`。
     */
    getFsm(type, name) {
        return this.internalGetFsm(new TypeNamePair(type, name));
    }
    /**
     * 获取全部状态机。
     * @param outList 可复用的输出数组。
     * @returns 全部状态机列表。
     */
    getAllFsms(outList) {
        if (!outList) {
            return [...this._fsmMap.values()];
        }
        outList.length = 0;
        outList.push(...this._fsmMap.values());
        return outList;
    }
    /**
     * 创建状态机。
     * @param owner 状态机 Owner。
     * @param name 状态机名称，省略时使用默认名称。
     * @param states 状态集合。
     * @returns 创建后的状态机实例。
     */
    createFsm(owner, name, ...states) {
        let ownerType;
        let fsmName;
        if (!owner) {
            throw new FlFrameworkException("Owner must be provided when name is a string.");
        }
        ownerType = owner.constructor;
        if (typeof name === "string") {
            fsmName = name;
        }
        else {
            fsmName = ""; // 默认名称为空字符串
            states.unshift(name);
        }
        const typeNamePair = new TypeNamePair(ownerType, fsmName);
        if (this.hasFsm(ownerType, fsmName)) {
            throw new FlFrameworkException(`FSM ${typeNamePair.name} already exists.`);
        }
        const fsm = Fsm.create(fsmName, owner, ...states);
        this._fsmMap.set(typeNamePair, fsm);
        return fsm;
    }
    /**
     * 销毁状态机。
     * @param arg1 Owner 类型、状态机基类实例或状态机接口实例。
     * @param arg2 状态机名称，仅在按类型销毁时使用。
     * @returns 是否成功销毁。
     */
    destroyFsm(arg1, arg2) {
        if (arg1 instanceof FsmBase) {
            return this.internalDestroyFsm(new TypeNamePair(arg1.ownerType, arg1.name));
        }
        else if (typeof arg1 === "function" && typeof arg2 === "string") {
            return this.internalDestroyFsm(new TypeNamePair(arg1, arg2));
        }
        else if (typeof arg1 === "function" && arg2 === undefined) {
            return this.internalDestroyFsm(new TypeNamePair(arg1, ""));
        }
        throw new FlFrameworkException("Invalid arguments for destroyFsm.");
    }
    /**
     * 检查内部状态机表中是否存在指定键。
     * @param type 状态机语义键。
     * @returns 是否存在。
     */
    internalHasFsm(type) {
        return this.findTypeNamePair(type) != null;
    }
    /**
     * 获取内部状态机实例。
     * @param type 状态机语义键。
     * @returns 状态机实例；不存在时返回 `null`。
     */
    internalGetFsm(type) {
        const fsmKey = this.findTypeNamePair(type);
        return fsmKey ? this._fsmMap.get(fsmKey) : null;
    }
    /**
     * 销毁内部状态机实例。
     * @param type 状态机语义键。
     * @returns 是否成功销毁。
     */
    internalDestroyFsm(type) {
        const fsmKey = this.findTypeNamePair(type);
        if (!fsmKey) {
            return false;
        }
        const fsm = this._fsmMap.get(fsmKey);
        if (!fsm) {
            return false;
        }
        let destroyError = null;
        try {
            fsm.shutdown();
        }
        catch (error) {
            destroyError = error;
        }
        const deleted = this._fsmMap.delete(fsmKey);
        if (destroyError != null) {
            throw destroyError;
        }
        return deleted;
    }
    /**
     * 根据语义键查找已注册的实际键实例。
     * @param typeNamePair 状态机语义键。
     * @returns 实际存储的键；未找到时返回 `null`。
     */
    findTypeNamePair(typeNamePair) {
        for (const key of this._fsmMap.keys()) {
            if (key.equals(typeNamePair)) {
                return key;
            }
        }
        return null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-12 19:48:54
 * @LastEditTime: 2025-04-21 19:51:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\fsm\index.ts
 * @Description:
 */

var index$m = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FsmBase: FsmBase,
    FsmModule: FsmModule,
    FsmState: FsmState
});

/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:21:01
 * @LastEditTime: 2025-03-31 17:22:13
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\base-event-args.ts
 * @Description:
 */
class BaseEventArgs extends Identifiable {
    static EVENT_ID = BaseEventArgs.typeId;
    /**
     * 事件类型编号
     */
    get id() {
        return this.typeId;
    }
    ;
}

/*
 * @Author: Feeling
 * @Date: 2025-03-19 16:29:20
 * @LastEditTime: 2025-03-20 09:30:51
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\event\game-event-args.ts
 * @Description: 游戏逻辑事件基类。
 */
class GameEventArgs extends BaseEventArgs {
}

class FLFrameworkLinkedListRange {
    _first;
    _terminal;
    constructor(first, terminal) {
        if (!first || !terminal || first === terminal) {
            throw new FlFrameworkException("first and terminal must be not null and not equal");
        }
        this._first = first;
        this._terminal = terminal;
    }
    get isValid() {
        return !!this._first && !!this._terminal && this._first !== this._terminal;
    }
    get first() {
        return this._first;
    }
    get terminal() {
        return this._terminal;
    }
    get count() {
        if (!this.isValid) {
            return 0;
        }
        let count = 0;
        for (let node = this._first; node !== this._terminal; node = node.next) {
            count++;
        }
        return count;
    }
    contains(node) {
        if (!this.isValid) {
            return false;
        }
        for (let n = this._first; n && n !== this._terminal; n = n.next) {
            if (n.value === node) {
                return true;
            }
        }
        return false;
    }
    get enumerator() {
        return new Enumerator(this);
    }
    *[Symbol.iterator]() {
        for (let current = this._first; current && current !== this._terminal; current = current.next) {
            yield current.value;
        }
    }
}
class Enumerator {
    _frameworkLinkedListRange;
    _current;
    _currentValue;
    constructor(frameworkLinkedListRange) {
        if (!frameworkLinkedListRange) {
            throw new FlFrameworkException("frameworkLinkedListRange must be not null");
        }
        this._frameworkLinkedListRange = frameworkLinkedListRange;
        this._current = frameworkLinkedListRange.first;
        this._currentValue = this._current.value;
    }
    get current() {
        return this._currentValue;
    }
    moveNext() {
        if (!this._current || this._current === this._frameworkLinkedListRange.terminal) {
            return false;
        }
        this._current = this._current.next;
        if (!this._current || this._current === this._frameworkLinkedListRange.terminal) {
            return false;
        }
        this._currentValue = this._current.value;
        return true;
    }
    reset() {
        this._current = this._frameworkLinkedListRange.first;
        this._currentValue = this._current.value;
    }
    *[Symbol.iterator]() {
        let current = this._current || null;
        if (!current) {
            return;
        }
        while (current !== null && current !== this._frameworkLinkedListRange.terminal) {
            yield current.value;
            current = current.next;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-19 11:42:56
 * @LastEditTime: 2025-03-23 12:49:40
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\core\fl-framework-multi-map.ts
 * @Description: 游戏框架多值字典类。
 */
class FLFrameworkMultiMap {
    _linkedList;
    _keyMap;
    constructor() {
        this._linkedList = new FLFrameworkLinkedList();
        this._keyMap = new Map();
    }
    get count() {
        return this._keyMap.size;
    }
    get(key) {
        return this._keyMap.get(key);
    }
    clear() {
        this._keyMap.clear();
        this._linkedList.clear();
    }
    contains(key, value) {
        if (value) {
            if (!this._keyMap.has(key)) {
                return false;
            }
            return this._keyMap.get(key).contains(value);
        }
        return this._keyMap.has(key);
    }
    add(key, value) {
        if (this._keyMap.has(key)) {
            this._linkedList.addBefore(this._keyMap.get(key).terminal, value);
        }
        else {
            const first = this._linkedList.addLast(value);
            const terminal = this._linkedList.addLast(null);
            const linkedListRange = new FLFrameworkLinkedListRange(first, terminal);
            this._keyMap.set(key, linkedListRange);
        }
    }
    remove(key, value) {
        if (value) {
            const linkedListRange = this._keyMap.get(key);
            if (!linkedListRange) {
                return false;
            }
            for (let current = linkedListRange.first; current != null && current != linkedListRange.terminal; current = current.next) {
                if (current.value === value) {
                    const isFirst = linkedListRange.first === current;
                    const next = current.next;
                    if (linkedListRange.terminal === next && isFirst) {
                        this._linkedList.remove(current);
                        this._linkedList.remove(linkedListRange.terminal);
                        this._keyMap.delete(key);
                        return true;
                    }
                    if (isFirst) {
                        this._keyMap.set(key, new FLFrameworkLinkedListRange(next, linkedListRange.terminal));
                    }
                    this._linkedList.remove(current);
                    return true;
                }
            }
        }
        return false;
    }
    removeAll(key) {
        if (this._keyMap.has(key)) {
            const linkedListRange = this._keyMap.get(key);
            this._keyMap.delete(key);
            let current = linkedListRange.first;
            while (current != null) {
                let next = current != linkedListRange.terminal ? current.next : null;
                this._linkedList.remove(current);
                current = next;
            }
            return true;
        }
        return false;
    }
    *[Symbol.iterator]() {
        for (const [key, value] of this._keyMap) {
            yield { key, value };
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:28:08
 * @LastEditTime: 2025-03-19 14:33:32
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\event.ts
 * @Description:
 */
class FLEvent {
    _sender;
    _eventArgs;
    constructor() {
        this._sender = null;
        this._eventArgs = null;
    }
    get sender() {
        return this._sender;
    }
    get eventArgs() {
        return this._eventArgs;
    }
    static create(sender, eventArgs) {
        let event = ReferencePool.acquire((FLEvent));
        event._sender = sender;
        event._eventArgs = eventArgs;
        return event;
    }
    clear() {
        this._sender = null;
        this._eventArgs = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:22:22
 * @LastEditTime: 2025-03-19 23:17:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\event-pool.ts
 * @Description:
 */
class EventPool {
    _eventHandlerMap;
    _eventQueue;
    _cacheNodeMap;
    _tempNodeMap;
    _eventPoolModeType;
    _defaultEventHandler;
    constructor(eventPoolModeType) {
        this._eventHandlerMap = new FLFrameworkMultiMap();
        this._eventQueue = new Queue();
        this._cacheNodeMap = new Map();
        this._tempNodeMap = new Map();
        this._eventPoolModeType = eventPoolModeType;
        this._defaultEventHandler = null;
    }
    get eventHandlerCount() {
        return this._eventHandlerMap.count;
    }
    get eventCount() {
        return this._eventQueue.size;
    }
    /**
     * @description: 轮询事件发送。
     * @param {number} elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param {number} realElapseSeconds 真实流逝时间，以秒为单位。
     * @return {*}
     */
    update(elapseSeconds, realElapseSeconds) {
        if (this._eventQueue.size > 0) {
            let updateError = null;
            let event;
            while (this._eventQueue.size > 0) {
                event = this._eventQueue.dequeue();
                try {
                    this.handleEvent(event.sender, event.eventArgs);
                }
                catch (error) {
                    updateError ??= error;
                }
                finally {
                    ReferencePool.release(event);
                }
            }
            if (updateError != null) {
                throw updateError;
            }
        }
    }
    shutDown() {
        this.clear();
        this._eventHandlerMap.clear();
        this._cacheNodeMap.clear();
        this._tempNodeMap.clear();
        this._defaultEventHandler = null;
    }
    clear() {
        while (this._eventQueue.size > 0) {
            const event = this._eventQueue.dequeue();
            if (!event) {
                continue;
            }
            if (event.eventArgs) {
                ReferencePool.release(event.eventArgs);
            }
            ReferencePool.release(event);
        }
    }
    getCount(id) {
        const range = this._eventHandlerMap.get(id);
        return range ? range.count : 0;
    }
    check(id, handler) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        return this._eventHandlerMap.contains(id, handler);
    }
    /**
     * @description: 订阅事件处理函数。
     * @param {number} id 事件类型编号。
     * @param {FLEventHandler<T>} handler 要订阅的事件处理函数。
     * @return {*}
     */
    subscribe(id, handler) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (!this._eventHandlerMap.contains(id)) {
            this._eventHandlerMap.add(id, handler);
        }
        else if ((this._eventPoolModeType & 2 /* EventPoolModeType.AllowMultiHandler */) !== 2 /* EventPoolModeType.AllowMultiHandler */) {
            throw new FlFrameworkException(`Event ${id.description} not allow multi handler.`);
        }
        else if ((this._eventPoolModeType & 4 /* EventPoolModeType.AllowDuplicateHandler */) !== 4 /* EventPoolModeType.AllowDuplicateHandler */ && this.check(id, handler)) {
            throw new FlFrameworkException(`Event ${id.description} not allow duplicate handler.`);
        }
        else {
            this._eventHandlerMap.add(id, handler);
        }
    }
    /**
     * @description: 取消订阅事件处理函数。
     * @param {number} id 事件类型编号。
     * @param {FLEventHandler<T>} handler 要取消订阅的事件处理函数。
     * @return {*}
     */
    unsubscribe(id, handler) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (this._cacheNodeMap.size > 0) {
            this._cacheNodeMap.forEach((node, key) => {
                if (node && node.value === handler) {
                    this._tempNodeMap.set(key, node.next);
                }
            });
            if (this._tempNodeMap.size > 0) {
                this._tempNodeMap.forEach((node, key) => {
                    this._cacheNodeMap.set(key, node);
                });
                this._tempNodeMap.clear();
            }
        }
        if (!this._eventHandlerMap.remove(id, handler)) {
            throw new FlFrameworkException(`Event ${id.description} not exists specified handler.`);
        }
    }
    /**
     * @description: 设置默认事件处理函数。
     * @param {FLEventHandler<T>} handler 要设置的默认事件处理函数。
     * @return {*}
     */
    setDefaultHandler(handler) {
        this._defaultEventHandler = handler;
    }
    /**
     * @description: 发送事件。(下一帧触发)
     * @param {Object} sender 事件发送者。
     * @param {T} eventArgs 事件参数。
     * @return {*}
     */
    fire(sender, eventArgs) {
        if (!eventArgs) {
            throw new FlFrameworkException("Event args is invalid.");
        }
        let event = FLEvent.create(sender, eventArgs);
        this._eventQueue.enqueue(event);
    }
    /**
     * @description: 发送事件。(立即触发)
     * @param {Object} sender 事件发送者。
     * @param {T} eventArgs 事件参数。
     * @return {*}
     */
    fireNow(sender, eventArgs) {
        if (!eventArgs) {
            throw new FlFrameworkException("Event args is invalid.");
        }
        this.handleEvent(sender, eventArgs);
    }
    handleEvent(sender, eventArgs) {
        let noHandlerException = false;
        try {
            const range = this._eventHandlerMap.get(eventArgs.id);
            if (range) {
                let current = range.first;
                while (current != null && current != range.terminal) {
                    this._cacheNodeMap.set(eventArgs, current !== range.terminal ? current.next : null);
                    if (current.value) {
                        try {
                            current.value(sender, eventArgs);
                        }
                        catch (error) {
                            FLLogger.error(`Event handler execution failed: ${eventArgs.id.description ?? "unknown-event"}`, error);
                        }
                    }
                    current = this._cacheNodeMap.get(eventArgs);
                }
                this._cacheNodeMap.delete(eventArgs);
            }
            else if (this._defaultEventHandler) {
                try {
                    this._defaultEventHandler(sender, eventArgs);
                }
                catch (error) {
                    FLLogger.error(`Default event handler execution failed: ${eventArgs.id.description ?? "unknown-event"}`, error);
                }
            }
            else if ((this._eventPoolModeType & 1 /* EventPoolModeType.AllowNoHandler */) === 0) {
                noHandlerException = true;
            }
        }
        finally {
            ReferencePool.release(eventArgs);
        }
        if (noHandlerException) {
            throw new FlFrameworkException(`Event ${eventArgs.id.description} not allow no handler.`);
        }
    }
}

class EventModule extends FLFrameworkModule {
    _eventPool;
    constructor() {
        super();
        this._eventPool = new EventPool(1 /* EventPoolModeType.AllowNoHandler */ | 2 /* EventPoolModeType.AllowMultiHandler */);
    }
    init() {
    }
    destroy() {
        this.shutdown();
    }
    get eventHandlerCount() {
        return this._eventPool.eventHandlerCount;
    }
    get eventCount() {
        return this._eventPool.eventCount;
    }
    get priority() {
        return 100;
    }
    /**
     * 轮询事件
     * @param elapseSeconds 逻辑流逝时间
     * @param realElapseSeconds 真实流逝时间
     */
    update(elapseSeconds, realElapseSeconds) {
        this._eventPool.update(elapseSeconds, realElapseSeconds);
    }
    shutdown() {
        this._eventPool.shutDown();
    }
    /**
     * 获取事件处理器数量
     * @param id 事件id
     */
    count(id) {
        return this._eventPool.getCount(id);
    }
    /**
     * 检查事件处理器是否存在
     * @param id 事件id
     * @param handler 事件处理器
     */
    check(id, handler) {
        return this._eventPool.check(id, handler);
    }
    /**
     * 订阅事件处理函数。
     * @param id
     * @param handler
     */
    subscribe(id, handler) {
        this._eventPool.subscribe(id, handler);
    }
    /**
     * 移除事件处理函数。
     * @param id
     * @param handler
     */
    unsubscribe(id, handler) {
        this._eventPool.unsubscribe(id, handler);
    }
    /**
     * 设置默认事件处理函数。
     * @param handler
     */
    setDefaultHandler(handler) {
        this._eventPool.setDefaultHandler(handler);
    }
    /**
     * 触发事件。(下一帧触发)
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fire(sender, eventArgs) {
        this._eventPool.fire(sender, eventArgs);
    }
    /**
     * 触发事件。(立即触发)
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fireNow(sender, eventArgs) {
        this._eventPool.fireNow(sender, eventArgs);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-20 22:49:43
 * @LastEditTime: 2025-04-21 20:09:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\event\index.ts
 * @Description:
 */

var index$l = /*#__PURE__*/Object.freeze({
    __proto__: null,
    EventModule: EventModule,
    GameEventArgs: GameEventArgs
});

/**
 * Bundle 释放策略。
 */
var FLBundleReleasePolicy;
(function (FLBundleReleasePolicy) {
    /**
     * 常驻策略。
     * 不参与自动卸载，也不允许在非强制模式下手动卸载。
     */
    FLBundleReleasePolicy["Persistent"] = "Persistent";
    /**
     * 空闲卸载策略。
     * 在逻辑引用归零并达到空闲窗口后允许自动卸载。
     */
    FLBundleReleasePolicy["IdleUnload"] = "IdleUnload";
    /**
     * 仅手动卸载策略。
     * 不参与自动卸载，只允许业务显式触发 bundle release。
     */
    FLBundleReleasePolicy["ManualOnly"] = "ManualOnly";
})(FLBundleReleasePolicy || (FLBundleReleasePolicy = {}));

/**
 * 资源记录状态。
 */
var FLAssetRecordState;
(function (FLAssetRecordState) {
    /**
     * 已加载，但当前还没有被任何 scope 持有。
     */
    FLAssetRecordState[FLAssetRecordState["Loaded"] = 0] = "Loaded";
    /**
     * 当前正被一个或多个 scope 持有。
     */
    FLAssetRecordState[FLAssetRecordState["Retained"] = 1] = "Retained";
    /**
     * 当前没有活跃引用，但仍保留在缓存中等待后续释放策略处理。
     */
    FLAssetRecordState[FLAssetRecordState["Idle"] = 2] = "Idle";
    /**
     * 资源记录已经被释放或移除。
     */
    FLAssetRecordState[FLAssetRecordState["Released"] = 3] = "Released";
})(FLAssetRecordState || (FLAssetRecordState = {}));

class FLAssetLease {
    _onRelease;
    _isReleased = false;
    assetKey;
    asset;
    scopeId;
    constructor(assetKey, asset, scopeId, _onRelease) {
        this._onRelease = _onRelease;
        this.assetKey = assetKey;
        this.asset = asset;
        this.scopeId = scopeId;
    }
    get isReleased() {
        return this._isReleased;
    }
    markReleased() {
        this._isReleased = true;
    }
    release() {
        if (this._isReleased) {
            return false;
        }
        const released = this._onRelease();
        if (released) {
            this.markReleased();
        }
        return released;
    }
}

class FLAssetRecord {
    _ownerRefCounts = new Map();
    _parentAssetKeys = new Set();
    _state = FLAssetRecordState.Loaded;
    _lastAccessTime = Date.now();
    _releasedAt = null;
    _asset;
    _isBackendRetained = false;
    assetKey;
    bundleName;
    assetName;
    kind;
    typeName;
    constructor(assetKey, bundleName, assetName, kind, typeName, asset) {
        this.assetKey = assetKey;
        this.bundleName = bundleName;
        this.assetName = assetName;
        this.kind = kind;
        this.typeName = typeName;
        this._asset = asset;
    }
    get asset() {
        return this._asset;
    }
    get state() {
        return this._state;
    }
    get isBackendRetained() {
        return this._isBackendRetained;
    }
    get refCount() {
        let total = 0;
        for (const count of this._ownerRefCounts.values()) {
            total += count;
        }
        return total;
    }
    get isHistoryRecord() {
        return this._state === FLAssetRecordState.Released;
    }
    get ownerScopeIds() {
        return Array.from(this._ownerRefCounts.keys());
    }
    get parentAssetKeys() {
        return Array.from(this._parentAssetKeys.values());
    }
    get lastAccessTime() {
        return this._lastAccessTime;
    }
    get releasedAt() {
        return this._releasedAt;
    }
    updateAsset(asset) {
        this._asset = asset;
        if (!asset) {
            this._isBackendRetained = false;
        }
        this.touch();
        if (asset && this._state === FLAssetRecordState.Released) {
            this.setState(this.refCount > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Loaded);
        }
        if (!asset && this.refCount <= 0) {
            this.enterReleasedHistory();
            return;
        }
        if (this.refCount <= 0) {
            this.setState(FLAssetRecordState.Loaded);
        }
    }
    setBackendRetained(value) {
        this._isBackendRetained = value;
        this.touch();
    }
    setParentAssetKeys(parentAssetKeys) {
        this._parentAssetKeys.clear();
        for (const parentAssetKey of parentAssetKeys) {
            if (!parentAssetKey) {
                continue;
            }
            this._parentAssetKeys.add(parentAssetKey);
        }
        this.touch();
    }
    retain(scopeId) {
        const refCountBefore = this.refCount;
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        this._ownerRefCounts.set(scopeId, currentCount + 1);
        const refCountAfter = refCountBefore + 1;
        this.touch();
        this.setState(FLAssetRecordState.Retained);
        return { refCountBefore, refCountAfter };
    }
    release(scopeId) {
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        if (currentCount <= 0) {
            return {
                refCountAfter: this.refCount,
                refCountBefore: this.refCount,
                released: false
            };
        }
        const refCountBefore = this.refCount;
        if (currentCount === 1) {
            this._ownerRefCounts.delete(scopeId);
        }
        else {
            this._ownerRefCounts.set(scopeId, currentCount - 1);
        }
        const refCountAfter = refCountBefore - 1;
        this.touch();
        this.setState(refCountAfter > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Idle);
        return { refCountBefore, refCountAfter, released: true };
    }
    releaseScope(scopeId) {
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        if (currentCount <= 0) {
            return {
                refCountAfter: this.refCount,
                refCountBefore: this.refCount,
                releasedCount: 0
            };
        }
        const refCountBefore = this.refCount;
        this._ownerRefCounts.delete(scopeId);
        const refCountAfter = refCountBefore - currentCount;
        this.touch();
        this.setState(refCountAfter > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Idle);
        return { refCountBefore, refCountAfter, releasedCount: currentCount };
    }
    markReleased() {
        this._ownerRefCounts.clear();
        this._parentAssetKeys.clear();
        this._isBackendRetained = false;
        this.enterReleasedHistory();
    }
    toInfo() {
        return {
            asset: this._asset,
            assetKey: this.assetKey,
            assetName: this.assetName,
            bundleName: this.bundleName,
            isHistoryRecord: this.isHistoryRecord,
            isBackendRetained: this._isBackendRetained,
            kind: this.kind,
            lastAccessTime: this._lastAccessTime,
            ownerScopeIds: this.ownerScopeIds,
            parentAssetKeys: this.parentAssetKeys,
            refCount: this.refCount,
            releasedAt: this._releasedAt,
            state: this._state,
            typeName: this.typeName
        };
    }
    enterReleasedHistory() {
        this._state = FLAssetRecordState.Released;
        this._releasedAt = Date.now();
        this._lastAccessTime = this._releasedAt;
    }
    setState(state) {
        this._state = state;
        if (state !== FLAssetRecordState.Released) {
            this._releasedAt = null;
        }
    }
    touch() {
        this._lastAccessTime = Date.now();
    }
}

class FLAssetScope {
    _onDispose;
    _isDisposed = false;
    id;
    name;
    constructor(id, name, _onDispose) {
        this._onDispose = _onDispose;
        this.id = id;
        this.name = name;
    }
    get isDisposed() {
        return this._isDisposed;
    }
    markDisposed() {
        this._isDisposed = true;
    }
    dispose() {
        if (this._isDisposed) {
            return false;
        }
        return this._onDispose(this.id);
    }
}

class FLBundleRecord {
    _assetKeys = new Set();
    _bundle = null;
    _lastAccessTime = Date.now();
    _policy;
    _refCount = 0;
    bundleName;
    constructor(bundleName, bundle = null, policy = FLBundleReleasePolicy.IdleUnload) {
        this.bundleName = bundleName;
        this._bundle = bundle;
        this._policy = policy;
    }
    get refCount() {
        return this._refCount;
    }
    get bundle() {
        return this._bundle;
    }
    get lastAccessTime() {
        return this._lastAccessTime;
    }
    get policy() {
        return this._policy;
    }
    get assetKeys() {
        return Array.from(this._assetKeys.values());
    }
    setPolicy(policy) {
        this._policy = policy;
        this.touch();
    }
    updateBundle(bundle) {
        if (bundle) {
            this._bundle = bundle;
        }
        this.touch();
    }
    clearBundle() {
        this._bundle = null;
        this.touch();
    }
    addAssetKey(assetKey) {
        this._assetKeys.add(assetKey);
        this.touch();
    }
    removeAssetKey(assetKey) {
        if (!this._assetKeys.delete(assetKey)) {
            return;
        }
        this.touch();
    }
    retain() {
        const refCountBefore = this._refCount;
        this._refCount++;
        this.touch();
        return { refCountBefore, refCountAfter: this._refCount };
    }
    release() {
        if (this._refCount <= 0) {
            return {
                refCountAfter: this._refCount,
                refCountBefore: this._refCount,
                released: false
            };
        }
        const refCountBefore = this._refCount;
        this._refCount--;
        this.touch();
        return { refCountBefore, refCountAfter: this._refCount, released: true };
    }
    canAutoRelease() {
        return !!this._bundle && this._refCount <= 0 && this._policy === FLBundleReleasePolicy.IdleUnload;
    }
    canManualRelease(force = false) {
        if (!this._bundle || this._refCount > 0) {
            return false;
        }
        if (force) {
            return true;
        }
        return this._policy !== FLBundleReleasePolicy.Persistent;
    }
    toInfo(activeAssetKeys = [], assetKeys = this.assetKeys, retainedAssetKeys = [], isUnloadable = false) {
        return {
            activeAssetKeys,
            assetKeys,
            bundle: this._bundle,
            bundleName: this.bundleName,
            isUnloadable,
            lastAccessTime: this._lastAccessTime,
            policy: this._policy,
            retainedAssetKeys,
            refCount: this._refCount
        };
    }
    touch() {
        this._lastAccessTime = Date.now();
    }
}

class EmptyAssetReleaseBackend {
    releaseAsset(_asset) { }
    releaseBundle(_bundleName, _bundle) { }
    retainAsset(_asset) { }
    retainBundle(_bundleName, _bundle) { }
}
/**
 * 框架资源模块。
 * 在原有加载与缓存能力之上，增加资源作用域、逻辑持有与 bundle 引用管理能力。
 */
class FLAssetModule extends FLFrameworkModule {
    _assetHelper = null;
    _releaseBackend = new EmptyAssetReleaseBackend();
    _assetCache = new Map();
    _assetAliasCache = new Map();
    _assetAliasSourceMap = new Map();
    _assetRecordMap = new Map();
    _bundleRecordMap = new Map();
    _assetScopeMap = new Map();
    _assetObjectKeyMap = new WeakMap();
    _assetLeaseMap = new Map();
    _assetDependencyMap = new Map();
    _assetReleaseCallbackMap = new Map();
    _bundleReleasePolicyMap = new Map();
    _diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
    _assetIdleReleaseSeconds = 0;
    _bundleIdleReleaseSeconds = 0;
    _defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
    _nextScopeId = 1;
    init() {
        this._assetCache.clear();
        this._assetAliasCache.clear();
        this._assetAliasSourceMap.clear();
        this._assetRecordMap.clear();
        this._bundleRecordMap.clear();
        this._assetScopeMap.clear();
        this._assetLeaseMap.clear();
        this._assetDependencyMap.clear();
        this._assetReleaseCallbackMap.clear();
        this._bundleReleasePolicyMap.clear();
        this._assetHelper = null;
        this._releaseBackend = new EmptyAssetReleaseBackend();
        this._diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
        this._assetIdleReleaseSeconds = 0;
        this._bundleIdleReleaseSeconds = 0;
        this._defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
        this._nextScopeId = 1;
    }
    destroy() {
        const errorCollector = new FLErrorCollector();
        try {
            for (const scope of Array.from(this._assetScopeMap.values())) {
                errorCollector.run(() => scope.dispose());
            }
            errorCollector.run(() => this.flushDestroyReleases());
            for (const record of this._assetRecordMap.values()) {
                errorCollector.run(() => record.markReleased());
            }
            for (const assetKey of Array.from(this._assetDependencyMap.keys())) {
                errorCollector.run(() => this.cleanupRuntimeAssetBinding(assetKey));
            }
            for (const assetKey of Array.from(this._assetReleaseCallbackMap.keys())) {
                errorCollector.run(() => this.runAssetReleaseCallbacks(assetKey));
            }
        }
        finally {
            this._assetCache.clear();
            this._assetAliasCache.clear();
            this._assetAliasSourceMap.clear();
            this._assetRecordMap.clear();
            this._bundleRecordMap.clear();
            this._assetScopeMap.clear();
            this._assetLeaseMap.clear();
            this._assetDependencyMap.clear();
            this._assetReleaseCallbackMap.clear();
            this._bundleReleasePolicyMap.clear();
            this._assetHelper = null;
            this._releaseBackend = new EmptyAssetReleaseBackend();
            this._diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
            this._assetIdleReleaseSeconds = 0;
            this._bundleIdleReleaseSeconds = 0;
            this._defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
        }
        errorCollector.throwIfAny();
    }
    /**
     * 判断当前资源模块是否已绑定资源加载辅助器。
     * @returns 已绑定时返回 `true`。
     */
    hasLoadAssetAgentHelper() {
        return this._assetHelper != null;
    }
    /**
     * 获取当前资源诊断历史保留配置。
     * @returns 当前诊断历史保留配置快照。
     */
    getDiagnosticsRetentionConfig() {
        return this.cloneDiagnosticsRetentionConfig();
    }
    /**
     * 设置已释放历史记录保留秒数。
     * 传入 `null` 表示恢复为“无限制时间窗口”的兼容默认行为。
     * @param seconds 历史保留秒数。
     */
    setDiagnosticsReleasedHistoryRetentionSeconds(seconds) {
        if (seconds != null && (!Number.isFinite(seconds) || seconds < 0)) {
            throw new FlFrameworkException("Diagnostics released history retention seconds is invalid.");
        }
        this._diagnosticsRetentionConfig = {
            ...this._diagnosticsRetentionConfig,
            releasedHistoryRetentionSeconds: seconds
        };
        this.pruneReleasedHistoryRecords();
    }
    /**
     * 设置已释放历史记录最大保留数量。
     * 传入 `null` 表示恢复为“无限制数量”的兼容默认行为。
     * @param count 最大历史记录数。
     */
    setDiagnosticsMaxReleasedHistoryCount(count) {
        if (count != null && (!Number.isInteger(count) || count < 0)) {
            throw new FlFrameworkException("Diagnostics max released history count is invalid.");
        }
        this._diagnosticsRetentionConfig = {
            ...this._diagnosticsRetentionConfig,
            maxReleasedHistoryCount: count
        };
        this.pruneReleasedHistoryRecords();
    }
    /**
     * 设置默认诊断快照是否包含已释放历史记录。
     * @param include 是否默认包含 released history。
     */
    setDiagnosticsDefaultIncludeReleasedHistory(include) {
        this._diagnosticsRetentionConfig = {
            ...this._diagnosticsRetentionConfig,
            defaultIncludeReleasedHistory: !!include
        };
    }
    addLoadAssetAgentHelper(helper) {
        this._assetHelper = helper;
    }
    setReleaseBackend(backend) {
        this._releaseBackend = backend ?? new EmptyAssetReleaseBackend();
    }
    /**
     * 设置资源空闲释放窗口。
     * @param seconds 资源在无逻辑引用后保留于框架缓存中的秒数，`0` 表示关闭自动清理。
     */
    setAssetIdleReleaseSeconds(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) {
            throw new FlFrameworkException("Asset idle release seconds is invalid.");
        }
        this._assetIdleReleaseSeconds = seconds;
    }
    /**
     * 设置 bundle 空闲清理窗口。
     * @param seconds bundle 在无逻辑引用后保留于框架缓存中的秒数，`0` 表示关闭自动清理。
     */
    setBundleIdleReleaseSeconds(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) {
            throw new FlFrameworkException("Bundle idle release seconds is invalid.");
        }
        this._bundleIdleReleaseSeconds = seconds;
    }
    /**
     * 设置默认 bundle 释放策略。
     * @param policy 默认释放策略。
     */
    setDefaultBundleReleasePolicy(policy) {
        this._defaultBundleReleasePolicy = policy;
        for (const [bundleName, bundleRecord] of this._bundleRecordMap.entries()) {
            if (this.isResourcesBundleName(bundleName) || this._bundleReleasePolicyMap.has(bundleName)) {
                continue;
            }
            bundleRecord.setPolicy(this.resolveBundleReleasePolicy(bundleName));
        }
    }
    /**
     * 为指定 bundle 设置释放策略。
     * @param bundleName bundle 名称。
     * @param policy 释放策略。
     */
    setBundleReleasePolicy(bundleName, policy) {
        const normalizedBundleName = this.validateBundleName(bundleName);
        if (this.isResourcesBundleName(normalizedBundleName) && policy !== FLBundleReleasePolicy.Persistent) {
            throw new FlFrameworkException("Resources bundle policy must remain Persistent.");
        }
        if (!this.isResourcesBundleName(normalizedBundleName)) {
            this._bundleReleasePolicyMap.set(normalizedBundleName, policy);
        }
        const bundleRecord = this._bundleRecordMap.get(normalizedBundleName);
        if (bundleRecord) {
            bundleRecord.setPolicy(this.resolveBundleReleasePolicy(normalizedBundleName));
        }
    }
    /**
     * 获取指定 bundle 当前生效的释放策略。
     * @param bundleName bundle 名称。
     * @returns 当前生效的释放策略。
     */
    getBundleReleasePolicy(bundleName) {
        return this.resolveBundleReleasePolicy(this.validateBundleName(bundleName));
    }
    /**
     * 显式释放指定 bundle。
     * @param bundleName bundle 名称。
     * @param force 是否跳过策略限制。
     * @returns 是否成功触发释放。
     */
    releaseBundle(bundleName, force = false) {
        const bundleRecord = this._bundleRecordMap.get(this.validateBundleName(bundleName));
        if (!bundleRecord) {
            return false;
        }
        return this.tryReleaseBundleRecord(bundleRecord, force);
    }
    /**
     * 显式释放当前未使用的 bundle。
     * @param force 是否跳过策略限制。
     * @returns 本次成功释放的 bundle 名称列表。
     */
    releaseUnusedBundles(force = false) {
        const releasedBundleNames = [];
        for (const bundleRecord of Array.from(this._bundleRecordMap.values())) {
            if (!this.tryReleaseBundleRecord(bundleRecord, force)) {
                continue;
            }
            releasedBundleNames.push(bundleRecord.bundleName);
        }
        releasedBundleNames.sort();
        return releasedBundleNames;
    }
    update(_elapseSeconds, _realElapseSec) {
        const now = Date.now();
        this.sweepIdleAssets(now);
        this.sweepIdleBundles(now);
        this.pruneReleasedHistoryRecords(now);
    }
    createAssetScope(name) {
        if (!name) {
            throw new FlFrameworkException("Asset scope name is invalid.");
        }
        const scopeId = `asset-scope-${this._nextScopeId++}`;
        const scope = new FLAssetScope(scopeId, name, this.disposeAssetScope.bind(this));
        this._assetScopeMap.set(scopeId, scope);
        return scope;
    }
    disposeAssetScope(scopeOrId) {
        const scopeId = this.resolveScopeId(scopeOrId);
        if (!scopeId) {
            return false;
        }
        const scope = this._assetScopeMap.get(scopeId);
        if (!scope) {
            return false;
        }
        scope.markDisposed();
        for (const record of this._assetRecordMap.values()) {
            const releaseResult = record.releaseScope(scopeId);
            if (releaseResult.releasedCount <= 0) {
                continue;
            }
            this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
            this.releaseTrackedLeases(record.assetKey, scopeId);
        }
        this._assetScopeMap.delete(scopeId);
        return true;
    }
    getAsset(assetNameOrBundleName, assetName, assetType) {
        if (!assetNameOrBundleName) {
            throw new FlFrameworkException("Asset name is invalid.");
        }
        if (assetName === undefined) {
            return this._assetAliasCache.get(assetNameOrBundleName) ?? null;
        }
        const scopedKey = this.createScopedAssetCacheKey(assetNameOrBundleName, assetName, assetType);
        return this._assetCache.get(scopedKey) ?? null;
    }
    retainLoadedAsset(assetOrKey, scopeOrId) {
        const scopeId = this.resolveScopeId(scopeOrId);
        if (!scopeId) {
            throw new FlFrameworkException("Asset scope is invalid.");
        }
        const scope = this._assetScopeMap.get(scopeId);
        if (!scope || scope.isDisposed) {
            throw new FlFrameworkException(`Asset scope ${scopeId} is invalid.`);
        }
        const record = this.resolveAssetRecord(assetOrKey);
        if (!record || !record.asset) {
            return null;
        }
        const retainResult = record.retain(scopeId);
        this.afterRecordRetain(record, retainResult.refCountBefore, retainResult.refCountAfter);
        let lease;
        lease = new FLAssetLease(record.assetKey, record.asset, scopeId, () => this.releaseAsset(lease));
        this.registerTrackedLease(lease);
        return lease;
    }
    releaseAsset(assetOrLease, scopeOrId) {
        if (assetOrLease instanceof FLAssetLease) {
            const record = this._assetRecordMap.get(assetOrLease.assetKey);
            if (!record) {
                return false;
            }
            const releaseResult = record.release(assetOrLease.scopeId);
            if (!releaseResult.released) {
                return false;
            }
            this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
            this.unregisterTrackedLease(assetOrLease);
            assetOrLease.markReleased();
            return true;
        }
        const record = this.resolveAssetRecord(assetOrLease);
        if (!record) {
            return false;
        }
        const scopeId = scopeOrId ? this.resolveScopeId(scopeOrId) : this.tryResolveSingleOwnerScopeId(record);
        if (!scopeId) {
            return false;
        }
        const releaseResult = record.release(scopeId);
        if (!releaseResult.released) {
            return false;
        }
        this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
        this.releaseOneTrackedLease(record.assetKey, scopeId);
        return true;
    }
    getAssetRecordInfo(assetKey) {
        if (!assetKey) {
            throw new FlFrameworkException("Asset key is invalid.");
        }
        return this._assetRecordMap.get(assetKey)?.toInfo() ?? null;
    }
    getBundleRecordInfo(bundleName) {
        if (bundleName == null) {
            throw new FlFrameworkException("Bundle name is invalid.");
        }
        const bundleRecord = this._bundleRecordMap.get(bundleName);
        if (!bundleRecord) {
            return null;
        }
        return this.buildBundleRecordInfo(bundleRecord);
    }
    getScopeInfo(scopeId) {
        if (!scopeId) {
            throw new FlFrameworkException("Asset scope id is invalid.");
        }
        const scope = this._assetScopeMap.get(scopeId);
        if (!scope) {
            return null;
        }
        const assetKeys = [];
        for (const record of this._assetRecordMap.values()) {
            if (record.ownerScopeIds.includes(scopeId)) {
                assetKeys.push(record.assetKey);
            }
        }
        assetKeys.sort();
        return {
            assetKeys,
            id: scope.id,
            isDisposed: scope.isDisposed,
            name: scope.name
        };
    }
    dumpAssetGraph() {
        return Array.from(this._assetRecordMap.values())
            .map((record) => record.toInfo())
            .sort((a, b) => a.assetKey.localeCompare(b.assetKey));
    }
    dumpBundleGraph() {
        return Array.from(this._bundleRecordMap.values())
            .map((record) => this.buildBundleRecordInfo(record))
            .sort((a, b) => a.bundleName.localeCompare(b.bundleName));
    }
    dumpDiagnosticsSnapshot(options) {
        const snapshotOptions = this.resolveDiagnosticsSnapshotOptions(options);
        const assetGraph = this.buildSnapshotAssetGraph(snapshotOptions);
        const bundleGraph = this.buildSnapshotBundleGraph(assetGraph);
        const scopeInfos = this.dumpScopeInfos();
        const historySummary = snapshotOptions.includeHistorySummary ? this.buildDiagnosticsHistorySummary() : null;
        const backendRetainedIdleAssetKeys = assetGraph
            .filter((item) => item.isBackendRetained && item.refCount <= 0)
            .map((item) => item.assetKey)
            .sort((a, b) => a.localeCompare(b));
        const unloadBlockedBundleNames = bundleGraph
            .filter((item) => !!item.bundle && !item.isUnloadable)
            .map((item) => item.bundleName)
            .sort((a, b) => a.localeCompare(b));
        return {
            assetGraph,
            backendRetainedIdleAssetKeys,
            bundleGraph,
            historySummary,
            retentionConfig: this.cloneDiagnosticsRetentionConfig(),
            scopeInfos,
            summary: {
                currentRecordCount: assetGraph.filter((item) => !item.isHistoryRecord).length,
                historyRecordCount: assetGraph.filter((item) => item.isHistoryRecord).length,
                activeAssetCount: assetGraph.filter((item) => !!item.asset).length,
                assetCount: assetGraph.length,
                backendRetainedAssetCount: assetGraph.filter((item) => item.isBackendRetained).length,
                backendRetainedIdleAssetCount: backendRetainedIdleAssetKeys.length,
                bundleCount: bundleGraph.length,
                idleAssetCount: assetGraph.filter((item) => item.refCount <= 0).length,
                loadedBundleCount: bundleGraph.filter((item) => !!item.bundle).length,
                retainedAssetCount: assetGraph.filter((item) => item.refCount > 0).length,
                scopeCount: scopeInfos.length,
                unloadableBundleCount: bundleGraph.filter((item) => item.isUnloadable).length
            },
            unloadBlockedBundleNames
        };
    }
    /**
     * 注册运行时动态创建的资源对象。
     * 用于把 remote 派生资源、运行时生成资源接入 framework ownership 管理。
     * @param assetName 运行时资源逻辑名称。
     * @param runtimeAsset 运行时资源对象。
     * @param options 运行时资源注册参数。
     * @returns 注册后的资源记录 key。
     */
    registerRuntimeAsset(assetName, runtimeAsset, options) {
        if (!assetName) {
            throw new FlFrameworkException("Runtime asset name is invalid.");
        }
        if (!runtimeAsset) {
            throw new FlFrameworkException("Runtime asset is invalid.");
        }
        const assetType = options?.assetType;
        const primaryKey = this.createAssetCacheKey("runtime", "", assetName, assetType);
        const scopedKey = this.createScopedAssetCacheKey("", assetName, assetType);
        this._assetCache.set(primaryKey, runtimeAsset);
        this._assetCache.set(scopedKey, runtimeAsset);
        this.setAliasSource(assetName, scopedKey, runtimeAsset);
        this.bindAssetRecord(primaryKey, "", assetName, "runtime", assetType?.name || "", runtimeAsset);
        this.bindRuntimeAssetParent(primaryKey, options?.parentAssetOrKey ?? null);
        this.bindRuntimeAssetReleaseCallback(primaryKey, options?.onReleased ?? null);
        return primaryKey;
    }
    loadAsset(bundleName, assetName, assetType, loadAssetCallback) {
        this.checkAssetHelperValid();
        this._assetHelper.loadAsset(bundleName, assetName, assetType, (handle) => {
            this.cacheLoadedAsset("asset", bundleName, assetName, handle?.asset, assetType);
            loadAssetCallback?.(handle);
        });
    }
    async loadAssetAsync(bundleName, assetName, assetType) {
        this.checkAssetHelperValid();
        const handle = await this._assetHelper.loadAssetAsync(bundleName, assetName, assetType);
        this.cacheLoadedAsset("asset", bundleName, assetName, handle?.asset, assetType);
        return handle;
    }
    loadRemote(url, loadAssetCallback, ext) {
        this.checkAssetHelperValid();
        this._assetHelper.loadRemote(url, (handle) => {
            this.cacheLoadedAsset("remote", "", url, handle?.asset);
            loadAssetCallback?.(handle);
        }, ext);
    }
    async loadRemoteAsync(url, ext) {
        this.checkAssetHelperValid();
        const asset = await this._assetHelper.loadRemoteAsync(url, ext);
        this.cacheLoadedAsset("remote", "", url, asset);
        return asset;
    }
    loadPrefab(bundleName, assetName, loadAssetCallback) {
        this.checkAssetHelperValid();
        this._assetHelper.loadPrefab(bundleName, assetName, (handle) => {
            this.cacheLoadedAsset("prefab", bundleName, assetName, handle?.asset);
            loadAssetCallback?.(handle);
        });
    }
    loadPrefabAsync(bundleName, assetName) {
        this.checkAssetHelperValid();
        return this._assetHelper.loadPrefabAsync(bundleName, assetName).then((handle) => {
            this.cacheLoadedAsset("prefab", bundleName, assetName, handle?.asset);
            return handle;
        });
    }
    loadBundle(bundleName, loadAssetCallback) {
        this.checkAssetHelperValid();
        this._assetHelper.loadBundle(bundleName, (handle) => {
            this.cacheLoadedAsset("bundle", "", bundleName, handle?.asset);
            loadAssetCallback?.(handle);
        });
    }
    async loadBundleAsync(bundleName) {
        this.checkAssetHelperValid();
        const bundle = await this._assetHelper.loadBundleAsync(bundleName);
        this.cacheLoadedAsset("bundle", "", bundleName, bundle);
        return bundle;
    }
    checkAssetHelperValid() {
        if (!this._assetHelper) {
            throw new FlFrameworkException("Asset helper is invalid.");
        }
    }
    cacheLoadedAsset(kind, bundleName, assetName, asset, assetType) {
        if (!assetName) {
            return;
        }
        const primaryKey = this.createAssetCacheKey(kind, bundleName, assetName, assetType);
        const scopedKey = this.createScopedAssetCacheKey(bundleName, assetName, assetType);
        if (asset == null) {
            this._assetCache.delete(primaryKey);
            this._assetCache.delete(scopedKey);
            this.removeAliasSource(assetName, scopedKey);
            const record = this._assetRecordMap.get(primaryKey);
            if (record && record.refCount <= 0) {
                if (record.asset && record.isBackendRetained) {
                    this._releaseBackend.releaseAsset(record.asset);
                    record.setBackendRetained(false);
                }
                if (record.asset) {
                    this.unregisterAssetObjectKey(record.asset, record.assetKey);
                }
                record.updateAsset(null);
                this.cleanupReleasedAssetRecord(record.assetKey, record);
            }
            return;
        }
        this._assetCache.set(primaryKey, asset);
        this._assetCache.set(scopedKey, asset);
        this.setAliasSource(assetName, scopedKey, asset);
        const recordBundleName = kind === "bundle" ? assetName : bundleName;
        this.bindAssetRecord(primaryKey, recordBundleName, assetName, kind, assetType?.name || "", asset);
    }
    bindAssetRecord(assetKey, bundleName, assetName, kind, typeName, asset) {
        let record = this._assetRecordMap.get(assetKey);
        if (!record) {
            record = new FLAssetRecord(assetKey, bundleName || "", assetName, kind, typeName, asset);
            this._assetRecordMap.set(assetKey, record);
        }
        else {
            const previousAsset = record.asset;
            if (previousAsset && previousAsset !== asset) {
                this.unregisterAssetObjectKey(previousAsset, assetKey);
            }
            if (previousAsset && previousAsset !== asset && record.isBackendRetained) {
                this._releaseBackend.releaseAsset(previousAsset);
                this._releaseBackend.retainAsset(asset);
            }
            record.updateAsset(asset);
        }
        this.registerAssetObjectKey(asset, assetKey);
        this.ensureBundleRecord(bundleName, kind === "bundle" ? asset : null, assetKey);
    }
    bindRuntimeAssetParent(assetKey, parentAssetOrKey) {
        const record = this._assetRecordMap.get(assetKey);
        if (!record) {
            return;
        }
        this.cleanupRuntimeAssetBinding(assetKey);
        if (!parentAssetOrKey) {
            record.setParentAssetKeys([]);
            return;
        }
        const scope = this.createAssetScope(`runtime-parent:${assetKey}`);
        const lease = this.retainLoadedAsset(parentAssetOrKey, scope);
        if (!lease) {
            scope.dispose();
            throw new FlFrameworkException(`Runtime asset parent dependency is invalid, asset key ${assetKey}.`);
        }
        this._assetDependencyMap.set(assetKey, {
            lease: lease,
            parentAssetKey: lease.assetKey,
            scope
        });
        record.setParentAssetKeys([lease.assetKey]);
    }
    bindRuntimeAssetReleaseCallback(assetKey, callback) {
        this._assetReleaseCallbackMap.delete(assetKey);
        if (!callback) {
            return;
        }
        this._assetReleaseCallbackMap.set(assetKey, new Set([callback]));
    }
    ensureBundleRecord(bundleName, bundleAsset, assetKey) {
        const normalizedBundleName = bundleName || "";
        let bundleRecord = this._bundleRecordMap.get(normalizedBundleName);
        if (!bundleRecord) {
            bundleRecord = new FLBundleRecord(normalizedBundleName, bundleAsset, this.resolveBundleReleasePolicy(normalizedBundleName));
            this._bundleRecordMap.set(normalizedBundleName, bundleRecord);
        }
        else if (bundleAsset) {
            bundleRecord.updateBundle(bundleAsset);
        }
        bundleRecord.setPolicy(this.resolveBundleReleasePolicy(normalizedBundleName));
        bundleRecord.addAssetKey(assetKey);
    }
    afterRecordRetain(record, refCountBefore, refCountAfter) {
        if (refCountAfter > 0 && record.asset && !record.isBackendRetained) {
            this._releaseBackend.retainAsset(record.asset);
            record.setBackendRetained(true);
        }
        if (refCountBefore === 0 && refCountAfter > 0 && record.asset) {
            const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
            if (bundleRecord) {
                const retainResult = bundleRecord.retain();
                if (retainResult.refCountBefore === 0 && bundleRecord.bundle) {
                    this._releaseBackend.retainBundle(bundleRecord.bundleName, bundleRecord.bundle);
                }
            }
        }
    }
    afterRecordRelease(record, refCountBefore, refCountAfter) {
        if (refCountBefore > 0 && refCountAfter === 0 && record.asset) {
            if (this._assetIdleReleaseSeconds <= 0 && record.isBackendRetained) {
                this._releaseBackend.releaseAsset(record.asset);
                record.setBackendRetained(false);
            }
            const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
            if (bundleRecord) {
                bundleRecord.release();
            }
        }
        if (refCountAfter <= 0 && record.state === FLAssetRecordState.Idle && !record.asset) {
            record.markReleased();
            this.cleanupReleasedAssetRecord(record.assetKey, record);
        }
    }
    resolveAssetRecord(assetOrKey) {
        if (typeof assetOrKey === "string") {
            return this._assetRecordMap.get(assetOrKey) ?? null;
        }
        const keySet = this._assetObjectKeyMap.get(assetOrKey);
        if (!keySet || keySet.size <= 0) {
            return null;
        }
        for (const assetKey of Array.from(keySet.values())) {
            const record = this._assetRecordMap.get(assetKey);
            if (record?.asset === assetOrKey) {
                return record;
            }
            keySet.delete(assetKey);
        }
        return null;
    }
    resolveScopeId(scopeOrId) {
        if (!scopeOrId) {
            return null;
        }
        if (typeof scopeOrId === "string") {
            return scopeOrId;
        }
        return scopeOrId.id ?? null;
    }
    tryResolveSingleOwnerScopeId(record) {
        return record.ownerScopeIds.length === 1 ? record.ownerScopeIds[0] : null;
    }
    registerAssetObjectKey(asset, assetKey) {
        let keySet = this._assetObjectKeyMap.get(asset);
        if (!keySet) {
            keySet = new Set();
            this._assetObjectKeyMap.set(asset, keySet);
        }
        keySet.add(assetKey);
    }
    unregisterAssetObjectKey(asset, assetKey) {
        const keySet = this._assetObjectKeyMap.get(asset);
        if (!keySet) {
            return;
        }
        keySet.delete(assetKey);
    }
    createAssetCacheKey(kind, bundleName, assetName, assetType) {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = assetType?.name || "";
        return `${kind}:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }
    createScopedAssetCacheKey(bundleName, assetName, assetType) {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = assetType?.name || "";
        return `scope:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }
    setAliasSource(assetName, sourceKey, asset) {
        let sourceMap = this._assetAliasSourceMap.get(assetName);
        if (!sourceMap) {
            sourceMap = new Map();
            this._assetAliasSourceMap.set(assetName, sourceMap);
        }
        sourceMap.set(sourceKey, asset);
        this.refreshAliasCache(assetName);
    }
    removeAliasSource(assetName, sourceKey) {
        const sourceMap = this._assetAliasSourceMap.get(assetName);
        if (!sourceMap) {
            this._assetAliasCache.delete(assetName);
            return;
        }
        sourceMap.delete(sourceKey);
        if (sourceMap.size === 0) {
            this._assetAliasSourceMap.delete(assetName);
        }
        this.refreshAliasCache(assetName);
    }
    refreshAliasCache(assetName) {
        const sourceMap = this._assetAliasSourceMap.get(assetName);
        if (!sourceMap || sourceMap.size === 0) {
            this._assetAliasCache.delete(assetName);
            return;
        }
        if (sourceMap.size === 1) {
            this._assetAliasCache.set(assetName, sourceMap.values().next().value);
            return;
        }
        this._assetAliasCache.delete(assetName);
    }
    createLeaseMapKey(assetKey, scopeId) {
        return `${assetKey}@@${scopeId}`;
    }
    registerTrackedLease(lease) {
        const leaseKey = this.createLeaseMapKey(lease.assetKey, lease.scopeId);
        let leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet) {
            leaseSet = new Set();
            this._assetLeaseMap.set(leaseKey, leaseSet);
        }
        leaseSet.add(lease);
    }
    unregisterTrackedLease(lease) {
        const leaseKey = this.createLeaseMapKey(lease.assetKey, lease.scopeId);
        const leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet) {
            return;
        }
        leaseSet.delete(lease);
        if (leaseSet.size === 0) {
            this._assetLeaseMap.delete(leaseKey);
        }
    }
    releaseOneTrackedLease(assetKey, scopeId) {
        const leaseKey = this.createLeaseMapKey(assetKey, scopeId);
        const leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet || leaseSet.size === 0) {
            return;
        }
        const lease = leaseSet.values().next().value;
        if (!lease) {
            return;
        }
        lease.markReleased();
        this.unregisterTrackedLease(lease);
    }
    releaseTrackedLeases(assetKey, scopeId) {
        const leaseKey = this.createLeaseMapKey(assetKey, scopeId);
        const leaseSet = this._assetLeaseMap.get(leaseKey);
        if (!leaseSet || leaseSet.size === 0) {
            return;
        }
        for (const lease of Array.from(leaseSet.values())) {
            lease.markReleased();
            this.unregisterTrackedLease(lease);
        }
    }
    cleanupReleasedAssetRecord(assetKey, record) {
        if (record.asset || record.refCount > 0) {
            return;
        }
        this.cleanupRuntimeAssetBinding(assetKey);
        this.runAssetReleaseCallbacks(assetKey);
        this.pruneReleasedHistoryRecords();
    }
    cleanupRuntimeAssetBinding(assetKey) {
        const binding = this._assetDependencyMap.get(assetKey);
        if (!binding) {
            return;
        }
        this._assetDependencyMap.delete(assetKey);
        binding.scope.dispose();
        const record = this._assetRecordMap.get(assetKey);
        record?.setParentAssetKeys([]);
    }
    runAssetReleaseCallbacks(assetKey) {
        const callbacks = this._assetReleaseCallbackMap.get(assetKey);
        if (!callbacks || callbacks.size === 0) {
            return;
        }
        this._assetReleaseCallbackMap.delete(assetKey);
        for (const callback of Array.from(callbacks.values())) {
            callback();
        }
    }
    flushDestroyReleases() {
        for (const record of this._assetRecordMap.values()) {
            if (record.kind === "bundle" || !record.asset || !record.isBackendRetained) {
                continue;
            }
            this._releaseBackend.releaseAsset(record.asset);
            record.setBackendRetained(false);
        }
        for (const bundleRecord of this._bundleRecordMap.values()) {
            if (!bundleRecord.bundle) {
                continue;
            }
            this.performBundleRelease(bundleRecord);
        }
    }
    sweepIdleAssets(now) {
        if (this._assetIdleReleaseSeconds <= 0) {
            return;
        }
        const idleWindowMs = this._assetIdleReleaseSeconds * 1000;
        for (const [assetKey, record] of Array.from(this._assetRecordMap.entries())) {
            if (record.kind === "bundle" || record.refCount > 0 || !record.asset) {
                continue;
            }
            if (now - record.lastAccessTime < idleWindowMs) {
                continue;
            }
            const scopedKey = this.createScopedAssetCacheKeyByTypeName(record.bundleName, record.assetName, record.typeName);
            if (record.isBackendRetained && record.asset) {
                this._releaseBackend.releaseAsset(record.asset);
                record.setBackendRetained(false);
            }
            this.unregisterAssetObjectKey(record.asset, assetKey);
            this._assetCache.delete(assetKey);
            this._assetCache.delete(scopedKey);
            this.removeAliasSource(record.assetName, scopedKey);
            record.updateAsset(null);
            this.cleanupReleasedAssetRecord(assetKey, record);
        }
    }
    sweepIdleBundles(now) {
        if (this._bundleIdleReleaseSeconds <= 0) {
            return;
        }
        const idleWindowMs = this._bundleIdleReleaseSeconds * 1000;
        for (const bundleRecord of Array.from(this._bundleRecordMap.values())) {
            if (!bundleRecord.canAutoRelease()) {
                continue;
            }
            if (this.hasActiveNonBundleAssets(bundleRecord.bundleName)) {
                continue;
            }
            if (now - bundleRecord.lastAccessTime < idleWindowMs) {
                continue;
            }
            this.performBundleRelease(bundleRecord);
        }
    }
    tryReleaseBundleRecord(bundleRecord, force = false) {
        if (!bundleRecord.canManualRelease(force)) {
            return false;
        }
        if (this.hasActiveNonBundleAssets(bundleRecord.bundleName)) {
            return false;
        }
        this.performBundleRelease(bundleRecord);
        return true;
    }
    performBundleRelease(bundleRecord) {
        if (!bundleRecord.bundle) {
            return;
        }
        const bundleAssetKey = this.createAssetCacheKey("bundle", "", bundleRecord.bundleName);
        const scopedKey = this.createScopedAssetCacheKeyByTypeName("", bundleRecord.bundleName, "");
        this._assetCache.delete(bundleAssetKey);
        this._assetCache.delete(scopedKey);
        this.removeAliasSource(bundleRecord.bundleName, scopedKey);
        const bundleRecordInfo = this._assetRecordMap.get(bundleAssetKey);
        if (bundleRecordInfo?.asset) {
            this.unregisterAssetObjectKey(bundleRecordInfo.asset, bundleAssetKey);
            bundleRecordInfo.updateAsset(null);
        }
        this._releaseBackend.releaseBundle(bundleRecord.bundleName, bundleRecord.bundle);
        bundleRecord.clearBundle();
    }
    validateBundleName(bundleName) {
        if (!bundleName) {
            throw new FlFrameworkException("Bundle name is invalid.");
        }
        return bundleName;
    }
    resolveBundleReleasePolicy(bundleName) {
        if (this.isResourcesBundleName(bundleName)) {
            return FLBundleReleasePolicy.Persistent;
        }
        return this._bundleReleasePolicyMap.get(bundleName) ?? this._defaultBundleReleasePolicy;
    }
    isResourcesBundleName(bundleName) {
        return bundleName === "resources";
    }
    buildBundleRecordInfo(bundleRecord, visibleAssetKeyMap) {
        const activeAssetKeys = [];
        const assetKeys = [];
        const retainedAssetKeys = [];
        for (const record of this._assetRecordMap.values()) {
            if (record.bundleName !== bundleRecord.bundleName) {
                continue;
            }
            if (visibleAssetKeyMap && !visibleAssetKeyMap.has(record.assetKey)) {
                continue;
            }
            assetKeys.push(record.assetKey);
            if (record.asset) {
                activeAssetKeys.push(record.assetKey);
            }
            if (record.refCount > 0) {
                retainedAssetKeys.push(record.assetKey);
            }
        }
        activeAssetKeys.sort();
        assetKeys.sort();
        retainedAssetKeys.sort();
        return bundleRecord.toInfo(activeAssetKeys, assetKeys, retainedAssetKeys, bundleRecord.canManualRelease(false) && !this.hasActiveNonBundleAssets(bundleRecord.bundleName));
    }
    dumpScopeInfos() {
        return Array.from(this._assetScopeMap.values())
            .map((scope) => this.getScopeInfo(scope.id))
            .filter((scopeInfo) => !!scopeInfo)
            .sort((a, b) => a.id.localeCompare(b.id));
    }
    cloneDiagnosticsRetentionConfig() {
        return {
            defaultIncludeReleasedHistory: this._diagnosticsRetentionConfig.defaultIncludeReleasedHistory,
            maxReleasedHistoryCount: this._diagnosticsRetentionConfig.maxReleasedHistoryCount,
            releasedHistoryRetentionSeconds: this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds
        };
    }
    resolveDiagnosticsSnapshotOptions(options) {
        const activeOnly = options?.activeOnly ?? false;
        return {
            activeOnly,
            includeHistorySummary: options?.includeHistorySummary ?? true,
            includeReleasedHistory: activeOnly ? false : (options?.includeReleasedHistory ?? this._diagnosticsRetentionConfig.defaultIncludeReleasedHistory)
        };
    }
    buildSnapshotAssetGraph(options) {
        return this.dumpAssetGraph().filter((item) => {
            if (options.activeOnly) {
                return !item.isHistoryRecord;
            }
            if (!options.includeReleasedHistory) {
                return !item.isHistoryRecord;
            }
            return true;
        });
    }
    buildSnapshotBundleGraph(assetGraph) {
        const visibleAssetKeyMap = new Map();
        for (const item of assetGraph) {
            visibleAssetKeyMap.set(item.assetKey, item);
        }
        return Array.from(this._bundleRecordMap.values())
            .map((record) => this.buildBundleRecordInfo(record, visibleAssetKeyMap))
            .sort((a, b) => a.bundleName.localeCompare(b.bundleName));
    }
    buildDiagnosticsHistorySummary() {
        const historyRecords = this.getReleasedHistoryRecords();
        if (historyRecords.length <= 0) {
            return {
                newestReleasedAt: null,
                oldestReleasedAt: null,
                recordCount: 0
            };
        }
        return {
            newestReleasedAt: historyRecords[historyRecords.length - 1].releasedAt ?? null,
            oldestReleasedAt: historyRecords[0].releasedAt ?? null,
            recordCount: historyRecords.length
        };
    }
    static createDefaultDiagnosticsRetentionConfig() {
        return {
            defaultIncludeReleasedHistory: true,
            maxReleasedHistoryCount: null,
            releasedHistoryRetentionSeconds: null
        };
    }
    createScopedAssetCacheKeyByTypeName(bundleName, assetName, typeName) {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        return `scope:${normalizedBundleName}:${normalizedAssetName}:${typeName || ""}`;
    }
    hasActiveNonBundleAssets(bundleName) {
        for (const record of this._assetRecordMap.values()) {
            if (record.bundleName !== bundleName || record.kind === "bundle" || !record.asset) {
                continue;
            }
            return true;
        }
        return false;
    }
    pruneReleasedHistoryRecords(now = Date.now()) {
        this.pruneReleasedHistoryByRetentionWindow(now);
        this.pruneReleasedHistoryByMaxCount();
    }
    pruneReleasedHistoryByRetentionWindow(now) {
        const retentionSeconds = this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds;
        if (retentionSeconds == null || retentionSeconds < 0) {
            return;
        }
        const retentionWindowMs = retentionSeconds * 1000;
        for (const record of this.getReleasedHistoryRecords()) {
            if (record.releasedAt == null) {
                continue;
            }
            if (now - record.releasedAt < retentionWindowMs) {
                continue;
            }
            this.removeReleasedHistoryRecord(record);
        }
    }
    pruneReleasedHistoryByMaxCount() {
        const maxReleasedHistoryCount = this._diagnosticsRetentionConfig.maxReleasedHistoryCount;
        if (maxReleasedHistoryCount == null || maxReleasedHistoryCount < 0) {
            return;
        }
        const releasedHistoryRecords = this.getReleasedHistoryRecords();
        const removeCount = releasedHistoryRecords.length - maxReleasedHistoryCount;
        if (removeCount <= 0) {
            return;
        }
        for (let i = 0; i < removeCount; i++) {
            this.removeReleasedHistoryRecord(releasedHistoryRecords[i]);
        }
    }
    getReleasedHistoryRecords() {
        return Array.from(this._assetRecordMap.values())
            .filter((record) => record.isHistoryRecord)
            .sort((a, b) => {
            const timeDelta = (a.releasedAt ?? 0) - (b.releasedAt ?? 0);
            return timeDelta !== 0 ? timeDelta : a.assetKey.localeCompare(b.assetKey);
        });
    }
    removeReleasedHistoryRecord(record) {
        if (!record.isHistoryRecord || record.asset || record.refCount > 0) {
            return;
        }
        this._assetRecordMap.delete(record.assetKey);
        const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
        bundleRecord?.removeAssetKey(record.assetKey);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-04-30 13:52:42
 * @LastEditTime: 2025-04-30 13:53:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\enum\fl-load-asset-progress-type.ts
 * @Description:
*/
var FLLoadAssetProgressType;
(function (FLLoadAssetProgressType) {
    /**
     * 未知类型。
    */
    FLLoadAssetProgressType[FLLoadAssetProgressType["Unknown"] = 0] = "Unknown";
    /**
     * 加载资源Bundle。
    */
    FLLoadAssetProgressType[FLLoadAssetProgressType["LoadBundle"] = 1] = "LoadBundle";
    /**
     * 加载资源
    */
    FLLoadAssetProgressType[FLLoadAssetProgressType["LoadAsset"] = 2] = "LoadAsset";
    /**
     * 加载场景
    */
    FLLoadAssetProgressType[FLLoadAssetProgressType["LoadScene"] = 3] = "LoadScene";
})(FLLoadAssetProgressType || (FLLoadAssetProgressType = {}));

/*
 * @Author: Feeling
 * @Date: 2025-05-18 21:36:22
 * @LastEditTime: 2025-05-19 09:46:16
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\handle\fl-base-handle.ts
 * @Description:
 */
class FLBaseHandle {
    _status;
    _asset;
    _duration;
    _error;
    set asset(value) {
        this._asset = value;
    }
    get asset() {
        return this._asset;
    }
    get status() {
        return this._status;
    }
    set status(value) {
        this._status = value;
    }
    get isSucceed() {
        return this._status == 0 /* FLLoadAssetStatus.Success */;
    }
    get duration() {
        return this._duration;
    }
    set duration(value) {
        this._duration = value;
    }
    set error(value) {
        this._error = value;
    }
    get error() {
        return this._error;
    }
    clear() {
        this._asset = null;
        this._status = 1 /* FLLoadAssetStatus.NotExist */;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-05-19 09:37:49
 * @LastEditTime: 2025-06-09 21:53:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\handle\fl-asset-handle.ts
 * @Description:
*/
class FLAssetHandle extends FLBaseHandle {
    static create(asset, duration, error) {
        let handle = ReferencePool.acquire((FLAssetHandle));
        handle.asset = asset;
        handle.duration = duration;
        handle.error = error;
        handle.status = error ? 1 /* FLLoadAssetStatus.NotExist */ : 0 /* FLLoadAssetStatus.Success */;
        return handle;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-18 17:53:57
 * @LastEditTime: 2025-03-18 17:55:13
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\fl-framework-event-args.ts
 * @Description: 戏框架中包含事件数据的类的基类
 */
class FlFrameworkEventArgs {
}

/*
 * @Author: Feeling
 * @Date: 2025-04-30 14:05:01
 * @LastEditTime: 2025-04-30 14:16:23
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\event-args\load-asset-agent-helper-error-event-args.ts
 * @Description:
*/
class LoadAssetAgentHelperErrorEventArgs extends FlFrameworkEventArgs {
    _status;
    _errorMessage;
    /**
     * 获取加载资源状态。
    */
    get status() { return this._status; }
    /**
     * 获取错误信息。
    */
    get errorMessage() { return this._errorMessage; }
    constructor() {
        super();
        this.clear();
    }
    clear() {
        this._status = 0 /* FLLoadAssetStatus.Success */;
        this._errorMessage = null;
    }
    /**
     * 创建加载资源代理辅助器错误事件。
     * @param status 加载资源状态。
     * @param errorMessage 错误信息。
     * @returns 创建的加载资源代理辅助器错误事件。
    */
    static create(status, errorMessage) {
        let eventArgs = ReferencePool.acquire(LoadAssetAgentHelperErrorEventArgs);
        eventArgs._status = status;
        eventArgs._errorMessage = errorMessage;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-04-30 14:00:44
 * @LastEditTime: 2025-04-30 14:03:18
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\event-args\load-asset-agent-helper-load-complete-event-args.ts
 * @Description:
*/
class LoadAssetAgentHelperLoadCompleteEventArgs extends FlFrameworkEventArgs {
    /**
     * 资源类型
    */
    _asset;
    /**
     * 获取加载的资源。
     * @returns 资源。
    */
    get asset() {
        return this._asset;
    }
    set asset(value) {
        this._asset = value;
    }
    constructor() {
        super();
        this.clear();
    }
    clear() {
        this._asset = null;
    }
    /**
     * 创建加载资源代理辅助器更新事件。
     * @param asset 加载完成的资源对象。
     * @returns 创建的加载资源代理辅助器更新事件。
    */
    static create(asset) {
        let eventArgs = ReferencePool.acquire(LoadAssetAgentHelperLoadCompleteEventArgs);
        eventArgs.asset = asset;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:50
 * @LastEditTime: 2025-04-30 14:16:42
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\event-args\load-asset-agent-helper-update-event-args.ts
 * @Description: 加载资源代理辅助器更新事件。
*/
class LoadAssetAgentHelperUpdateEventArgs extends FlFrameworkEventArgs {
    _type;
    _progress;
    /**
     * 资源类型
    */
    get type() { return this._type; }
    /**
     * 进度
    */
    get progress() { return this._progress; }
    constructor() {
        super();
        this.clear();
    }
    clear() {
        this._progress = 0;
        this._type = FLLoadAssetProgressType.Unknown;
    }
    /**
     * 创建加载资源代理辅助器更新事件。
     * @param type 进度类型。
     * @param progress 进度。
     * @returns 创建的加载资源代理辅助器更新事件。
    */
    static create(type, progress) {
        let eventArgs = ReferencePool.acquire(LoadAssetAgentHelperUpdateEventArgs);
        eventArgs._type = type;
        eventArgs._progress = progress;
        return eventArgs;
    }
}

var index$k = /*#__PURE__*/Object.freeze({
    __proto__: null,
    LoadAssetAgentHelperErrorEventArgs: LoadAssetAgentHelperErrorEventArgs,
    LoadAssetAgentHelperLoadCompleteEventArgs: LoadAssetAgentHelperLoadCompleteEventArgs,
    LoadAssetAgentHelperUpdateEventArgs: LoadAssetAgentHelperUpdateEventArgs
});

/*
 * @Author: Feeling
 * @Date: 2025-03-25 17:05:25
 * @LastEditTime: 2025-05-19 10:54:32
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\enum\asset-type.ts
 * @Description:
*/

var assetType = /*#__PURE__*/Object.freeze({
    __proto__: null
});

/*
 * @Author: Feeling
 * @Date: 2025-04-21 19:43:11
 * @LastEditTime: 2025-05-19 11:04:19
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\index.ts
 * @Description:
*/

var index$j = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLAssetHandle: FLAssetHandle,
    FLAssetModule: FLAssetModule,
    get FLAssetRecordState () { return FLAssetRecordState; },
    FLBaseHandle: FLBaseHandle,
    get FLBundleReleasePolicy () { return FLBundleReleasePolicy; },
    get FLLoadAssetProgressType () { return FLLoadAssetProgressType; },
    event: index$k,
    type: assetType
});

/*
 * @Author: Feeling
 * @Date: 2025-03-20 23:27:15
 * @LastEditTime: 2025-06-09 22:09:17
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\fl-object-base.ts
 * @Description: 对象基类。
 */
class FLObjectBase {
    _name;
    _target;
    _locked;
    _priority;
    _lastUseTime;
    constructor() {
        this._name = null;
        this._target = null;
        this._locked = false;
        this._priority = 0;
        this._lastUseTime = 0;
    }
    /**
     * 对象名称。
     */
    get name() {
        return this._name;
    }
    /**
     * 对象目标。
     */
    get target() {
        return this._target;
    }
    /**
     * 获取或设置对象是否被加锁。
     */
    get locked() {
        return this._locked;
    }
    set locked(value) {
        this._locked = value;
    }
    /**
     * 获取或设置对象优先级。
     */
    get priority() {
        return this._priority;
    }
    set priority(value) {
        this._priority = value;
    }
    /**
     * 获取或设置对象最后一次使用时间。
     */
    get lastUseTime() {
        return this._lastUseTime;
    }
    set lastUseTime(value) {
        this._lastUseTime = value;
    }
    get customCanReleaseFlag() {
        return true;
    }
    /**
     * 初始化对象。
     * @param target 对象目标。
     * @param name 对象名称。
     * @param locked 对象是否被加锁。
     * @param priority 对象优先级。
    */
    init(target, name, locked, priority) {
        if (!target) {
            throw new FlFrameworkException("Target is invalid.");
        }
        this._target = target;
        this._name = name;
        this._locked = locked;
        this._priority = priority;
        this._lastUseTime = Date.now();
    }
    clear() {
        this._target = null;
        this._name = null;
        this._locked = false;
        this._priority = 0;
        this._lastUseTime = 0;
    }
    onSpawn() {
    }
    onUnspawn() {
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:56:56
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\object-pool\fl-object.ts
 * @Description: 对象池运行时对象包装器。
 */
class FLObject {
    _object;
    _spawnedCount;
    constructor() {
        this._object = null;
        this._spawnedCount = 0;
    }
    get object() {
        return this._object;
    }
    get spawnedCount() {
        return this._spawnedCount;
    }
    get name() {
        return this._object.name;
    }
    /**
     * 获取对象是否被锁定。
     */
    get locked() {
        return this._object.locked;
    }
    set locked(value) {
        this._object.locked = value;
    }
    /**
     * 获取或设置对象优先级。
     */
    get priority() {
        return this._object.priority;
    }
    set priority(value) {
        this._object.priority = value;
    }
    /**
     * 获取对象最后一次使用时间。
     */
    get lastUseTime() {
        return this._object.lastUseTime;
    }
    get customCanReleaseFlag() {
        return this._object.customCanReleaseFlag;
    }
    /**
     * 获取对象是否正在使用中。
     */
    get isInUse() {
        return this._spawnedCount > 0;
    }
    /**
     * 获取对象被生成的次数。
     */
    get spawnCount() {
        return this._spawnedCount;
    }
    /**
     * 创建对象包装器。
     * @param object 目标对象。
     * @param spawned 对象是否已被生成。
     * @returns 对象包装器。
     */
    static create(object, spawned) {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        let flObject = ReferencePool.acquire((FLObject));
        flObject._object = object;
        flObject._spawnedCount = spawned ? 1 : 0;
        if (spawned) {
            object.onSpawn();
        }
        return flObject;
    }
    clear() {
        this._object = null;
        this._spawnedCount = 0;
    }
    /**
     * 查看对象但不改变生成次数。
     * @returns 对象实例。
     */
    peek() {
        return this._object;
    }
    /**
     * 生成对象。
     * @returns 对象实例。
     */
    spawn() {
        this._spawnedCount++;
        this._object.lastUseTime = Date.now();
        this.object.onSpawn();
        return this._object;
    }
    /**
     * 回收对象。
     */
    unspawn() {
        if (this._spawnedCount <= 0) {
            throw new FlFrameworkException(`Object ${this.name} spawn count is less than 0.`);
        }
        this._spawnedCount--;
        this._object.lastUseTime = Date.now();
        this.object.onUnspawn();
    }
    /**
     * 释放对象。
     * @param isShutdown 是否因对象池关闭而触发。
     */
    release(isShutdown) {
        this._object.release(isShutdown);
        ReferencePool.release(this._object);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:34:59
 * @LastEditTime: 2025-03-21 17:05:34
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\fl-object-info.ts
 * @Description: 对象信息。
 */
class FLObjectInfo {
    _name;
    _locked;
    _customCanReleaseFlag;
    _priority;
    _lastUseTime;
    _spawnCount;
    /**
     * 创建对象信息。
     * @param name 对象名称。
     * @param locked 是否锁定。
     * @param customCanReleaseFlag 是否自定义释放标志。
     * @param priority 优先级。
     * @param lastUseTime 最后使用时间。
     * @param spawnCount 获取次数。
    */
    constructor(name, locked, customCanReleaseFlag, priority, lastUseTime, spawnCount) {
        this._name = name;
        this._locked = locked;
        this._customCanReleaseFlag = customCanReleaseFlag;
        this._priority = priority;
        this._lastUseTime = lastUseTime;
        this._spawnCount = spawnCount;
    }
    /**
     * 对象名称。
    */
    get name() {
        return this._name;
    }
    /**
     * 是否锁定。
    */
    get locked() {
        return this._locked;
    }
    /**
     * 是否自定义释放标志。
    */
    get customCanReleaseFlag() {
        return this._customCanReleaseFlag;
    }
    /**
     * 优先级。
    */
    get priority() {
        return this._priority;
    }
    /**
     * 最后使用时间。
    */
    get lastUseTime() {
        return this._lastUseTime;
    }
    /**
     * 获取次数。
    */
    get spawnCount() {
        return this._spawnCount;
    }
    get isInUse() {
        return this._spawnCount > 0;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:24:07
 * @LastEditTime: 2025-03-23 12:38:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\object-pool-base.ts
 * @Description: 对象池基类。
 */
class ObjectPoolBase {
    _name;
    constructor(name) {
        this._name = name || '';
    }
    get name() {
        return this._name;
    }
    /**
     * 对象池全名
    */
    get fullName() {
        return new TypeNamePair(this.objectType, this.name).toString();
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-21 15:10:46
 * @LastEditTime: 2025-03-21 16:59:37
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\object-pool.ts
 * @Description:
 */
class ObjectPool extends ObjectPoolBase {
    _objectType;
    _objectNameMap;
    _objectMap;
    _defaultReleaseObjectFilterCallback;
    _cacheCanReleaseObjects;
    _cacheToReleaseObjects;
    _allowMultiSpawn;
    _autoReleaseInterval;
    _capacity;
    _expiredTime;
    _priority;
    _autoReleaseTime;
    /**
     * 创建对象池。
     * @param name 对象池名称。
     * @param allowMultiSpawn 对象是否允许多次获取。
     * @param autoReleaseInterval 自动释放间隔时间。
     * @param capacity 对象池容量。
     * @param expireTime 对象过期时间。
     * @param priority 对象优先级。
    */
    constructor(objectType, name, allowMultiSpawn, autoReleaseInterval, capacity, expireTime, priority) {
        super(name);
        this._objectType = objectType;
        this._objectNameMap = new FLFrameworkMultiMap();
        this._objectMap = new Map();
        this._defaultReleaseObjectFilterCallback = this.defaultReleaseObjectFilterCallback;
        this._cacheCanReleaseObjects = [];
        this._cacheToReleaseObjects = [];
        this._allowMultiSpawn = allowMultiSpawn;
        this._autoReleaseInterval = autoReleaseInterval;
        this._capacity = capacity;
        this._expiredTime = expireTime;
        this._priority = priority;
    }
    /**
     * 对象类型。
    */
    get objectType() {
        return this._objectType;
    }
    /**
     * 获取对象池中对象的数量。
    */
    get count() {
        return this._objectMap.size;
    }
    /**
     * 可释放对象数量。
    */
    get canReleaseCount() {
        this.getCanReleaseObjects(this._cacheCanReleaseObjects);
        return this._cacheCanReleaseObjects.length;
    }
    /**
     * 对象是否允许多次获取。
    */
    get allowMultiSpawn() {
        return this._allowMultiSpawn;
    }
    /**
     * 获取或设置对象池自动释放可释放对象的间隔秒数。
    */
    get autoReleaseInterval() {
        return this._autoReleaseInterval;
    }
    set autoReleaseInterval(value) {
        this._autoReleaseInterval = value;
        this._autoReleaseTime = value;
    }
    /**
     * 获取或设置对象池的容量。
    */
    get capacity() {
        return this._capacity;
    }
    set capacity(value) {
        if (value < 0) {
            throw new FlFrameworkException("Object pool capacity must be greater than or equal to 0.");
        }
        if (this._capacity === value) {
            return;
        }
        this._capacity = value;
        this.release();
    }
    /**
     * 获取或设置对象池对象过期秒数。
    */
    get expiredTime() {
        return this._expiredTime;
    }
    set expiredTime(value) {
        if (value < 0) {
            throw new FlFrameworkException("Object pool expired time must be greater than or equal to 0.");
        }
        if (this._expiredTime === value) {
            return;
        }
        this._expiredTime = value;
        this.release();
    }
    /**
     * 获取或设置对象池的优先级。
    */
    get priority() {
        return this._priority;
    }
    set priority(value) {
        this._priority = value;
    }
    /**
     * 注册对象。
     * @param object 对象。
     * @param spawned 对象是否已被获取。
    */
    register(object, spawned) {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        if (this.getObject(object)) {
            throw new FlFrameworkException(`Object ${object.name} is already registered in object pool ${this.fullName}.`);
        }
        const internalObject = FLObject.create(object, spawned);
        this._objectNameMap.add(object.name, internalObject);
        this._objectMap.set(object.target, internalObject);
        if (this.count > this._capacity) {
            this.release();
        }
    }
    /**
     * 检查对象。
     * @param name 对象名称。
     * @returns 要检查的对象是否存在。
    */
    canSpawn(name) {
        const objRange = this._objectNameMap.get(name);
        if (objRange) {
            for (const internalObject of objRange) {
                if (this._allowMultiSpawn || !internalObject.isInUse) {
                    return true;
                }
            }
        }
        return false;
    }
    /**
     * 获取对象。
     * @param name 对象名称。
     * @returns 对象。
    */
    spawn(name) {
        if (!name) {
            name = "";
        }
        const objRange = this._objectNameMap.get(name);
        if (objRange) {
            for (const internalObject of objRange) {
                if (this._allowMultiSpawn || !internalObject.isInUse) {
                    return internalObject.spawn();
                }
            }
        }
        return null;
    }
    /**
     * 释放对象。
     * @param target 对象。
    */
    unspawn(target) {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        if (target instanceof FLObjectBase) {
            target = target.target;
        }
        const internalObject = this.getObject(target);
        if (internalObject) {
            internalObject.unspawn();
            if (this.count > this._capacity && internalObject.spawnCount <= 0) {
                this.release();
            }
        }
        else {
            throw new FlFrameworkException(`Can not find target in object pool ${new TypeNamePair(target.constructor, this.name)}, target type is ${target.constructor.toString()}, target value is ${target.toString()}.`);
        }
    }
    /**
     * 设置对象锁定。
     * @param target 对象。
     * @param locked 是否锁定。
    */
    setLocked(target, locked) {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        const internalObject = this.getObject(target);
        if (internalObject) {
            internalObject.locked = locked;
        }
        else {
            throw new FlFrameworkException(`Can not find target in object pool ${new TypeNamePair(target.constructor, this.name)}, target type is '{1}', target value is '{2}'.`);
        }
    }
    /**
     * 设置对象优先级。
     * @param target 对象。
     * @param priority 优先级。
    */
    setPriority(target, priority) {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        const internalObject = this.getObject(target);
        if (internalObject) {
            internalObject.priority = priority;
        }
        else {
            throw new FlFrameworkException(`Can not find target in object pool ${new TypeNamePair(target.constructor, this.name)}, target type is '{1}', target value is '{2}'.`);
        }
    }
    /**
     * 释放对象。
     * @param target 对象。
     * @returns 是否释放成功。
    */
    releaseObject(target) {
        if (!target) {
            throw new FlFrameworkException("Object is invalid.");
        }
        const internalObject = this.getObject(target);
        if (!internalObject) {
            return false;
        }
        if (internalObject.isInUse || internalObject.locked || !internalObject.customCanReleaseFlag) {
            return false;
        }
        this._objectNameMap.remove(internalObject.name, internalObject);
        this._objectMap.delete(internalObject.peek().target);
        internalObject.release(false);
        ReferencePool.release(internalObject);
        return true;
    }
    /**
     * 释放对象。
     * @param toReleaseCount 释放对象数量。
     * @param releaseObjectFilterCallback 释放对象筛选函数。
    */
    release(toReleaseCount, releaseObjectFilterCallback) {
        if (toReleaseCount == null) {
            toReleaseCount = this.count - this._capacity;
        }
        if (!releaseObjectFilterCallback) {
            releaseObjectFilterCallback = this._defaultReleaseObjectFilterCallback;
        }
        if (toReleaseCount < 0) {
            toReleaseCount = 0;
        }
        let expiredTime = 0;
        if (this._expiredTime < Number.MAX_SAFE_INTEGER) {
            expiredTime = Date.now() - this._expiredTime;
        }
        this._autoReleaseTime = 0;
        this.getCanReleaseObjects(this._cacheCanReleaseObjects);
        let toReleaseObjects = releaseObjectFilterCallback.call(this, this._cacheCanReleaseObjects, toReleaseCount, expiredTime);
        if (!toReleaseObjects || toReleaseObjects.length <= 0) {
            return;
        }
        toReleaseObjects.forEach((object) => {
            this.releaseObject(object);
        });
    }
    /**
     * 释放所有未使用的对象。
    */
    releaseAllUnused() {
        this._autoReleaseTime = 0;
        this.getCanReleaseObjects(this._cacheCanReleaseObjects);
        this._cacheCanReleaseObjects.forEach((object) => {
            this.releaseObject(object);
        });
    }
    /**
     * 获取所有对象信息。
     * @param outList 输出列表。
     * @returns 所有对象信息。
    */
    getAllObjectInfos(outList) {
        outList = outList || [];
        for (const objectRanges of this._objectNameMap) {
            for (const internalObject of objectRanges.value) {
                const internalObjectInfo = new FLObjectInfo(internalObject.name, internalObject.locked, internalObject.customCanReleaseFlag, internalObject.priority, internalObject.lastUseTime, internalObject.spawnCount);
                outList.push(internalObjectInfo);
            }
        }
        return outList;
    }
    /**
     *
     * @param elapseSeconds
     * @param realElapseSeconds
     */
    update(elapseSeconds, realElapseSeconds) {
        this._autoReleaseTime += realElapseSeconds;
        if (this._autoReleaseTime < this._autoReleaseInterval) {
            return;
        }
        this.release();
    }
    /**
     * 关闭对象池。
    */
    shutdown() {
        for (const [_, objectInMap] of this._objectMap) {
            objectInMap.release(true);
            ReferencePool.release(objectInMap);
        }
        this._objectMap.clear();
        this._objectNameMap.clear();
        this._cacheCanReleaseObjects.length = 0;
        this._cacheToReleaseObjects.length = 0;
    }
    getObject(object) {
        if (!object) {
            throw new FlFrameworkException("Object is invalid.");
        }
        return this._objectMap.get(this.normalizeTarget(object));
    }
    getCanReleaseObjects(results) {
        if (!results) {
            throw new FlFrameworkException("Results is invalid.");
        }
        results.length = 0;
        for (const objectRanges of this._objectNameMap) {
            for (const internalObject of objectRanges.value) {
                if (internalObject.isInUse || internalObject.locked || !internalObject.customCanReleaseFlag) {
                    continue;
                }
                results.push(internalObject.peek());
            }
        }
    }
    defaultReleaseObjectFilterCallback(candidateObjects, toReleaseCount, expiredTime) {
        this._cacheToReleaseObjects.length = 0;
        if (expiredTime > 0) {
            for (let index = candidateObjects.length - 1; index >= 0; index--) {
                const obj = candidateObjects[index];
                if (obj.lastUseTime < expiredTime) {
                    this._cacheToReleaseObjects.push(obj);
                    candidateObjects.splice(index, 1);
                }
            }
            toReleaseCount -= this._cacheToReleaseObjects.length;
        }
        for (let index = 0; toReleaseCount > 0 && index < candidateObjects.length; index++) {
            for (let j = index + 1; j < candidateObjects.length; j++) {
                if (candidateObjects[index].priority > candidateObjects[j].priority || (candidateObjects[index].priority === candidateObjects[j].priority &&
                    candidateObjects[index].lastUseTime > candidateObjects[j].lastUseTime)) {
                    const temp = candidateObjects[index];
                    candidateObjects[index] = candidateObjects[j];
                    candidateObjects[j] = temp;
                }
            }
            this._cacheToReleaseObjects.push(candidateObjects[index]);
            toReleaseCount--;
        }
        return this._cacheToReleaseObjects;
    }
    normalizeTarget(target) {
        return target instanceof FLObjectBase ? target.target : target;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-21 17:43:42
 * @LastEditTime: 2025-04-22 15:21:18
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\object-pool-manager.ts
 * @Description: 对象池管理器。
 */
class FLObjectPoolModule extends FLFrameworkModule {
    _defaultAutoReleaseInterval = 0;
    _defaultCapacity = Number.MAX_SAFE_INTEGER;
    _defaultExpiredTime = Number.MAX_SAFE_INTEGER;
    _defaultPriority = 0;
    _objectPoolMap;
    _cachedAllObjectPools;
    _objectPoolSortFunction;
    constructor() {
        super();
        this._objectPoolMap = new Map();
        this._cachedAllObjectPools = [];
        this._objectPoolSortFunction = this.defaultObjectPoolSortFunction;
    }
    /**
     * 获取游戏框架模块优先级。后续需要放开设置
     * 优先级较高的模块会优先轮询，并且关闭操作会后进行
     */
    get priority() {
        return 90;
    }
    /**
     * 对象池数量
    */
    get count() {
        return this._objectPoolMap.size;
    }
    /**
     * 轮询
     * @param elapseSeconds 逻辑流逝时间，以秒为单位
     * @param realElapseSec 真实流逝时间，以秒为单位
     */
    update(elapseSeconds, realElapseSec) {
        for (const objectPool of this._objectPoolMap.values()) {
            objectPool.update(elapseSeconds, realElapseSec);
        }
    }
    /**
     * 销毁并清理对象池管理器
     */
    destroy() {
        for (const objectPool of this._objectPoolMap.values()) {
            objectPool.shutdown();
        }
        this._objectPoolMap.clear();
        this._cachedAllObjectPools.length = 0;
    }
    hasObjectPool(type, name) {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (typeof type === 'function' && type.prototype && type.prototype.constructor === type) {
            // 处理 Constructor<T> 的情况
            const typeNamePair = new TypeNamePair(type, name);
            return this.internalHasObjectPool(typeNamePair);
        }
        else if (typeof type === 'function') {
            // 处理 Predicate<T> 的情况
            for (const objectPool of this._objectPoolMap.values()) {
                if (type(objectPool)) {
                    return true;
                }
            }
        }
        return false;
    }
    getObjectPool(type, name) {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (typeof type === 'function' && type.prototype && type.prototype.constructor === type) {
            // 处理 Constructor<T> 的情况
            const typeNamePair = new TypeNamePair(type, name);
            return this.internalGetObjectPool(typeNamePair);
        }
        else if (typeof type === 'function') {
            // 处理 Predicate<T> 的情况
            for (const objectPool of this._objectPoolMap.values()) {
                if (type(objectPool)) {
                    return objectPool;
                }
            }
        }
        return null;
    }
    /**
     * 根据指定条件筛选对象池，并将符合条件的对象池添加到输出列表中。
     * @param condition - 用于筛选对象池的谓词函数，接收一个 ObjectPoolBase 类型的参数，返回布尔值。
     * @param outList - 可选参数，用于存储符合条件的对象池的数组。如果未提供，则会创建一个新数组。
     * @returns 返回包含所有符合条件的对象池的数组。
     * @throws 如果传入的 condition 为 null，则抛出 FlFrameworkException 异常。
    */
    getObjectPools(condition, outList) {
        outList = outList || [];
        if (!condition) {
            throw new FlFrameworkException("condition is null");
        }
        for (const objectPool of this._objectPoolMap.values()) {
            if (condition(objectPool)) {
                outList.push(objectPool);
            }
        }
        return outList;
    }
    /**
     * 获取所有的对象池。
     * @param outList - 可选参数，用于存储所有对象池的数组。如果未提供，则会创建一个新数组。
     * @param isSort - 可选参数，指示是否对获取到的对象池数组进行排序。默认为 false。
     * @returns 返回包含所有对象池的数组。
    */
    getAllObjectPools(outList, isSort) {
        outList = outList || [];
        outList.length = 0;
        for (const objectPool of this._objectPoolMap.values()) {
            outList.push(objectPool);
        }
        if (isSort) {
            outList.sort(this._objectPoolSortFunction);
        }
        return outList;
    }
    /**
     * 创建一个单实例生成的对象池。单实例生成表示对象在同一时间只能被一个地方使用。
     * @template T - 对象池内对象的类型，需继承自 FLObjectBase。
     * @param objectType - 对象池内对象的构造函数。
     * @param name - 对象池的可选名称。
     * @param autoReleaseInterval - 对象池的自动释放间隔（秒），默认为未指定值。
     * @param capacity - 对象池的可选容量，默认为未指定值。
     * @param expiredTime - 对象池内对象的过期时间（秒），默认为未指定值。
     * @param priority - 对象池的优先级，默认为未指定值。
     * @returns 返回创建好的对象池实例，若对象池已存在则抛出异常。
     * @throws {FlFrameworkException} 当指定类型和名称的对象池已存在时抛出异常。
    */
    createSingleSpawnObjectPool(objectType, name, autoReleaseInterval, capacity, expiredTime, priority) {
        autoReleaseInterval = autoReleaseInterval ?? this._defaultAutoReleaseInterval;
        capacity = capacity ?? this._defaultCapacity;
        expiredTime = expiredTime ?? this._defaultExpiredTime;
        priority = priority ?? this._defaultPriority;
        return this.internalCreateObjectPool(objectType, name, false, autoReleaseInterval, capacity, expiredTime, priority);
    }
    /**
     * 创建一个单实例生成的对象池。单实例生成表示对象在同一时间只能被一个地方使用。
     * @template T - 对象池内对象的类型，需继承自 FLObjectBase。
     * @param objectType - 对象池内对象的构造函数。
     * @param name - 对象池的可选名称。
     * @param autoReleaseInterval - 对象池的自动释放间隔（秒），默认为未指定值。
     * @param capacity - 对象池的可选容量，默认为未指定值。
     * @param expiredTime - 对象池内对象的过期时间（秒），默认为未指定值。
     * @param priority - 对象池的优先级，默认为未指定值。
     * @returns 返回创建好的对象池实例，若对象池已存在则抛出异常。
     * @throws {FlFrameworkException} 当指定类型和名称的对象池已存在时抛出异常。
    */
    createMultiSpawnObjectPool(objectType, name, autoReleaseInterval, capacity, expiredTime, priority) {
        autoReleaseInterval = autoReleaseInterval ?? this._defaultAutoReleaseInterval;
        capacity = capacity ?? this._defaultCapacity;
        expiredTime = expiredTime ?? this._defaultExpiredTime;
        priority = priority ?? this._defaultPriority;
        return this.internalCreateObjectPool(objectType, name, true, autoReleaseInterval, capacity, expiredTime, priority);
    }
    destroyObjectPool(objectType, name) {
        if (!objectType) {
            throw new FlFrameworkException("objectType is null");
        }
        let typeNamePair;
        if (objectType instanceof ObjectPoolBase) {
            typeNamePair = new TypeNamePair(objectType.objectType, objectType.name);
        }
        else {
            typeNamePair = new TypeNamePair(objectType, name);
        }
        return this.internalDestroyObjectPool(typeNamePair);
    }
    internalDestroyObjectPool(typeNamePair) {
        if (!typeNamePair) {
            throw new FlFrameworkException("typeNamePair is null");
        }
        const objectPoolKey = this.findTypeNamePair(typeNamePair);
        if (!objectPoolKey) {
            return false;
        }
        const objectPool = this._objectPoolMap.get(objectPoolKey);
        if (objectPool) {
            objectPool.shutdown();
            return this._objectPoolMap.delete(objectPoolKey);
        }
        return false;
    }
    internalHasObjectPool(typeNamePair) {
        return this.findTypeNamePair(typeNamePair) != null;
    }
    internalGetObjectPool(typeNamePair) {
        const objectPoolKey = this.findTypeNamePair(typeNamePair);
        return objectPoolKey ? this._objectPoolMap.get(objectPoolKey) : null;
    }
    internalCreateObjectPool(type, name, allowMultiSpawn, autoReleaseInterval, capacity, expiredTime, priority) {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (this.hasObjectPool(type, name)) {
            throw new FlFrameworkException(`ObjectPool ${type.name} is already exists.`);
        }
        const objectPool = new ObjectPool(type, name, allowMultiSpawn, autoReleaseInterval, capacity, expiredTime, priority);
        this._objectPoolMap.set(new TypeNamePair(type, name), objectPool);
        return objectPool;
    }
    findTypeNamePair(typeNamePair) {
        for (const key of this._objectPoolMap.keys()) {
            if (key.equals(typeNamePair)) {
                return key;
            }
        }
        return null;
    }
    defaultObjectPoolSortFunction(a, b) {
        return a.priority - b.priority;
    }
    /**
     * 释放对象池中的可释放对象。
    */
    release() {
        this.getAllObjectPools(this._cachedAllObjectPools);
        for (const objectPool of this._cachedAllObjectPools) {
            objectPool.release();
        }
    }
    releaseAllUnused() {
        this.getAllObjectPools(this._cachedAllObjectPools);
        for (const objectPool of this._cachedAllObjectPools) {
            objectPool.releaseAllUnused();
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-21 09:26:52
 * @LastEditTime: 2025-04-22 15:21:43
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\index.ts
 * @Description:
 */

var index$i = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLObject: FLObject,
    FLObjectBase: FLObjectBase,
    FLObjectInfo: FLObjectInfo,
    FLObjectPoolModule: FLObjectPoolModule,
    ObjectPool: ObjectPool,
    ObjectPoolBase: ObjectPoolBase
});

/*
 * @Author: Feeling
 * @Date: 2025-03-25 13:53:58
 * @LastEditTime: 2025-03-25 13:56:21
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-ctrl-info.ts
 * @Description:
 */
class UICtrlInfo {
    _uiCtrl;
    _paused;
    _covered;
    constructor() {
        this.clear();
    }
    get uiCtrl() {
        return this._uiCtrl;
    }
    get paused() {
        return this._paused;
    }
    set paused(value) {
        this._paused = value;
    }
    get covered() {
        return this._covered;
    }
    set covered(value) {
        this._covered = value;
    }
    static create(uiCtrl) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI Ctrl is invalid.");
        }
        const uiCtrlInfo = ReferencePool.acquire(UICtrlInfo);
        uiCtrlInfo._uiCtrl = uiCtrl;
        uiCtrlInfo._paused = true;
        uiCtrlInfo._covered = true;
        return uiCtrlInfo;
    }
    clear() {
        this._uiCtrl = null;
        this._paused = false;
        this._covered = false;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:28:50
 * @LastEditTime: 2025-04-30 14:17:30
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\close-ui-ctrl-complete-event-args.ts
 * @Description:
 */
class CloseUICtrlCompleteEventArgs extends FlFrameworkEventArgs {
    _serialId;
    _uiCtrlAssetName;
    _uiGroup;
    _userData;
    _uiBundleName;
    _uiPrefabName;
    constructor() {
        super();
        this.clear();
    }
    get serialId() {
        return this._serialId;
    }
    get uiCtrlAssetName() {
        return this._uiCtrlAssetName;
    }
    get uiGroup() {
        return this._uiGroup;
    }
    get userData() {
        return this._userData;
    }
    /**
     * 创建事件参数。
     * @param serialId 界面序列编号。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroup 界面所属的界面组。
     * @param userData 用户自定义数据。
     * @return {CloseUICtrlCompleteEventArgs} 事件参数。
     */
    static create(serialId, uiCtrlAssetName, uiGroup, userData) {
        let args = ReferencePool.acquire(CloseUICtrlCompleteEventArgs);
        args._serialId = serialId;
        args._uiCtrlAssetName = uiCtrlAssetName;
        args._uiGroup = uiGroup;
        args._userData = userData;
        return args;
    }
    clear() {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroup = null;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 10:26:03
 * @LastEditTime: 2025-03-25 10:38:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-dependency-asset-event-args.ts
 * @Description:
 */
class OpenUICtrlDependencyAssetEventArgs extends FlFrameworkEventArgs {
    _serialId;
    _uiCtrlAssetName;
    _uiGroupName;
    _pauseCoverdUiCtrl;
    _dependencyAssetName;
    _loadedCount;
    _totalCount;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    /**
     * 获取序列ID。
     *
     * @returns 返回序列ID。
    */
    get serialId() {
        return this._serialId;
    }
    /**
     * 获取UI控件资源名称。
     *
     * @returns 返回UI控件资源名称。
    */
    get uiCtrlAssetName() {
        return this._uiCtrlAssetName;
    }
    /**
     * 获取UI组名称。
     *
     * @returns 返回UI组名称。
    */
    get uiGroupName() {
        return this._uiGroupName;
    }
    /**
     * 获取是否暂停覆盖的UI控件。
     *
     * @returns 返回是否暂停覆盖的UI控件。
    */
    get pauseCoverdUiCtrl() {
        return this._pauseCoverdUiCtrl;
    }
    /**
     * 获取依赖资源名称。
     *
     * @returns 返回依赖资源名称。
    */
    get dependencyAssetName() {
        return this._dependencyAssetName;
    }
    /**
     * 获取已加载的资源数量。
     *
     * @returns 返回已加载的资源数量。
    */
    get loadedCount() {
        return this._loadedCount;
    }
    /**
     * 获取总资源数量。
     *
     * @returns 返回总资源数量。
    */
    get totalCount() {
        return this._totalCount;
    }
    /**
     * 获取用户自定义数据。
     *
     * @returns 返回用户自定义数据。
    */
    get userData() {
        return this._userData;
    }
    /**
     * 创建打开界面时加载依赖资源事件。
     *
     * @param serialId - 序列ID，用于标识事件的唯一性。
     * @param uiCtrlAssetName - UI控件资源名称，表示与事件相关的UI控件资源。
     * @param uiGroupName - UI组名称，表示UI控件所属的组。
     * @param pauseCoverdUiCtrl - 是否暂停覆盖的UI控件，控制UI控件的显示行为。
     * @param dependencyAssetName - 依赖资源名称，表示UI控件所依赖的资源。
     * @param loadedCount - 已加载的资源数量，用于跟踪资源加载进度。
     * @param totalCount - 总资源数量，表示需要加载的资源总数。
     * @param userData - 用户自定义数据，可选参数，用于传递额外的用户信息。
     *
     * @returns 返回一个初始化后的 `OpenUICtrlDependencyAssetEventArgs` 实例。
    */
    static create(serialId, uiCtrlAssetName, uiGroupName, pauseCoverdUiCtrl, dependencyAssetName, loadedCount, totalCount, userData) {
        let evt = ReferencePool.acquire(OpenUICtrlDependencyAssetEventArgs);
        evt._serialId = serialId;
        evt._uiCtrlAssetName = uiCtrlAssetName;
        evt._uiGroupName = uiGroupName;
        evt._pauseCoverdUiCtrl = pauseCoverdUiCtrl;
        evt._dependencyAssetName = dependencyAssetName;
        evt._loadedCount = loadedCount;
        evt._totalCount = totalCount;
        evt._userData = userData;
        return evt;
    }
    clear() {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._pauseCoverdUiCtrl = false;
        this._dependencyAssetName = null;
        this._loadedCount = 0;
        this._totalCount = 0;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 10:42:37
 * @LastEditTime: 2025-03-29 17:02:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-failure-event-args.ts
 * @Description:
 */
class OpenUICtrlFailureEventArgs extends FlFrameworkEventArgs {
    _serialId;
    _uiCtrlAssetName;
    _uiGroupName;
    _pauseCoveredUICtrl;
    _errorMsg;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    clear() {
        this._serialId = 0;
        this._uiCtrlAssetName = "";
        this._uiGroupName = "";
        this._pauseCoveredUICtrl = false;
        this._errorMsg = "";
        this._userData = null;
    }
    get serialId() {
        return this._serialId;
    }
    get uiCtrlAssetName() {
        return this._uiCtrlAssetName;
    }
    get uiGroupName() {
        return this._uiGroupName;
    }
    get pauseCoveredUICtrl() {
        return this._pauseCoveredUICtrl;
    }
    get errorMsg() {
        return this._errorMsg;
    }
    get userData() {
        return this._userData;
    }
    /**
     * 创建事件。
     *
     * @param serialId 界面序列ID。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroupName 界面组名称。
     * @param pauseCoveredUIForm 是否暂停被覆盖的界面。
     * @param errorMsg 错误信息。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
     *
    **/
    static create(serialId, uiCtrlAssetName, uiGroupName, pauseCoveredUIForm, errorMsg, userData) {
        let eventArgs = ReferencePool.acquire(OpenUICtrlFailureEventArgs);
        eventArgs._serialId = serialId;
        eventArgs._uiCtrlAssetName = uiCtrlAssetName;
        eventArgs._uiGroupName = uiGroupName;
        eventArgs._pauseCoveredUICtrl = pauseCoveredUIForm;
        eventArgs._errorMsg = errorMsg;
        eventArgs._userData = userData;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 10:38:38
 * @LastEditTime: 2025-03-25 10:41:14
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-success-event-args.ts
 * @Description: 打开界面成功事件。
 */
class OpenUICtrlSuccessEventArgs extends FlFrameworkEventArgs {
    _uiCtrl;
    _duration;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    /**
     * 获取打开成功的界面。
    */
    get uiCtrl() {
        return this._uiCtrl;
    }
    /**
     * 获取打开界面耗时。
    */
    get duration() {
        return this._duration;
    }
    /**
     * 获取用户自定义数据。
    */
    get userData() {
        return this._userData;
    }
    /**
     * 创建事件。
     *
     * @param uiCtrl 要打开的界面。
     * @param duration 打开界面耗时。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
    */
    static create(uiCtrl, duration, userData) {
        let eventArgs = ReferencePool.acquire(OpenUICtrlSuccessEventArgs);
        eventArgs._uiCtrl = uiCtrl;
        eventArgs._duration = duration;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._uiCtrl = null;
        this._duration = 0;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 11:10:40
 * @LastEditTime: 2025-04-22 11:03:57
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\open-ui-ctrl-update-event-args.ts
 * @Description:
*/
class OpenUICtrlUpdateEventArgs extends FlFrameworkEventArgs {
    _serialId;
    _uiCtrlAssetName;
    _uiGroupName;
    _pauseCoveredUICtrl;
    _progress;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    /**
     * 获取界面组序列号。
     *
     * @returns 返回界面组序列号。
    **/
    get serialId() {
        return this._serialId;
    }
    /**
     * 获取界面资源名称。
     *
     * @returns 返回界面资源名称。
    **/
    get uiCtrlAssetName() {
        return this._uiCtrlAssetName;
    }
    /**
     * 获取界面组名称。
     *
     * @returns 返回界面组名称。
    **/
    get uiGroupName() {
        return this._uiGroupName;
    }
    /**
     * 获取是否暂停被覆盖的界面。
     *
     * @returns 返回是否暂停被覆盖的界面。
    **/
    get pauseCoveredUICtrl() {
        return this._pauseCoveredUICtrl;
    }
    /**
     * 获取进度。
     *
     * @returns 返回进度。
    **/
    get progress() {
        return this._progress;
    }
    /**
     * 获取用户自定义数据。
     *
     * @returns 返回用户自定义数据。
    **/
    get userData() {
        return this._userData;
    }
    /**
     * 创建事件参数。
     *
     * @param serialId 界面组序列号。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroupName 界面组名称。
     * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
     * @param progress 进度。
     * @param userData 用户自定义数据。
     * @returns 返回事件参数。
    **/
    static create(serialId, uiCtrlAssetName, uiGroupName, pauseCoveredUICtrl, progress, userData) {
        let eventArgs = ReferencePool.acquire(OpenUICtrlUpdateEventArgs);
        eventArgs._serialId = serialId;
        eventArgs._uiCtrlAssetName = uiCtrlAssetName;
        eventArgs._uiGroupName = uiGroupName;
        eventArgs._pauseCoveredUICtrl = pauseCoveredUICtrl;
        eventArgs._progress = progress;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroupName = null;
        this._pauseCoveredUICtrl = false;
        this._progress = 0;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 11:52:48
 * @LastEditTime: 2025-03-25 15:57:21
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\open-ui-ctrl-info.ts
 * @Description:
 */
class OpenUICtrlInfo {
    _uiid;
    _uiGroup;
    _pauseCoveredUICtrl;
    _userData;
    _showConfig;
    constructor() {
        this.clear();
    }
    get UIID() {
        return this._uiid;
    }
    get uiGroup() {
        return this._uiGroup;
    }
    get pauseCoveredUICtrl() {
        return this._pauseCoveredUICtrl;
    }
    get userData() {
        return this._userData;
    }
    get showConfig() {
        return this._showConfig;
    }
    static create(serialId, uiGroup, pauseCoveredUICtrl, userData, showConfig) {
        let openUICtrlInfo = ReferencePool.acquire(OpenUICtrlInfo);
        openUICtrlInfo._uiid = serialId;
        openUICtrlInfo._uiGroup = uiGroup;
        openUICtrlInfo._pauseCoveredUICtrl = pauseCoveredUICtrl;
        openUICtrlInfo._userData = userData;
        openUICtrlInfo._showConfig = showConfig ?? null;
        return openUICtrlInfo;
    }
    clear() {
        this._uiid = 0;
        this._uiGroup = null;
        this._pauseCoveredUICtrl = false;
        this._userData = null;
        this._showConfig = null;
    }
}

class UICtrlInstanceObject extends FLObjectBase {
    _uiCtrlAsset;
    _uiCtrlHelper;
    _instanceScope;
    constructor() {
        super();
        this._uiCtrlAsset = null;
        this._uiCtrlHelper = null;
        this._instanceScope = null;
    }
    static create(name, uiCtrlAsset, uiCtrlInstance, uiCtrlHelper, instanceScope) {
        if (!uiCtrlAsset) {
            throw new FlFrameworkException("UICtrlInstanceObject uiCtrlAsset is invalid.");
        }
        if (!uiCtrlHelper) {
            throw new FlFrameworkException("UICtrlInstanceObject uiCtrlHelper is invalid.");
        }
        const uiCtrlInstanceObject = ReferencePool.acquire(UICtrlInstanceObject);
        uiCtrlInstanceObject.init(uiCtrlInstance, name);
        uiCtrlInstanceObject._uiCtrlAsset = uiCtrlAsset;
        uiCtrlInstanceObject._uiCtrlHelper = uiCtrlHelper;
        uiCtrlInstanceObject._instanceScope = instanceScope ?? null;
        return uiCtrlInstanceObject;
    }
    clear() {
        super.clear();
        this._uiCtrlAsset = null;
        this._uiCtrlHelper = null;
        this._instanceScope = null;
    }
    release(isShutdowns) {
        const instanceScope = this._instanceScope;
        this._instanceScope = null;
        instanceScope?.dispose();
        this._uiCtrlHelper?.releaseUICtrl(this._uiCtrlAsset, this.target);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 13:34:47
 * @LastEditTime: 2025-03-25 15:53:10
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-group.ts
 * @Description:
 */
class UIGroup {
    _name;
    _depth;
    _pause;
    _uiGroupHelper;
    _uiCtrlInfoList;
    _cacheNode;
    /**
     * @description: 构造函数。
     * @param {string} name 界面组名称。
     * @param {number} depth 界面组深度。
     * @param {IUIGroupHelper} uiGroupHelper 界面组辅助器。
     * @return {*}
    */
    constructor(name, depth, uiGroupHelper) {
        if (!name) {
            throw new FlFrameworkException("UIGroup name is invalid.");
        }
        if (!uiGroupHelper) {
            throw new FlFrameworkException("UIGroup uiGroupHelper is invalid.");
        }
        this._name = name;
        this._depth = depth;
        this._pause = false;
        this._uiGroupHelper = uiGroupHelper;
        this._uiCtrlInfoList = new FLFrameworkLinkedList();
        this._cacheNode = null;
    }
    /**
     * @description: 获取界面组名称。
     * @return {string}
    */
    get name() {
        return this._name;
    }
    /**
     * @description: 获取或设置界面组深度。
     * @return {number}
    */
    get depth() {
        return this._depth;
    }
    set depth(value) {
        if (value === this._depth) {
            return;
        }
        this._depth = value;
        this._uiGroupHelper.setDepth(this.depth);
        this.refresh();
    }
    /**
     * @description: 获取或设置界面组是否暂停。
     * @return {boolean}
    */
    get pause() {
        return this._pause;
    }
    set pause(value) {
        if (value === this._pause) {
            return;
        }
        this._pause = value;
        this.refresh();
    }
    /**
     * @description: 获取界面组中界面数量。
     * @return {number}
    */
    get uiCtrlCount() {
        return this._uiCtrlInfoList.count;
    }
    /**
     * @description: 获取当前界面控制器。
     * @return {IUICtrl}
    */
    get currentUICtrl() {
        return this._uiCtrlInfoList.first?.value?.uiCtrl;
    }
    /**
     * @description: 获取界面组辅助器。
     * @return {IUIGroupHelper}
    */
    get groupHelper() {
        return this._uiGroupHelper;
    }
    /**
     * @description: 界面组轮询。
     * @param elapseSeconds - 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds - 真实流逝时间，以秒为单位。
     * @returns 无返回值。
    */
    update(elapseSeconds, realElapseSeconds) {
        let current = this._uiCtrlInfoList.first;
        while (current) {
            this._cacheNode = current.next;
            if (!current.value.paused) {
                current.value.uiCtrl.onUpdate(elapseSeconds, realElapseSeconds);
            }
            current = this._cacheNode;
            this._cacheNode = null;
        }
    }
    hasUICtrl(uiCtrl) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.UIID === uiCtrl) {
                    return true;
                }
            }
        }
        else if (typeof uiCtrl === "string") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return true;
                }
            }
        }
        else {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl instanceof uiCtrl) {
                    return true;
                }
            }
        }
        return false;
    }
    getUICtrl(uiCtrl) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.UIID === uiCtrl) {
                    return uiCtrlInfo.uiCtrl;
                }
            }
        }
        else if (typeof uiCtrl === "string") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return uiCtrlInfo.uiCtrl;
                }
            }
        }
        else {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl instanceof uiCtrl) {
                    return uiCtrlInfo.uiCtrl;
                }
            }
        }
        return null;
    }
    getUICtrls(uiCtrl, outList) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        outList = outList || [];
        if (typeof uiCtrl === "string") {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    outList.push(uiCtrlInfo.uiCtrl);
                }
            }
        }
        else {
            for (const uiCtrlInfo of this._uiCtrlInfoList) {
                if (uiCtrlInfo.uiCtrl instanceof uiCtrl) {
                    outList.push(uiCtrlInfo.uiCtrl);
                }
            }
        }
        return outList;
    }
    /**
     * @description: 从界面组中获取所有界面。
     * @return {IUICtrl}
    */
    getAllUICtrls(outList) {
        outList = outList || [];
        outList.length = 0;
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            outList.push(uiCtrlInfo.uiCtrl);
        }
        return outList;
    }
    /**
     * @description: 添加界面。
     * @param {IUICtrl} uiCtrl 界面。
     * @return {void}
    */
    addUICtrl(uiCtrl) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl info is invalid.");
        }
        this._uiCtrlInfoList.addFirst(UICtrlInfo.create(uiCtrl));
    }
    /**
     * @description: 移除界面。
     * @param {IUICtrl} uiCtrl 界面。
     * @return {void}
    */
    removeUICtrl(uiCtrl) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl info is invalid.");
        }
        let uiCtrlInfo = this.getUICtrlInfo(uiCtrl);
        if (!uiCtrlInfo) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        if (!uiCtrlInfo.covered) {
            uiCtrlInfo.covered = true;
            uiCtrl.onCover();
        }
        if (!uiCtrlInfo.paused) {
            uiCtrlInfo.paused = true;
            uiCtrl.onPause();
        }
        if (this._cacheNode && this._cacheNode.value === uiCtrlInfo) {
            this._cacheNode = this._cacheNode.next;
        }
        if (!this._uiCtrlInfoList.remove(uiCtrlInfo)) {
            throw new FlFrameworkException(`UI group ${this._name} not exists specified UI ctrl [${uiCtrl.UIID} ${uiCtrl.uiCtrlAssetName}].`);
        }
        ReferencePool.release(uiCtrlInfo);
    }
    /**
     * @description: 激活界面。
     * @param {IUICtrl} uiCtrl 界面。
     * @param {Object} userData 用户自定义数据。
     * @return {void}
    */
    activeUICtrl(uiCtrl, userData) {
        let uiCtrlInfo = this.getUICtrlInfo(uiCtrl);
        if (!uiCtrlInfo) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        this._uiCtrlInfoList.remove(uiCtrlInfo);
        this._uiCtrlInfoList.addFirst(uiCtrlInfo);
    }
    /**
     * @description: 刷新界面组。
     * @return {void}
    */
    refresh() {
        let current = this._uiCtrlInfoList.first;
        let pause = this._pause;
        let cover = false;
        let depth = this.uiCtrlCount;
        while (current && current.value) {
            const next = current.next;
            current.value.uiCtrl.onDepthChanged(this.depth, depth--);
            if (!current.value) {
                return;
            }
            if (pause) {
                if (!current.value.covered) {
                    current.value.covered = true;
                    current.value.uiCtrl.onCover();
                    if (!current.value) {
                        return;
                    }
                }
                if (!current.value.paused) {
                    current.value.paused = true;
                    current.value.uiCtrl.onPause();
                    if (!current.value) {
                        return;
                    }
                }
            }
            else {
                if (current.value.paused) {
                    current.value.paused = false;
                    current.value.uiCtrl.onResume();
                    if (!current.value) {
                        return;
                    }
                }
                if (current.value.uiCtrl.pauseCoverdUICtrl) {
                    pause = true;
                }
                if (cover) {
                    if (!current.value.covered) {
                        current.value.covered = true;
                        current.value.uiCtrl.onCover();
                        if (!current.value) {
                            return;
                        }
                    }
                }
                else {
                    if (current.value.covered) {
                        current.value.covered = false;
                        current.value.uiCtrl.onUncover();
                        if (!current.value) {
                            return;
                        }
                    }
                    cover = true;
                }
            }
            current = next;
        }
    }
    internalGetUICtrls(uiCtrl, outList) {
        outList = outList || [];
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            if (uiCtrlInfo.uiCtrl.uiCtrlAssetName === uiCtrl) {
                outList.push(uiCtrlInfo.uiCtrl);
            }
        }
        return outList;
    }
    internalGetAllUICtrls(outList) {
        outList = outList || [];
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            outList.push(uiCtrlInfo.uiCtrl);
        }
        return outList;
    }
    /**
     * @description: 获取界面信息。
     * @param {IUICtrl} uiCtrl 界面。
     * @return {UICtrlInfo}
    */
    getUICtrlInfo(uiCtrl) {
        if (!uiCtrl) {
            throw new FlFrameworkException("UI ctrl info is invalid.");
        }
        for (const uiCtrlInfo of this._uiCtrlInfoList) {
            if (uiCtrlInfo.uiCtrl === uiCtrl) {
                return uiCtrlInfo;
            }
        }
        return null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 16:32:58
 * @LastEditTime: 2025-09-07 01:40:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\ui-module.ts
 * @Description: UI module.
 */
class UIModule extends FLFrameworkModule {
    _uiGroupMap;
    _uiCtrlBeingLoadedMap;
    _uiCtrlToReleaseOnLoadSet;
    _uiCtrlSessionScopeMap;
    _recycleQueue;
    _objectPoolManager;
    _assetManager;
    _instancePool;
    _uiCtrlHelper;
    _isShutdown;
    _openUICtrlSuccessEventHandler;
    _openUICtrlFailureEventHandler;
    _openUICtrlUpdateEventHandler;
    _openUICtrlDependencyAssetEventHandler;
    _closeUICtrlCompleteEventHandler;
    constructor() {
        super();
        this._uiGroupMap = new Map();
        this._uiCtrlBeingLoadedMap = new Map();
        this._uiCtrlToReleaseOnLoadSet = new Set();
        this._uiCtrlSessionScopeMap = new Map();
        this._recycleQueue = new Queue();
        this._objectPoolManager = null;
        this._assetManager = null;
        this._uiCtrlHelper = null;
        this._instancePool = null;
        this._isShutdown = false;
        this._openUICtrlSuccessEventHandler = new FCEventHandler();
        this._openUICtrlFailureEventHandler = new FCEventHandler();
        this._openUICtrlUpdateEventHandler = new FCEventHandler();
        this._openUICtrlDependencyAssetEventHandler = new FCEventHandler();
        this._closeUICtrlCompleteEventHandler = new FCEventHandler();
    }
    /**
     * 获取所有UI组数量。
    */
    get uiGroupCount() {
        return this._uiGroupMap.size;
    }
    /**
     * 获取或设置界面实例对象池自动释放可释放对象的间隔秒数。
    */
    get instanceAutoReleaseInterval() {
        return this._instancePool.autoReleaseInterval;
    }
    set instanceAutoReleaseInterval(value) {
        this._instancePool.autoReleaseInterval = value;
    }
    /**
     * 获取或设置界面实例对象池容量。
    */
    get instanceCapacity() {
        return this._instancePool.capacity;
    }
    set instanceCapacity(value) {
        this._instancePool.capacity = value;
    }
    /**
     * 获取或设置界面实例对象池过期时间。
    */
    get instanceExpireTime() {
        return this._instancePool.expiredTime;
    }
    set instanceExpireTime(value) {
        this._instancePool.expiredTime = value;
    }
    /**
     * 获取或设置界面实例对象池优先级。
    */
    get instancePriority() {
        return this._instancePool.priority;
    }
    set instancePriority(value) {
        this._instancePool.priority = value;
    }
    openUICtrlSuccess = {
        add: (value) => {
            this._openUICtrlSuccessEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlSuccessEventHandler.unsubscribe(value);
        }
    };
    openUICtrlFail = {
        add: (value) => {
            this._openUICtrlFailureEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlFailureEventHandler.unsubscribe(value);
        }
    };
    openUICtrlUpdate = {
        add: (value) => {
            this._openUICtrlUpdateEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlUpdateEventHandler.unsubscribe(value);
        }
    };
    closeUICtrlComplete = {
        add: (value) => {
            this._closeUICtrlCompleteEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._closeUICtrlCompleteEventHandler.unsubscribe(value);
        }
    };
    openUICtrlDependencyAsset = {
        add: (value) => {
            this._openUICtrlDependencyAssetEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlDependencyAssetEventHandler.unsubscribe(value);
        }
    };
    /**
     * Update UI module state.
     * @param elapseSeconds Logical elapsed seconds.
     * @param realElapseSec Real elapsed seconds.
    */
    update(elapseSeconds, realElapseSec) {
        this.drainRecycleQueue();
        this._uiGroupMap.forEach((uiGroup) => {
            uiGroup.update(elapseSeconds, realElapseSec);
        });
    }
    destroy() {
        this._isShutdown = true;
        const errorCollector = new FLErrorCollector();
        try {
            errorCollector.run(() => this.closeAllLoadedUICtrls());
            errorCollector.run(() => this.closeAllLoadingUICtrls());
            errorCollector.run(() => this.drainRecycleQueue());
        }
        finally {
            for (const scope of this._uiCtrlSessionScopeMap.values()) {
                this.disposeAssetScopeSafely(scope);
            }
            this._openUICtrlSuccessEventHandler.clear();
            this._openUICtrlFailureEventHandler.clear();
            this._openUICtrlUpdateEventHandler.clear();
            this._openUICtrlDependencyAssetEventHandler.clear();
            this._closeUICtrlCompleteEventHandler.clear();
            this._uiGroupMap.clear();
            this._uiCtrlBeingLoadedMap.clear();
            this._uiCtrlToReleaseOnLoadSet.clear();
            this._uiCtrlSessionScopeMap.clear();
            this._recycleQueue.clear();
        }
        errorCollector.throwIfAny();
    }
    /**
     * 设置对象池管理器。
     * @param objectPoolManager 对象池管理器。
    */
    setObjectPoolModule(objectPoolManager) {
        if (!objectPoolManager) {
            throw new FlFrameworkException("ObjectPoolModule is invalid.");
        }
        this._objectPoolManager = objectPoolManager;
        this._instancePool = this._objectPoolManager.createSingleSpawnObjectPool(UICtrlInstanceObject, "UI Instance Pool");
    }
    /**
     * 设置资源管理器。
     * @param assetManager 资源管理器。
    */
    setAssetModule(assetManager) {
        if (!assetManager) {
            throw new FlFrameworkException("FLAssetModule is invalid.");
        }
        this._assetManager = assetManager;
    }
    /**
     * 设置界面控制器辅助器。
     * @param uiCtrlHelper 界面控制器辅助器。
    */
    setUICtrlHelper(uiCtrlHelper) {
        if (!uiCtrlHelper) {
            throw new FlFrameworkException("UICtrlHelper is invalid.");
        }
        this._uiCtrlHelper = uiCtrlHelper;
    }
    /**
     * 获取界面组。
     * @param uiGroupName 界面组名称。
     */
    getUIGroup(uiGroupName) {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        return this._uiGroupMap.get(uiGroupName);
    }
    /**
     * 是否存在界面组。
     * @param uiGroupName
     * @returns
    */
    hasUIGroup(uiGroupName) {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        return this._uiGroupMap.has(uiGroupName);
    }
    /**
     * 增加界面组。
     * @param uiGroupName 界面组名称。
     * @param uiGroupHelper 界面组辅助器。
     * @param uiGroupDepth 界面组深度。
     * @return {boolean} 是否增加界面组成功。
    */
    addUIGroup(uiGroupName, uiGroupHelper, uiGroupDepth) {
        if (!uiGroupName) {
            throw new FlFrameworkException("uiGroupName is invalid.");
        }
        if (!uiGroupHelper) {
            throw new FlFrameworkException("uiGroupHelper is invalid.");
        }
        uiGroupDepth = uiGroupDepth || 0;
        if (this.hasUIGroup(uiGroupName)) {
            return false;
        }
        this._uiGroupMap.set(uiGroupName, new UIGroup(uiGroupName, uiGroupDepth, uiGroupHelper));
        return true;
    }
    /**
     * 获取所有界面组。
     * @param outList 获取到的界面组列表。
     * @return {IUIGroup[]} 所有界面组。
    */
    getAllUIGroups(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._uiGroupMap.values());
        return outList;
    }
    hasUICtrl(UIID) {
        if (typeof UIID === "string" && !UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (const [_, uiGroup] of this._uiGroupMap) {
            if (typeof UIID === "string" && uiGroup.hasUICtrl(UIID)) {
                return true;
            }
            else if (typeof UIID === "number" && uiGroup.hasUICtrl(UIID)) {
                return true;
            }
        }
        return false;
    }
    getUICtrl(UIID) {
        if (typeof UIID === "string" && !UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (const [_, uiGroup] of this._uiGroupMap) {
            if (typeof UIID === "string") {
                const uiCtrl = uiGroup.getUICtrl(UIID);
                if (uiCtrl) {
                    return uiCtrl;
                }
            }
            else if (typeof UIID === "number") {
                const uiCtrl = uiGroup.getUICtrl(UIID);
                if (uiCtrl) {
                    return uiCtrl;
                }
            }
        }
        return null;
    }
    /**
     * 获取界面。
     * 根据资源名获取全部界面实例。
     * @return {IUICtrl[]} 界面。
    */
    getUICtrls(uiCtrlAssetName, outList) {
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        outList = outList || [];
        for (const [_, uiGroup] of this._uiGroupMap) {
            uiGroup.getUICtrls(uiCtrlAssetName, outList);
        }
        return outList;
    }
    /**
     * 获取所有已加载的界面。
     * @param outList 获取到的界面列表。
     * @return {IUICtrl[]} 所有界面。
    */
    getAllLoadedUICtrls(outList) {
        outList = outList || [];
        outList.length = 0;
        for (const [_, uiGroup] of this._uiGroupMap) {
            uiGroup.internalGetAllUICtrls(outList);
        }
        return outList;
    }
    /**
     * 获取所有正在加载界面的序列编号。
     * @param outList 所有正在加载界面的序列编号。
     * @return {number[]} 所有正在加载界面的序列编号。
    */
    getAllLoadingUICtrlUIIDs(outList) {
        outList = outList || [];
        outList.length = 0;
        for (const [key] of this._uiCtrlBeingLoadedMap) {
            outList.push(key);
        }
        return outList;
    }
    isLoadingUICtrl(UIID) {
        if (typeof UIID === "string" && !UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        if (typeof UIID === "number") {
            return this._uiCtrlBeingLoadedMap.has(UIID);
        }
        for (const value of this._uiCtrlBeingLoadedMap.values()) {
            if (value === UIID) {
                return true;
            }
        }
        return false;
    }
    /**
     * 是否有效界面。
     * @param uiCtrl 界面。
     * @return {boolean} 是否有效界面。
    */
    isValidUICtrl(uiCtrl) {
        if (!uiCtrl) {
            return false;
        }
        return this.hasUICtrl(uiCtrl.UIID);
    }
    /**
     * 打开指定的界面控制器。
     * @param UIID 界面唯一编号。
     * @param uiGroupName 界面组名称。
     * @param userData 传递给界面控制器的用户数据。
     * @param pauseCoveredUIForm 是否暂停被覆盖的界面。
     * @returns 打开的界面控制器序列号。
    */
    openUICtrl(UIID, uiGroupName, userData, pauseCoveredUIForm) {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._uiCtrlHelper) {
            throw new FlFrameworkException("You must set ui ctrl helper first.");
        }
        if (!this._instancePool) {
            throw new FlFrameworkException("You must set object pool module first.");
        }
        const showConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
        if (!showConfig) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
        }
        this.ensureUICtrlCanOpen(UIID);
        const uiCtrlAssetName = showConfig.prefabPath;
        const bundleName = showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (!uiGroupName) {
            throw new FlFrameworkException("UI group name is invalid.");
        }
        const uiGroup = this.getUIGroup(uiGroupName);
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group ${uiGroupName} is not exist.`);
        }
        // bundleName = bundleName || "resources";
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            this._uiCtrlBeingLoadedMap.set(UIID, assetPath);
            this._assetManager.loadPrefab(bundleName, uiCtrlAssetName, (handle) => {
                let showData = OpenUICtrlInfo.create(UIID, uiGroup, pauseCoveredUIForm, userData, showConfig);
                if (handle.isSucceed) {
                    //加载回调需要提供一个加载耗时
                    this.loadAssetSuccessCallback(UIID, assetPath, handle.asset, handle.duration, showData);
                }
                else {
                    this.loadAssetFailureCallback(assetPath, handle.status, handle.error?.message ?? "Load UI ctrl failure.", showData);
                }
            });
        }
        else {
            this.internalOpenUICtrl(UIID, assetPath, uiGroup, uiCtrlInstanceObject.target, pauseCoveredUIForm, false, 0, userData, showConfig);
        }
        return UIID;
    }
    async openUICtrlAsync(UIID, uiGroupName, userData, pauseCoveredUIForm) {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._uiCtrlHelper) {
            throw new FlFrameworkException("You must set ui ctrl helper first.");
        }
        if (!this._instancePool) {
            throw new FlFrameworkException("You must set object pool module first.");
        }
        const showConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
        if (!showConfig) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
        }
        this.ensureUICtrlCanOpen(UIID);
        const uiCtrlAssetName = showConfig.prefabPath;
        const bundleName = showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (!uiGroupName) {
            throw new FlFrameworkException("UI group name is invalid.");
        }
        const uiGroup = this.getUIGroup(uiGroupName);
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group ${uiGroupName} is not exist.`);
        }
        // bundleName = bundleName || "resources";
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            this._uiCtrlBeingLoadedMap.set(UIID, assetPath);
            let handle = await this._assetManager.loadPrefabAsync(bundleName, uiCtrlAssetName);
            let showData = OpenUICtrlInfo.create(UIID, uiGroup, pauseCoveredUIForm, userData, showConfig);
            if (handle.isSucceed) {
                //加载回调需要提供一个加载耗时
                const uiCtrl = this.loadAssetSuccessCallback(UIID, assetPath, handle.asset, handle.duration, showData);
                if (uiCtrl) {
                    return uiCtrl;
                }
                throw new FlFrameworkException(`UI ctrl ${UIID} open was cancelled.`);
            }
            this.loadAssetFailureCallback(assetPath, handle.status, handle.error?.message ?? "Load UI ctrl failure.", showData);
            throw new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${handle.status}.`);
        }
        else {
            return this.internalOpenUICtrl(UIID, assetPath, uiGroup, uiCtrlInstanceObject.target, pauseCoveredUIForm, false, 0, userData, showConfig);
        }
    }
    closeUICtrl(UIID, userData) {
        let uiCtrl;
        if (typeof UIID === "number") {
            if (this.isLoadingUICtrl(UIID)) {
                this._uiCtrlToReleaseOnLoadSet.add(UIID);
                this._uiCtrlBeingLoadedMap.delete(UIID);
                return;
            }
            uiCtrl = this.getUICtrl(UIID);
            if (!uiCtrl) {
                throw new FlFrameworkException(`UI ctrl ${UIID} is not exist.`);
            }
        }
        else {
            uiCtrl = UIID;
        }
        if (!uiCtrl) {
            throw new FlFrameworkException(`UI ctrl is not exist.`);
        }
        const uiGroup = uiCtrl.uiGroup;
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group is not exist.`);
        }
        uiGroup.removeUICtrl(uiCtrl);
        let closeError = null;
        try {
            uiCtrl.onClose(this._isShutdown, userData);
        }
        catch (error) {
            closeError = error;
        }
        finally {
            this.disposeUICtrlSessionScope(uiCtrl);
            uiGroup.refresh();
            if (!this._closeUICtrlCompleteEventHandler.isEmpty) {
                const closeUICtrlCompleteEventArgs = CloseUICtrlCompleteEventArgs.create(uiCtrl.UIID, uiCtrl.uiCtrlAssetName, uiGroup, userData);
                this._closeUICtrlCompleteEventHandler.fire(this, closeUICtrlCompleteEventArgs);
                ReferencePool.release(closeUICtrlCompleteEventArgs);
            }
            this._recycleQueue.enqueue(uiCtrl);
        }
        if (closeError != null) {
            throw closeError;
        }
    }
    /**
     * 关闭所有已加载的界面控制器。
     * @param userData 可选的用户数据，将传递给每个界面控制器的关闭事件。
    */
    closeAllLoadedUICtrls(userData) {
        const uiCtrlList = this.getAllLoadedUICtrls();
        const errorCollector = new FLErrorCollector();
        for (const uiCtrl of uiCtrlList) {
            if (!this.hasUICtrl(uiCtrl.UIID)) {
                continue;
            }
            errorCollector.run(() => this.closeUICtrl(uiCtrl, userData));
        }
        errorCollector.throwIfAny();
    }
    /**
     * 关闭所有正在加载的界面。
    */
    closeAllLoadingUICtrls() {
        for (const value of this._uiCtrlBeingLoadedMap) {
            this._uiCtrlToReleaseOnLoadSet.add(value[0]);
        }
        this._uiCtrlBeingLoadedMap.clear();
    }
    /**
     * 激活指定的界面控制器。
     * 该方法用于将指定的界面控制器置于激活状态，可能会涉及到界面的显示、焦点处理等操作。
     * 目前该方法尚未实现，调用时会抛出错误。
     * @param uiCtrl 要激活的界面控制器实例。
     * @param userData 可选的用户数据，可用于在激活界面控制器时传递额外信息。
    */
    activeUICtrl(uiCtrl, userData) {
        if (!uiCtrl) {
            throw new FlFrameworkException("uiCtrl is invalid.");
        }
        const uiGroup = uiCtrl.uiGroup;
        if (!uiGroup) {
            throw new FlFrameworkException(`UI group is not exist.`);
        }
        uiGroup.activeUICtrl(uiCtrl, userData);
        uiGroup.refresh();
        uiCtrl.onActive(userData);
    }
    /**
     * 设置界面实例是否被加锁。
     * @param uiCtrlInstance 要设置是否被加锁的界面实例。
     * @param locked 界面实例是否被加锁。
    */
    setUICtrlInstanceLocked(uiCtrlInstance, locked) {
        if (!uiCtrlInstance) {
            throw new FlFrameworkException("uiCtrlInstance is invalid.");
        }
        this._instancePool.setLocked(uiCtrlInstance, locked);
    }
    /**
     * 设置界面实例的优先级。
     * @param uiCtrlInstance 要设置优先级的界面实例。
     * @param priority 界面实例优先级。
     */
    setUICtrlInstancePriority(uiCtrlInstance, priority) {
        if (!uiCtrlInstance) {
            throw new FlFrameworkException("uiCtrlInstance is invalid.");
        }
        this._instancePool.setPriority(uiCtrlInstance, priority);
    }
    /**
     * @param UIID
     * @param assetName
     * @param asset
     * @param duration
     * @param userData
     * @returns
     */
    loadAssetSuccessCallback(UIID, assetName, asset, duration, userData) {
        let openUICtrlInfo = userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (this._isShutdown || this._uiCtrlToReleaseOnLoadSet.has(openUICtrlInfo.UIID)) {
            this._uiCtrlToReleaseOnLoadSet.delete(openUICtrlInfo.UIID);
            this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
            ReferencePool.release(openUICtrlInfo);
            this._uiCtrlHelper.releaseUICtrl(asset, null);
            return null;
        }
        this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
        let uiCtrlInstanceObject = null;
        let instanceScope = null;
        try {
            instanceScope = this.createAssetScopeSafely(`ui-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            uiCtrlInstanceObject = UICtrlInstanceObject.create(assetName, asset, this._uiCtrlHelper.instantiateUICtrl(asset), this._uiCtrlHelper, instanceScope);
            this._instancePool.register(uiCtrlInstanceObject, true);
        }
        catch (error) {
            this.disposeAssetScopeSafely(instanceScope);
            ReferencePool.release(openUICtrlInfo);
            throw error;
        }
        if (!uiCtrlInstanceObject) {
            ReferencePool.release(openUICtrlInfo);
            throw new FlFrameworkException(`Create ui ctrl instance object ${assetName} failed.`);
        }
        try {
            return this.internalOpenUICtrl(UIID, assetName, openUICtrlInfo.uiGroup, uiCtrlInstanceObject.target, openUICtrlInfo.pauseCoveredUICtrl, true, duration, openUICtrlInfo.userData, openUICtrlInfo.showConfig);
        }
        finally {
            ReferencePool.release(openUICtrlInfo);
        }
    }
    loadAssetFailureCallback(assetName, status, errorMsg, userData) {
        let openUICtrlInfo = userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (this._isShutdown || this._uiCtrlToReleaseOnLoadSet.has(openUICtrlInfo.UIID)) {
            this._uiCtrlToReleaseOnLoadSet.delete(openUICtrlInfo.UIID);
            this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
            ReferencePool.release(openUICtrlInfo);
            return null;
        }
        this._uiCtrlBeingLoadedMap.delete(openUICtrlInfo.UIID);
        const appendErrorMessage = `Load UI form failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        if (!this._openUICtrlFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, appendErrorMessage, openUICtrlInfo.userData);
            this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlInfo);
            return null;
        }
        ReferencePool.release(openUICtrlInfo);
        throw new FlFrameworkException(appendErrorMessage);
    }
    loadAssetUpdateCallback(assetName, progress, userData) {
        let openUICtrlInfo = userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (!this._openUICtrlUpdateEventHandler.isEmpty) {
            const openUICtrlUpdateEventArgs = OpenUICtrlUpdateEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, progress, openUICtrlInfo.userData);
            this._openUICtrlUpdateEventHandler.fire(this, openUICtrlUpdateEventArgs);
            ReferencePool.release(openUICtrlUpdateEventArgs);
            return;
        }
    }
    loadAssetDependencyAssetCallback(assetName, dependencyAssetName, loadedCount, totalCount, userData) {
        let openUICtrlInfo = userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        if (!this._openUICtrlDependencyAssetEventHandler.isEmpty) {
            const openUICtrlDependencyAssetEventArgs = OpenUICtrlDependencyAssetEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, dependencyAssetName, loadedCount, totalCount, openUICtrlInfo.userData);
            this._openUICtrlDependencyAssetEventHandler.fire(this, openUICtrlDependencyAssetEventArgs);
            ReferencePool.release(openUICtrlDependencyAssetEventArgs);
        }
    }
    internalOpenUICtrl(UIID, uiFormAssetName, uiGroup, uiFormInstance, pauseCoveredUIForm, isNewInstance, duration, userData, showConfig) {
        let uiCtrl = null;
        let sessionScope = null;
        try {
            const context = this.buildUICtrlCreateContext(UIID, uiFormAssetName, showConfig);
            uiCtrl = this._uiCtrlHelper.createUICtrl(uiFormInstance, uiGroup, userData, context);
            if (!uiCtrl) {
                throw new FlFrameworkException(`Create ui ctrl ${uiFormAssetName} failed.`);
            }
            sessionScope = this.createAssetScopeSafely(`ui-session:${UIID}:${uiFormAssetName}`);
            if (sessionScope) {
                this._uiCtrlSessionScopeMap.set(uiCtrl, sessionScope);
            }
            uiCtrl.onInit(UIID, uiFormAssetName, uiGroup, pauseCoveredUIForm, isNewInstance, userData);
            uiGroup.addUICtrl(uiCtrl);
            uiCtrl.onShow(userData);
            uiGroup.refresh();
            if (!this._openUICtrlSuccessEventHandler.isEmpty) {
                const openUICtrlSuccessEventArgs = OpenUICtrlSuccessEventArgs.create(uiCtrl, duration, userData);
                this._openUICtrlSuccessEventHandler.fire(this, openUICtrlSuccessEventArgs);
                ReferencePool.release(openUICtrlSuccessEventArgs);
            }
            return uiCtrl;
        }
        catch (error) {
            this.disposeUICtrlSessionScope(uiCtrl, sessionScope);
            this.rollbackFailedUICtrlOpen(uiGroup, uiCtrl, uiFormInstance, userData);
            if (!this._openUICtrlFailureEventHandler.isEmpty) {
                const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(UIID, uiFormAssetName, uiGroup.name, pauseCoveredUIForm, error.toString(), userData);
                this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
                ReferencePool.release(openUICtrlFailureEventArgs);
            }
            throw error;
        }
    }
    buildUICtrlCreateContext(UIID, uiFormAssetName, showConfig) {
        if (showConfig) {
            return {
                UIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: showConfig.bundleName || "resources",
                prefabPath: showConfig.prefabPath || uiFormAssetName
            };
        }
        try {
            const resolvedShowConfig = this._uiCtrlHelper.getUICtrlShowConfig(UIID);
            return {
                UIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: resolvedShowConfig?.bundleName || "resources",
                prefabPath: resolvedShowConfig?.prefabPath || uiFormAssetName
            };
        }
        catch {
            return {
                UIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: "resources",
                prefabPath: uiFormAssetName
            };
        }
    }
    ensureUICtrlCanOpen(UIID) {
        if (this.hasUICtrl(UIID)) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is already exist.`);
        }
        if (this.isLoadingUICtrl(UIID)) {
            throw new FlFrameworkException(`UI ctrl ${UIID} is loading.`);
        }
    }
    rollbackFailedUICtrlOpen(uiGroup, uiCtrl, uiFormInstance, userData) {
        if (uiCtrl) {
            try {
                if (uiGroup.getUICtrlInfo(uiCtrl)) {
                    uiGroup.removeUICtrl(uiCtrl);
                    uiGroup.refresh();
                }
            }
            catch {
            }
            try {
                uiCtrl.onClose(this._isShutdown, userData);
            }
            catch {
            }
        }
        try {
            this._instancePool.unspawn(uiFormInstance);
        }
        catch {
        }
        try {
            this._instancePool.releaseObject(uiFormInstance);
        }
        catch {
        }
    }
    /**
     * Drain the recycle queue and ensure onRecycle/unspawn is not skipped.
     */
    drainRecycleQueue() {
        const errorCollector = new FLErrorCollector();
        while (this._recycleQueue.size > 0) {
            const uiCtrl = this._recycleQueue.dequeue();
            if (!uiCtrl) {
                continue;
            }
            errorCollector.run(() => uiCtrl.onRecycle());
            errorCollector.run(() => this._instancePool?.unspawn(uiCtrl.uiHandler));
        }
        errorCollector.throwIfAny();
    }
    createAssetScopeSafely(name) {
        const assetManager = this._assetManager;
        if (typeof assetManager?.createAssetScope !== "function") {
            return null;
        }
        return assetManager.createAssetScope(name);
    }
    retainLoadedAssetSafely(asset, scope) {
        if (!asset || !scope) {
            return;
        }
        const assetManager = this._assetManager;
        if (typeof assetManager?.retainLoadedAsset !== "function") {
            return;
        }
        assetManager.retainLoadedAsset(asset, scope);
    }
    disposeAssetScopeSafely(scope) {
        if (!scope || scope.isDisposed) {
            return;
        }
        scope.dispose();
    }
    disposeUICtrlSessionScope(uiCtrl, fallbackScope) {
        if (!uiCtrl) {
            this.disposeAssetScopeSafely(fallbackScope ?? null);
            return;
        }
        const sessionScope = this._uiCtrlSessionScopeMap.get(uiCtrl) ?? fallbackScope ?? null;
        this._uiCtrlSessionScopeMap.delete(uiCtrl);
        this.disposeAssetScopeSafely(sessionScope);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-29 19:39:52
 * @LastEditTime: 2025-04-22 15:18:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\index.ts
 * @Description:
 */

var index$h = /*#__PURE__*/Object.freeze({
    __proto__: null,
    CloseUICtrlCompleteEventArgs: CloseUICtrlCompleteEventArgs,
    OpenUICtrlDependencyAssetEventArgs: OpenUICtrlDependencyAssetEventArgs,
    OpenUICtrlFailureEventArgs: OpenUICtrlFailureEventArgs,
    OpenUICtrlSuccessEventArgs: OpenUICtrlSuccessEventArgs,
    OpenUICtrlUpdateEventArgs: OpenUICtrlUpdateEventArgs,
    UICtrlInfo: UICtrlInfo,
    UIGroup: UIGroup,
    UIModule: UIModule
});

/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:35:45
 * @LastEditTime: 2025-03-31 16:32:59
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-instance-object.ts
 * @Description:
 */
class EntityInstanceObject extends FLObjectBase {
    _entityAsset;
    _entityHelper;
    _instanceScope;
    constructor() {
        super();
        this._entityAsset = null;
        this._entityHelper = null;
        this._instanceScope = null;
    }
    static create(name, entityAsset, entityInstance, entityHelper, instanceScope) {
        if (!entityAsset) {
            throw new FlFrameworkException("EntityInstanceObject entityAsset is invalid.");
        }
        if (!entityHelper) {
            throw new FlFrameworkException("EntityInstanceObject entityHelper is invalid.");
        }
        let instanceObject = ReferencePool.acquire(EntityInstanceObject);
        instanceObject.init(entityInstance, name);
        instanceObject._entityAsset = entityAsset;
        instanceObject._entityHelper = entityHelper;
        instanceObject._instanceScope = instanceScope ?? null;
        return instanceObject;
    }
    release(isShutdowns) {
        const instanceScope = this._instanceScope;
        this._instanceScope = null;
        instanceScope?.dispose();
        this._entityHelper.releaseEntity(this._entityAsset, this.target);
    }
    clear() {
        super.clear();
        this._entityAsset = null;
        this._entityHelper = null;
        this._instanceScope = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:25:25
 * @LastEditTime: 2025-04-21 20:07:43
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-group.ts
 * @Description: 实体组。
*/
class EntityGroup {
    _name;
    _entityGroupHelper;
    _instancePool;
    _entityList;
    _cachedNode;
    constructor(groupName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority, entityGroupHelper, objectPoolManager) {
        if (!groupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        if (!entityGroupHelper) {
            throw new FlFrameworkException("Entity group helper is invalid.");
        }
        this._name = groupName;
        this._entityGroupHelper = entityGroupHelper;
        this._instancePool = objectPoolManager.createSingleSpawnObjectPool(EntityInstanceObject, `Entity Instance Pool (${groupName})`, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority);
        this._entityList = new FLFrameworkLinkedList();
        this._cachedNode = null;
    }
    /**
     * 获取实体组名称。
    */
    get name() {
        return this._name;
    }
    /**
     * 获取实体组中实体数量。
    */
    get entityCount() {
        return this._entityList.count;
    }
    /**
     * 获取或设置实体组实例对象池自动释放可释放对象的间隔秒数。
    */
    get instanceAutoReleaseInterval() {
        return this._instancePool.autoReleaseInterval;
    }
    set instanceAutoReleaseInterval(value) {
        this._instancePool.autoReleaseInterval = value;
    }
    /**
     * 获取或设置实体组实例对象池的容量。
    */
    get instanceCapacity() {
        return this._instancePool.capacity;
    }
    set instanceCapacity(value) {
        this._instancePool.capacity = value;
    }
    /**
     * 获取或设置实体组实例对象池对象过期秒数。
    */
    get instanceExpireTime() {
        return this._instancePool.expiredTime;
    }
    set instanceExpireTime(value) {
        this._instancePool.expiredTime = value;
    }
    /**
     * 获取或设置实体组实例对象池的优先级。
    */
    get instancePriority() {
        return this._instancePool.priority;
    }
    set instancePriority(value) {
        this._instancePool.priority = value;
    }
    get helper() {
        return this._entityGroupHelper;
    }
    /**
     * 实体组更新。
     * @param elapseSeconds 逻辑流逝秒数。
     * @param realElapseSeconds 真实流逝秒数。
    */
    update(elapseSeconds, realElapseSeconds) {
        let current = this._entityList.first;
        while (current) {
            this._cachedNode = current.next;
            current.value.onUpdate(elapseSeconds, realElapseSeconds);
            current = this._cachedNode;
            this._cachedNode = null;
        }
    }
    hasEntity(entityId) {
        if (typeof entityId === "number") {
            for (const entity of this._entityList) {
                if (entity.id === entityId) {
                    return true;
                }
            }
        }
        else {
            for (const entity of this._entityList) {
                if (entity.entityAssetName === entityId) {
                    return true;
                }
            }
        }
        return false;
    }
    getEntity(entityId) {
        if (typeof entityId === "number") {
            for (const entity of this._entityList) {
                if (entity.id === entityId) {
                    return entity;
                }
            }
        }
        else {
            for (const entity of this._entityList) {
                if (entity.entityAssetName === entityId) {
                    return entity;
                }
            }
        }
        return null;
    }
    getEntities(entityId, outList) {
        outList = outList || [];
        outList.length = 0;
        if (typeof entityId === "number") {
            for (const entity of this._entityList) {
                if (entity.id === entityId) {
                    outList.push(entity);
                }
            }
        }
        else {
            for (const entity of this._entityList) {
                if (entity.entityAssetName === entityId) {
                    outList.push(entity);
                }
            }
        }
        return outList;
    }
    getAllEntities(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._entityList);
        return outList;
    }
    /**
     * 往实体组增加实体。
     * @param entity 实体。
    */
    addEntity(entity) {
        if (!entity) {
            throw new FlFrameworkException(`Entity is invalid.`);
        }
        this._entityList.addLast(entity);
    }
    /**
     * 从实体组移除实体。
     * @param entity 实体。
    */
    removeEntity(entity) {
        if (this._cachedNode && this._cachedNode.value === entity) {
            this._cachedNode = this._cachedNode.next;
        }
        if (!this._entityList.remove(entity)) {
            throw new FlFrameworkException(`Entity group ${this._name} not exists specified entity ${entity.id} ${entity.entityAssetName}.`);
        }
    }
    /**
     * 注册实体实例对象。
     * @param obj 实体实例对象。
     * @param spawned 实体实例对象是否已被获取。
    */
    registerEntityInstanceObject(obj, spawned) {
        this._instancePool.register(obj, spawned);
    }
    /**
     * 获取实体实例对象。
     * @param name 实体实例对象名称。
     * @returns 实体实例对象。
    */
    spawnEntityInstanceObject(name) {
        return this._instancePool.spawn(name);
    }
    unspawnEntity(entity) {
        this._instancePool.unspawn(entity.handle);
    }
    releaseEntityInstanceObject(entityInstance) {
        if (!entityInstance) {
            throw new FlFrameworkException("entityInstance is null");
        }
        this._instancePool.unspawn(entityInstance);
        this._instancePool.releaseObject(entityInstance);
    }
    setEntityInstanceLocked(entityInstance, locked) {
        if (!entityInstance) {
            throw new FlFrameworkException("entityInstance is null");
        }
        this._instancePool.setLocked(entityInstance, locked);
    }
    setEntityInstancePriority(entityInstance, priority) {
        if (!entityInstance) {
            throw new FlFrameworkException("entityInstance is null");
        }
        this._instancePool.setPriority(entityInstance, priority);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:03:38
 * @LastEditTime: 2025-03-31 16:53:32
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-info.ts
 * @Description: 实体信息。
*/
class EntityInfo {
    _entity;
    _status;
    _parentEntity;
    _childEntities;
    constructor(entity) {
        this._entity = entity;
        this._status = 0 /* EntityStatus.Unknown */;
        this._parentEntity = null;
        this._childEntities = [];
    }
    get entity() {
        return this._entity;
    }
    get status() {
        return this._status;
    }
    set status(value) {
        this._status = value;
    }
    get parentEntity() {
        return this._parentEntity;
    }
    set parentEntity(value) {
        this._parentEntity = value;
    }
    get childEntityCount() {
        return this._childEntities.length;
    }
    static create(entity) {
        if (!entity) {
            throw new FlFrameworkException("entity is null");
        }
        const entityInfo = ReferencePool.acquire(EntityInfo);
        entityInfo._entity = entity;
        entityInfo._status = 1 /* EntityStatus.WillInit */;
        return entityInfo;
    }
    clear() {
        this._entity = null;
        this._status = 0 /* EntityStatus.Unknown */;
        this._parentEntity = null;
        this._childEntities.length = 0;
    }
    getChildEntity() {
        if (this._childEntities.length > 0) {
            return this._childEntities[0];
        }
        return null;
    }
    getChildEntities(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._childEntities);
        return outList;
    }
    addChildEntity(childEntity) {
        if (!childEntity) {
            throw new FlFrameworkException("childEntity is null");
        }
        if (this._childEntities.indexOf(childEntity) >= 0) {
            throw new FlFrameworkException("childEntity is already added");
        }
        this._childEntities.push(childEntity);
    }
    removeChildEntity(childEntity) {
        if (!childEntity) {
            throw new FlFrameworkException("childEntity is null");
        }
        const index = this._childEntities.indexOf(childEntity);
        if (index >= 0) {
            this._childEntities.splice(index, 1);
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-25 17:00:46
 * @LastEditTime: 2025-03-25 17:32:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\fl-load-asset-callbacks.ts
 * @Description: 加载资源回调函数集。
 */
class FLLoadAssetCallbacks {
    _loadAssetSuccessCallback;
    _loadAssetFailureCallback;
    _loadAssetUpdateCallback;
    _loadAssetDependencyAssetCallback;
    constructor(loadAssetSuccessCallback, loadAssetFailureCallback, loadAssetUpdateCallback, loadAssetDependencyAssetCallback) {
        if (!loadAssetSuccessCallback) {
            throw new FlFrameworkException("Load asset success callback is invalid.");
        }
        this._loadAssetSuccessCallback = loadAssetSuccessCallback;
        this._loadAssetFailureCallback = loadAssetFailureCallback;
        this._loadAssetUpdateCallback = loadAssetUpdateCallback;
        this._loadAssetDependencyAssetCallback = loadAssetDependencyAssetCallback;
    }
    /**
     * 加载资源成功回调函数。
    */
    get loadAssetSuccessCallback() {
        return this._loadAssetSuccessCallback;
    }
    /**
     * 加载资源失败回调函数。
    */
    get loadAssetFailureCallback() {
        return this._loadAssetFailureCallback;
    }
    /**
     * 加载资源更新回调函数。
    */
    get loadAssetUpdateCallback() {
        return this._loadAssetUpdateCallback;
    }
    /**
     * 加载资源依赖资源回调函数。
    */
    get loadAssetDependencyAssetCallback() {
        return this._loadAssetDependencyAssetCallback;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:52:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\hide-entity-complete-event-args.ts
 * @Description:
*/
class HideEntityCompleteEventArgs extends FlFrameworkEventArgs {
    _entityId;
    _entityAssetName;
    _entityGroup;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    get entityId() {
        return this._entityId;
    }
    get entityAssetName() {
        return this._entityAssetName;
    }
    get entityGroup() {
        return this._entityGroup;
    }
    get userData() {
        return this._userData;
    }
    /**
     * 创建隐藏实体完成事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroup 实体所属的实体组。
     * @param userData 用户自定义数据。
     * @returns 创建的隐藏实体完成事件。
    */
    static create(entityId, entityAssetName, entityGroup, userData) {
        let eventArgs = ReferencePool.acquire(HideEntityCompleteEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroup = entityGroup;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroup = null;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:52:57
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\show-entity-dependency-event-args.ts
 * @Description:
*/
class ShowEntityDependencyAssetEventArgs extends FlFrameworkEventArgs {
    _entityId;
    _entityAssetName;
    _entityGroupName;
    _dependencyAssetName;
    _loadedCount;
    _totalCount;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    get entityId() {
        return this._entityId;
    }
    get entityAssetName() {
        return this._entityAssetName;
    }
    get entityGroupName() {
        return this._entityGroupName;
    }
    get dependencyAssetName() {
        return this._dependencyAssetName;
    }
    get loadedCount() {
        return this._loadedCount;
    }
    get totalCount() {
        return this._totalCount;
    }
    get userData() {
        return this._userData;
    }
    /**
     * 创建显示实体时加载依赖资源事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体组名称。
     * @param dependencyAssetName 被加载的依赖资源名称。
     * @param loadedCount 当前已加载依赖资源数量。
     * @param totalCount 总共加载依赖资源数量。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体时加载依赖资源事件。
    */
    static create(entityId, entityAssetName, entityGroupName, dependencyAssetName, loadedCount, totalCount, userData) {
        let eventArgs = ReferencePool.acquire(ShowEntityDependencyAssetEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._dependencyAssetName = dependencyAssetName;
        eventArgs._loadedCount = loadedCount;
        eventArgs._totalCount = totalCount;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroupName = null;
        this._dependencyAssetName = null;
        this._loadedCount = 0;
        this._totalCount = 0;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:51:34
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\show-entity-failure-event-args.ts
 * @Description:
*/
class ShowEntityFailureEventArgs extends FlFrameworkEventArgs {
    _entityId;
    _entityAssetName;
    _entityGroupName;
    _userData;
    _errorMessage;
    constructor() {
        super();
        this.clear();
    }
    get entityId() {
        return this._entityId;
    }
    get entityAssetName() {
        return this._entityAssetName;
    }
    get entityGroupName() {
        return this._entityGroupName;
    }
    get errorMessage() {
        return this._errorMessage;
    }
    get userData() {
        return this._userData;
    }
    /**
     * 创建隐藏实体完成事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体所属的实体组名称。
     * @param errorMessage 错误信息。
     * @param userData 用户自定义数据。
     * @returns 创建的隐藏实体完成事件。
    */
    static create(entityId, entityAssetName, entityGroupName, errorMessage, userData) {
        let eventArgs = ReferencePool.acquire(ShowEntityFailureEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._errorMessage = errorMessage;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroupName = null;
        this._userData = null;
        this._errorMessage = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:34:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\show-entity-success-event-args.ts
 * @Description:
*/
class ShowEntitySuccessEventArgs extends FlFrameworkEventArgs {
    _entity;
    _duration;
    _userData;
    constructor() {
        super();
        this.clear();
    }
    get entity() {
        return this._entity;
    }
    get duration() {
        return this._duration;
    }
    get userData() {
        return this._userData;
    }
    /**
     * 创建显示实体成功事件。
     * @param entity 实体。
     * @param duration 显示耗时。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体成功事件。
    */
    static create(entity, duration, userData) {
        let eventArgs = ReferencePool.acquire(ShowEntitySuccessEventArgs);
        eventArgs._entity = entity;
        eventArgs._duration = duration;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._entity = null;
        this._duration = 0;
        this._userData = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-29 20:44:47
 * @LastEditTime: 2025-03-31 16:51:25
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\event-args\show-entity-update-event-args.ts
 * @Description:
*/
class ShowEntityUpdateEventArgs extends FlFrameworkEventArgs {
    _entityId;
    _entityAssetName;
    _entityGroupName;
    _userData;
    _progress;
    constructor() {
        super();
        this.clear();
    }
    get entityId() {
        return this._entityId;
    }
    get progress() {
        return this._progress;
    }
    get userData() {
        return this._userData;
    }
    get entityGroupName() {
        return this._entityGroupName;
    }
    get entityAssetName() {
        return this._entityAssetName;
    }
    /**
     * 创建隐藏实体完成事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体所属的实体组名称。
     * @param progress 显示实体进度。
     * @param userData 用户自定义数据。
     * @returns 创建的隐藏实体完成事件。
    */
    static create(entityId, entityAssetName, entityGroupName, progress, userData) {
        let eventArgs = ReferencePool.acquire(ShowEntityUpdateEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._progress = progress;
        eventArgs._userData = userData;
        return eventArgs;
    }
    clear() {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroupName = null;
        this._userData = null;
        this._progress = 0;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-30 17:21:40
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\entity\show-entity-info.ts
 * @Description: 实体显示请求上下文。
 */
/**
 * 实体显示请求上下文。
 */
class ShowEntityInfo {
    _serialId;
    _entityId;
    _entityGroup;
    _userData;
    _entityAssetName;
    _prefabLoadConfig;
    constructor() {
        this.clear();
    }
    /**
     * 获取加载流水号。
     */
    get serialId() { return this._serialId; }
    /**
     * 获取实体编号。
     */
    get entityId() { return this._entityId; }
    /**
     * 获取目标实体分组。
     */
    get entityGroup() { return this._entityGroup; }
    /**
     * 获取用户数据。
     */
    get userData() { return this._userData; }
    /**
     * 获取业务实体资源名。
     */
    get entityAssetName() { return this._entityAssetName; }
    /**
     * 获取资源加载配置。
     */
    get prefabLoadConfig() { return this._prefabLoadConfig; }
    /**
     * 创建显示实体信息。
     * @param serialId 实体加载流水号。
     * @param entityId 实体编号。
     * @param entityGroup 实体分组。
     * @param userData 用户数据。
     * @param entityAssetName 业务实体资源名。
     * @param prefabLoadConfig 资源加载配置。
     * @returns 显示实体信息对象。
     */
    static create(serialId, entityId, entityGroup, userData, entityAssetName, prefabLoadConfig) {
        let info = ReferencePool.acquire(ShowEntityInfo);
        info._serialId = serialId;
        info._entityId = entityId;
        info._entityGroup = entityGroup;
        info._userData = userData;
        info._entityAssetName = entityAssetName ?? "";
        info._prefabLoadConfig = prefabLoadConfig ?? null;
        return info;
    }
    /**
     * 清理引用数据。
     */
    clear() {
        this._serialId = 0;
        this._entityId = 0;
        this._entityGroup = null;
        this._userData = null;
        this._entityAssetName = "";
        this._prefabLoadConfig = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-31 10:38:20
 * @LastEditTime: 2025-03-31 10:38:33
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\entity-manager.ts
 * @Description: 实体管理器。
*/
class EntityModule extends FLFrameworkModule {
    _entityInfoMap;
    _entityGroupMap;
    _entityBeingLoadedMap;
    _entityToReleaseOnLoadSet;
    _entitySessionScopeMap;
    _recycleQueue;
    _loadAssetCallbacks;
    _objectPoolManager;
    _assetManager;
    _entityHelper;
    _serialId;
    _isShutdown;
    _showEntitySuccessEventHandler;
    _showEntityFailureEventHandler;
    _showEntityUpdateEventHandler;
    _showEntityDependencyAssetEventHandler;
    _hideEntityCompleteEventHandler;
    constructor() {
        super();
        this._entityInfoMap = new Map();
        this._entityGroupMap = new Map();
        this._entityBeingLoadedMap = new Map();
        this._entityToReleaseOnLoadSet = new Set();
        this._entitySessionScopeMap = new Map();
        this._recycleQueue = new Queue();
        this._loadAssetCallbacks = new FLLoadAssetCallbacks(this.loadAssetSuccessCallback, this.loadAssetFailureCallback, this.loadAssetUpdateCallback, this.loadAssetDependencyAssetCallback);
        this._objectPoolManager = null;
        this._assetManager = null;
        this._entityHelper = null;
        this._serialId = 0;
        this._isShutdown = false;
        this._showEntitySuccessEventHandler = new FCEventHandler();
        this._showEntityFailureEventHandler = new FCEventHandler();
        this._showEntityUpdateEventHandler = new FCEventHandler();
        this._showEntityDependencyAssetEventHandler = new FCEventHandler();
        this._hideEntityCompleteEventHandler = new FCEventHandler();
    }
    get entityCount() {
        return this._entityInfoMap.size;
    }
    get entityGroupCount() {
        return this._entityGroupMap.size;
    }
    showEntitySuccess = {
        add: (value) => {
            this._showEntitySuccessEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntitySuccessEventHandler.unsubscribe(value);
        }
    };
    showEntityFailure = {
        add: (value) => {
            this._showEntityFailureEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntityFailureEventHandler.unsubscribe(value);
        }
    };
    showEntityUpdate = {
        add: (value) => {
            this._showEntityUpdateEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntityUpdateEventHandler.unsubscribe(value);
        }
    };
    showEntityDependencyAsset = {
        add: (value) => {
            this._showEntityDependencyAssetEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntityDependencyAssetEventHandler.unsubscribe(value);
        }
    };
    hideEntityComplete = {
        add: (value) => {
            this._hideEntityCompleteEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._hideEntityCompleteEventHandler.unsubscribe(value);
        }
    };
    /**
     * 实体管理器轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSec 真实流逝时间，以秒为单位。
    */
    update(elapseSeconds, realElapseSec) {
        this.drainRecycleQueue();
        for (const entityGroup of this._entityGroupMap.values()) {
            entityGroup.update(elapseSeconds, realElapseSec);
        }
    }
    /**
     * 销毁实体管理器。
    */
    destroy() {
        super.destroy();
        this._isShutdown = true;
        const errorCollector = new FLErrorCollector();
        try {
            errorCollector.run(() => this.hideAllLoadedEntities());
            errorCollector.run(() => this.hideAllLoadingEntities());
            errorCollector.run(() => this.drainRecycleQueue());
        }
        finally {
            for (const scope of this._entitySessionScopeMap.values()) {
                this.disposeAssetScopeSafely(scope);
            }
            this._showEntitySuccessEventHandler.clear();
            this._showEntityFailureEventHandler.clear();
            this._showEntityUpdateEventHandler.clear();
            this._showEntityDependencyAssetEventHandler.clear();
            this._hideEntityCompleteEventHandler.clear();
            this._entityGroupMap.clear();
            this._entityBeingLoadedMap.clear();
            this._entityToReleaseOnLoadSet.clear();
            this._entitySessionScopeMap.clear();
            this._recycleQueue.clear();
        }
        errorCollector.throwIfAny();
    }
    /**
     * 设置对象池管理器。
     * @param objectPoolManager 对象池管理器。
    */
    setObjectPoolManager(objectPoolManager) {
        if (!objectPoolManager) {
            throw new FlFrameworkException("ObjectPoolManager is invalid.");
        }
        this._objectPoolManager = objectPoolManager;
    }
    setFLAssetManager(assetManager) {
        if (!assetManager) {
            throw new FlFrameworkException("FLAssetManager is invalid.");
        }
        this._assetManager = assetManager;
    }
    setEntityHelper(entityHelper) {
        if (!entityHelper) {
            throw new FlFrameworkException("EntityHelper is invalid.");
        }
        this._entityHelper = entityHelper;
    }
    hasEntityGroup(entityGroupName) {
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        return this._entityGroupMap.has(entityGroupName);
    }
    getEntityGroup(entityGroupName) {
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        return this._entityGroupMap.get(entityGroupName);
    }
    getAllEntityGroups(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._entityGroupMap.values());
        return outList;
    }
    addEntityGroup(entityGroupName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority, entityGroupHelper) {
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        if (!entityGroupHelper) {
            throw new FlFrameworkException("Entity group helper is invalid.");
        }
        if (!this._objectPoolManager) {
            throw new FlFrameworkException("You must set object pool manager first.");
        }
        if (this.hasEntityGroup(entityGroupName)) {
            return false;
        }
        this._entityGroupMap.set(entityGroupName, new EntityGroup(entityGroupName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority, entityGroupHelper, this._objectPoolManager));
        return true;
    }
    hasEntity(entityId) {
        if (typeof entityId === "number") {
            return this._entityInfoMap.has(entityId);
        }
        else {
            if (!entityId) {
                throw new FlFrameworkException("Entity asset name is invalid.");
            }
            for (const entityInfo of this._entityInfoMap.values()) {
                if (entityInfo.entity.entityAssetName === entityId) {
                    return true;
                }
            }
        }
        return false;
    }
    getEntity(entityId) {
        if (typeof entityId === "number") {
            let entityInfo = this._entityInfoMap.get(entityId);
            if (!entityInfo) {
                return null;
            }
            return entityInfo.entity;
        }
        else {
            if (!entityId) {
                throw new FlFrameworkException("Entity asset name is invalid.");
            }
            for (const entityInfo of this._entityInfoMap.values()) {
                if (entityInfo.entity.entityAssetName === entityId) {
                    return entityInfo.entity;
                }
            }
        }
        return null;
    }
    getEntities(entityAssetName, outList) {
        outList = outList || [];
        outList.length = 0;
        for (const entityInfo of this._entityInfoMap.values()) {
            if (entityInfo.entity.entityAssetName === entityAssetName) {
                outList.push(entityInfo.entity);
            }
        }
        return outList;
    }
    getAllLoadedEntities(outList) {
        outList = outList || [];
        outList.length = 0;
        for (const entityInfo of this._entityInfoMap.values()) {
            outList.push(entityInfo.entity);
        }
        return outList;
    }
    getAllLoadingEntityIds(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._entityBeingLoadedMap.keys());
        return outList;
    }
    isLoadingEntity(entityId) {
        return this._entityBeingLoadedMap.has(entityId);
    }
    isValidEntity(entity) {
        if (!entity) {
            return false;
        }
        return this.hasEntity(entity.id);
    }
    showEntity(entityId, entityAssetName, entityGroupName, priority, userData) {
        if (!this._assetManager) {
            throw new FlFrameworkException("You must set asset manager first.");
        }
        if (!this._entityHelper) {
            throw new FlFrameworkException("You must set entity helper first.");
        }
        if (!entityAssetName) {
            throw new FlFrameworkException("Entity asset name is invalid.");
        }
        if (!entityGroupName) {
            throw new FlFrameworkException("Entity group name is invalid.");
        }
        if (this.hasEntity(entityId)) {
            throw new FlFrameworkException(`Entity id ${entityId} is already exist.`);
        }
        if (this.isLoadingEntity(entityId)) {
            throw new FlFrameworkException(`Entity id ${entityId} is loading.`);
        }
        const entityGroup = this.getEntityGroup(entityGroupName);
        if (!entityGroup) {
            throw new FlFrameworkException(`Entity group ${entityGroupName} is invalid.`);
        }
        const prefabLoadConfig = this._entityHelper.getConfigByAssetName?.(entityAssetName) ?? null;
        const loadBundleName = prefabLoadConfig?.bundleName ?? null;
        const loadPrefabPath = prefabLoadConfig?.prefabPath ?? entityAssetName;
        const entityCacheAssetName = this.createEntityAssetCacheName(loadBundleName, loadPrefabPath);
        const entityInstanceObject = entityGroup.spawnEntityInstanceObject(entityCacheAssetName);
        if (!entityInstanceObject) {
            //池子里没有，走资源加载逻辑
            let serialId = ++this._serialId;
            this._entityBeingLoadedMap.set(entityId, serialId);
            this._assetManager.loadPrefab(loadBundleName, loadPrefabPath, (handle) => {
                let newUserData = ShowEntityInfo.create(serialId, entityId, entityGroup, userData, entityAssetName, prefabLoadConfig);
                if (handle.isSucceed) {
                    this.loadAssetSuccessCallback(entityCacheAssetName, handle.asset, handle.duration, newUserData);
                }
                else {
                    this.loadAssetFailureCallback(entityCacheAssetName, handle.status, handle.error?.message ?? "Load entity failure.", newUserData);
                }
            });
            return;
        }
        this.internalShowEntity(entityId, entityAssetName, entityGroup, entityInstanceObject.target, false, 0, userData, prefabLoadConfig);
    }
    hideEntity(entity, userData) {
        let entityId = -1;
        if (typeof entity === "number") {
            entityId = entity;
        }
        else {
            entityId = entity.id;
        }
        if (this.isLoadingEntity(entityId)) {
            this._entityToReleaseOnLoadSet.add(this._entityBeingLoadedMap.get(entityId));
            this._entityBeingLoadedMap.delete(entityId);
            return;
        }
        const entityInfo = this._entityInfoMap.get(entityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Entity id ${entityId} is invalid.`);
        }
        this.internalHideEntity(entityInfo, userData);
    }
    hideAllLoadedEntities(userData) {
        const errorCollector = new FLErrorCollector();
        while (this._entityInfoMap.size > 0) {
            errorCollector.run(() => this.internalHideEntity(this._entityInfoMap.values().next().value, userData));
        }
        errorCollector.throwIfAny();
    }
    hideAllLoadingEntities() {
        for (const serialId of this._entityBeingLoadedMap.values()) {
            this._entityToReleaseOnLoadSet.add(serialId);
        }
        this._entityBeingLoadedMap.clear();
    }
    getParentEntity(childEntity) {
        let childEntityId = -1;
        if (typeof childEntity === "number") {
            childEntityId = childEntity;
        }
        else {
            childEntityId = childEntity.id;
        }
        let entityInfo = this.getEntityInfo(childEntityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${childEntityId}`);
        }
        return entityInfo.parentEntity;
    }
    getChildEntityCount(parentEntityId) {
        const parentEntityInfo = this.getEntityInfo(parentEntityId);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity id ${parentEntityId}`);
        }
        return parentEntityInfo.childEntityCount;
    }
    getChildEntity(parentEntity) {
        let parentEntityId = -1;
        if (typeof parentEntity === "number") {
            parentEntityId = parentEntity;
        }
        else {
            parentEntityId = parentEntity.id;
        }
        let entityInfo = this.getEntityInfo(parentEntityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${parentEntityId}`);
        }
        return entityInfo.getChildEntity();
    }
    getChildEntities(parentEntity, outList) {
        outList = outList || [];
        outList.length = 0;
        let parentEntityId = -1;
        if (typeof parentEntity === "number") {
            parentEntityId = parentEntity;
        }
        else {
            parentEntityId = parentEntity.id;
        }
        let entityInfo = this.getEntityInfo(parentEntityId);
        if (!entityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${parentEntityId}`);
        }
        entityInfo.getChildEntities(outList);
        return outList;
    }
    attachEntity(childEntity, parentEntity, userData) {
        let childEntityId = -1;
        let parentEntityId = -1;
        if (typeof childEntity === "number") {
            childEntityId = childEntity;
        }
        else {
            childEntityId = childEntity.id;
        }
        if (typeof parentEntity === "number") {
            parentEntityId = parentEntity;
        }
        else {
            parentEntityId = parentEntity.id;
        }
        if (childEntityId === parentEntityId) {
            throw new FlFrameworkException(`Can not attach child entity id ${childEntityId} to parent entity id ${parentEntityId}`);
        }
        let childEntityInfo = this.getEntityInfo(childEntityId);
        if (!childEntityInfo) {
            throw new FlFrameworkException(`Can not find child entity id ${childEntityId}`);
        }
        if (childEntityInfo.status >= 5 /* EntityStatus.WillHide */) {
            throw new FlFrameworkException(`Can not attach entity when child entity status is ${childEntityInfo.status}`);
        }
        let parentEntityInfo = this.getEntityInfo(parentEntityId);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity id ${parentEntityId}`);
        }
        if (parentEntityInfo.status >= 5 /* EntityStatus.WillHide */) {
            throw new FlFrameworkException(`Can not attach entity when parent entity status is ${parentEntityInfo.status}`);
        }
        const _childEntity = childEntityInfo.entity;
        const _parentEntity = parentEntityInfo.entity;
        this.detachEntity(childEntity, userData);
        childEntityInfo.parentEntity = _parentEntity;
        parentEntityInfo.addChildEntity(_childEntity);
        _parentEntity.onAttached(_childEntity, userData);
        _childEntity.onAttachTo(_parentEntity, userData);
    }
    detachEntity(childEntity, userData) {
        let childEntityId = -1;
        if (typeof childEntity === "number") {
            childEntityId = childEntity;
        }
        else {
            childEntityId = childEntity.id;
        }
        const childEntityInfo = this.getEntityInfo(childEntityId);
        if (!childEntityInfo) {
            throw new FlFrameworkException(`Can not find child entity  ${childEntityId}`);
        }
        const parentEntity = childEntityInfo.parentEntity;
        if (!parentEntity) {
            return;
        }
        const parentEntityInfo = this.getEntityInfo(parentEntity.id);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity  ${parentEntity.id}`);
        }
        const entity = childEntityInfo.entity;
        childEntityInfo.parentEntity = null;
        parentEntityInfo.removeChildEntity(entity);
        parentEntity.onDetached(entity, userData);
        entity.onDetachFrom(parentEntity, userData);
    }
    detachChildEntities(parentEntity, userData) {
        let entityId = -1;
        if (typeof parentEntity === "number") {
            entityId = parentEntity;
        }
        else {
            entityId = parentEntity.id;
        }
        const parentEntityInfo = this.getEntityInfo(entityId);
        if (!parentEntityInfo) {
            throw new FlFrameworkException(`Can not find parent entity ${entityId}.`);
        }
        while (parentEntityInfo.childEntityCount > 0) {
            let childEntity = parentEntityInfo.getChildEntity();
            this.detachEntity(childEntity.id, userData);
        }
    }
    getEntityInfo(entityId) {
        return this._entityInfoMap.get(entityId);
    }
    internalShowEntity(entityId, entityAssetName, entityGroup, entityInstance, isNewInstance, duration, userData, prefabLoadConfig) {
        let entity = null;
        let sessionScope = null;
        try {
            const context = this.buildEntityCreateContext(entityAssetName, prefabLoadConfig);
            entity = this._entityHelper.createEntity(entityInstance, entityGroup, userData, context);
            if (!entity) {
                throw new FlFrameworkException(`Create entity failure, entity id ${entityId}, entity asset name ${entityAssetName}, entity group ${entityGroup.name}.`);
            }
            sessionScope = this.createAssetScopeSafely(`entity-session:${entityId}:${entityAssetName}`);
            if (sessionScope) {
                this._entitySessionScopeMap.set(entity, sessionScope);
            }
            let entityInfo = EntityInfo.create(entity);
            this._entityInfoMap.set(entityId, entityInfo);
            entityInfo.status = 1 /* EntityStatus.WillInit */;
            entity.onInit(entityId, entityAssetName, entityGroup, isNewInstance, userData);
            entityInfo.status = 2 /* EntityStatus.Inited */;
            entityGroup.addEntity(entity);
            entityInfo.status = 3 /* EntityStatus.WillShow */;
            entity.onShow(userData);
            entityInfo.status = 4 /* EntityStatus.Showed */;
            if (!this._showEntitySuccessEventHandler.isEmpty) {
                const showEntitySuccessEventArgs = ShowEntitySuccessEventArgs.create(entity, duration, userData);
                this._showEntitySuccessEventHandler.fire(this, showEntitySuccessEventArgs);
                ReferencePool.release(showEntitySuccessEventArgs);
            }
        }
        catch (error) {
            this.disposeEntitySessionScope(entity, sessionScope);
            this.rollbackFailedEntityOpen(entityId, entityGroup, entity, entityInstance);
            if (!this._showEntityFailureEventHandler.isEmpty) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                const showEntityFailureEventArgs = ShowEntityFailureEventArgs.create(entityId, entityAssetName, entityGroup.name, errorMessage, userData);
                this._showEntityFailureEventHandler.fire(this, showEntityFailureEventArgs);
                ReferencePool.release(showEntityFailureEventArgs);
            }
            throw error;
        }
    }
    rollbackFailedEntityOpen(entityId, entityGroup, entity, entityInstance) {
        const entityInfo = this._entityInfoMap.get(entityId);
        if (entityInfo) {
            this._entityInfoMap.delete(entityId);
            ReferencePool.release(entityInfo);
        }
        if (entity) {
            this.disposeEntitySessionScope(entity);
            try {
                if (entityGroup.hasEntity(entity.id)) {
                    entityGroup.removeEntity(entity);
                }
            }
            catch {
            }
        }
        try {
            entityGroup.releaseEntityInstanceObject(entity ? entity.handle : entityInstance);
        }
        catch {
        }
    }
    internalHideEntity(entityInfo, userData) {
        while (entityInfo.childEntityCount > 0) {
            const childEntity = entityInfo.getChildEntity();
            this.hideEntity(childEntity.id, userData);
        }
        if (entityInfo.status == 6 /* EntityStatus.Hidden */) {
            return;
        }
        const entity = entityInfo.entity;
        this.detachEntity(entity.id, userData);
        const entityGroup = entity.entityGroup;
        if (!entityGroup) {
            throw new FlFrameworkException(`Entity group is invalid.`);
        }
        entityInfo.status = 5 /* EntityStatus.WillHide */;
        let hideError = null;
        try {
            entity.onHide(this._isShutdown, userData);
        }
        catch (error) {
            hideError = error;
        }
        finally {
            this.disposeEntitySessionScope(entity);
            entityInfo.status = 6 /* EntityStatus.Hidden */;
            entityGroup.removeEntity(entity);
            if (!this._entityInfoMap.delete(entity.id)) {
                throw new FlFrameworkException(`Entity info is unmanaged.`);
            }
            if (!this._hideEntityCompleteEventHandler.isEmpty) {
                const hideEntityCompleteEventArgs = HideEntityCompleteEventArgs.create(entity.id, entity.entityAssetName, entityGroup, userData);
                this._hideEntityCompleteEventHandler.fire(this, hideEntityCompleteEventArgs);
                ReferencePool.release(hideEntityCompleteEventArgs);
            }
            this._recycleQueue.enqueue(entityInfo);
        }
        if (hideError != null) {
            throw hideError;
        }
    }
    /**
     * 加载资源成功
     * @param assetName
     * @param asset
     * @param duration
     * @param userData
     * @returns
    */
    loadAssetSuccessCallback(assetName, asset, duration, userData) {
        let showEntityInfo = userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (this._isShutdown || this._entityToReleaseOnLoadSet.has(showEntityInfo.serialId)) {
            this._entityToReleaseOnLoadSet.delete(showEntityInfo.serialId);
            this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
            ReferencePool.release(showEntityInfo);
            this._entityHelper.releaseEntity(asset, null);
            return;
        }
        this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
        let entityInstanceObject = null;
        let instanceScope = null;
        try {
            instanceScope = this.createAssetScopeSafely(`entity-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            entityInstanceObject = EntityInstanceObject.create(assetName, asset, this._entityHelper.instantiateEntity(asset), this._entityHelper, instanceScope);
        }
        catch (error) {
            this.disposeAssetScopeSafely(instanceScope);
            ReferencePool.release(showEntityInfo);
            throw error;
        }
        if (!entityInstanceObject) {
            ReferencePool.release(showEntityInfo);
            throw new FlFrameworkException(`Create entity instance object ${assetName} failed.`);
        }
        showEntityInfo.entityGroup.registerEntityInstanceObject(entityInstanceObject, true);
        try {
            this.internalShowEntity(showEntityInfo.entityId, showEntityInfo.entityAssetName || assetName, showEntityInfo.entityGroup, entityInstanceObject.target, true, duration, showEntityInfo.userData, showEntityInfo.prefabLoadConfig);
        }
        finally {
            ReferencePool.release(showEntityInfo);
        }
    }
    loadAssetFailureCallback(assetName, status, errorMsg, userData) {
        let showEntityInfo = userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (this._isShutdown || this._entityToReleaseOnLoadSet.has(showEntityInfo.serialId)) {
            this._entityToReleaseOnLoadSet.delete(showEntityInfo.serialId);
            this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
            ReferencePool.release(showEntityInfo);
            return;
        }
        this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
        const appendErrorMessage = `Load entity failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        if (!this._showEntityFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = ShowEntityFailureEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, appendErrorMessage, showEntityInfo.userData);
            this._showEntityFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            ReferencePool.release(showEntityInfo);
            return;
        }
        ReferencePool.release(showEntityInfo);
        throw new FlFrameworkException(appendErrorMessage);
    }
    loadAssetUpdateCallback(assetName, progress, userData) {
        let showEntityInfo = userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (!this._showEntityUpdateEventHandler.isEmpty) {
            const openUICtrlUpdateEventArgs = ShowEntityUpdateEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, progress, showEntityInfo.userData);
            this._showEntityUpdateEventHandler.fire(this, openUICtrlUpdateEventArgs);
            ReferencePool.release(openUICtrlUpdateEventArgs);
            return;
        }
    }
    loadAssetDependencyAssetCallback(assetName, dependencyAssetName, loadedCount, totalCount, userData) {
        let showEntityInfo = userData;
        if (!showEntityInfo) {
            throw new FlFrameworkException(`Show entity info is invalid.`);
        }
        if (!this._showEntityDependencyAssetEventHandler.isEmpty) {
            const showEntityDependencyAssetEventArgs = ShowEntityDependencyAssetEventArgs.create(showEntityInfo.serialId, assetName, showEntityInfo.entityGroup.name, dependencyAssetName, loadedCount, totalCount, showEntityInfo.userData);
            this._showEntityDependencyAssetEventHandler.fire(this, showEntityDependencyAssetEventArgs);
            ReferencePool.release(showEntityDependencyAssetEventArgs);
        }
    }
    drainRecycleQueue() {
        const errorCollector = new FLErrorCollector();
        while (this._recycleQueue.size > 0) {
            const entityInfo = this._recycleQueue.dequeue();
            if (!entityInfo) {
                continue;
            }
            const entity = entityInfo.entity;
            const entityGroup = entity?.entityGroup;
            if (!entityGroup) {
                ReferencePool.release(entityInfo);
                continue;
            }
            entityInfo.status = 7 /* EntityStatus.WillRecycle */;
            errorCollector.run(() => entity.onRecycle());
            entityInfo.status = 8 /* EntityStatus.Recycled */;
            errorCollector.run(() => entityGroup.unspawnEntity(entity));
            ReferencePool.release(entityInfo);
        }
        errorCollector.throwIfAny();
    }
    buildEntityCreateContext(entityAssetName, prefabLoadConfig) {
        const loadConfig = prefabLoadConfig ?? this._entityHelper.getConfigByAssetName?.(entityAssetName) ?? null;
        return {
            entityAssetName,
            bundleName: loadConfig?.bundleName ?? "resources",
            prefabPath: loadConfig?.prefabPath ?? entityAssetName
        };
    }
    createEntityAssetCacheName(bundleName, prefabPath) {
        return `${bundleName || "resources"}_${prefabPath}`;
    }
    createAssetScopeSafely(name) {
        const assetManager = this._assetManager;
        if (typeof assetManager?.createAssetScope !== "function") {
            return null;
        }
        return assetManager.createAssetScope(name);
    }
    retainLoadedAssetSafely(asset, scope) {
        if (!asset || !scope) {
            return;
        }
        const assetManager = this._assetManager;
        if (typeof assetManager?.retainLoadedAsset !== "function") {
            return;
        }
        assetManager.retainLoadedAsset(asset, scope);
    }
    disposeAssetScopeSafely(scope) {
        if (!scope || scope.isDisposed) {
            return;
        }
        scope.dispose();
    }
    disposeEntitySessionScope(entity, fallbackScope) {
        if (!entity) {
            this.disposeAssetScopeSafely(fallbackScope ?? null);
            return;
        }
        const sessionScope = this._entitySessionScopeMap.get(entity) ?? fallbackScope ?? null;
        this._entitySessionScopeMap.delete(entity);
        this.disposeAssetScopeSafely(sessionScope);
    }
}

var index$g = /*#__PURE__*/Object.freeze({
    __proto__: null,
    HideEntityCompleteEventArgs: HideEntityCompleteEventArgs,
    ShowEntityDependencyAssetEventArgs: ShowEntityDependencyAssetEventArgs,
    ShowEntityFailureEventArgs: ShowEntityFailureEventArgs,
    ShowEntitySuccessEventArgs: ShowEntitySuccessEventArgs,
    ShowEntityUpdateEventArgs: ShowEntityUpdateEventArgs
});

/*
 * @Author: Feeling
 * @Date: 2025-03-31 16:25:31
 * @LastEditTime: 2025-04-21 20:10:39
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\entity\index.ts
 * @Description:
*/

var index$f = /*#__PURE__*/Object.freeze({
    __proto__: null,
    EntityGroup: EntityGroup,
    EntityInfo: EntityInfo,
    EntityInstanceObject: EntityInstanceObject,
    EntityModule: EntityModule,
    event: index$g
});

/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:13:29
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\procedure\procedure-base.ts
 * @Description: 流程基类。
 */
/**
 * 流程状态基类。
 */
class ProcedureBase extends FsmState {
    /**
     * 初始化流程。
     * @param procedureOwner 流程所属的状态机。
     */
    onInit(procedureOwner) {
    }
    /**
     * 进入流程。
     * @param procedureOwner 流程所属的状态机。
     */
    onEnter(procedureOwner) {
    }
    /**
     * 离开流程。
     * @param procedureOwner 流程所属的状态机。
     * @param isShutdown 是否因关闭流程系统而退出。
     */
    onExit(procedureOwner, isShutdown) {
    }
    /**
     * 更新流程。
     * @param procedureOwner 流程所属的状态机。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒。
     */
    onUpdate(procedureOwner, elapseSeconds, realElapseSeconds) {
    }
    /**
     * 销毁流程。
     * @param procedureOwner 流程所属的状态机。
     */
    onDestroy(procedureOwner) {
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-20 20:22:19
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\procedure\procedure-module.ts
 * @Description: 流程模块。
 */
/**
 * 流程模块实现。
 */
class ProcedureModule extends FLFrameworkModule {
    _fsmManager;
    _procedureFsm;
    constructor() {
        super();
        this._fsmManager = null;
        this._procedureFsm = null;
    }
    /**
     * 获取流程模块优先级。
     * 优先级较高的模块会更早轮询，并且在关闭时更晚销毁。
     */
    get priority() {
        return -10;
    }
    /**
     * 获取当前流程。
     */
    get currentProcedure() {
        this.ensureRunning();
        return this._procedureFsm.currentState;
    }
    /**
     * 获取当前流程已持续的时间。
     */
    get currentProcedureStayTime() {
        this.ensureRunning();
        return this._procedureFsm.currentStateTime;
    }
    /**
     * 启动指定流程。
     * @param procedureType 流程类型。
     */
    startProcedure(procedureType) {
        this.ensureInitialized();
        this._procedureFsm.start(procedureType);
    }
    /**
     * 检查是否存在指定流程。
     * @param procedureType 流程类型。
     * @returns 是否存在。
     */
    hasProcedure(procedureType) {
        this.ensureInitialized();
        return this._procedureFsm.hasState(procedureType);
    }
    /**
     * 获取指定流程实例。
     * @param procedureType 流程类型。
     * @returns 流程实例。
     */
    getProcedure(procedureType) {
        this.ensureInitialized();
        return this._procedureFsm.getState(procedureType);
    }
    update(elapseSeconds, realElapseSec) {
        this._procedureFsm?.update(elapseSeconds, realElapseSec);
    }
    destroy() {
        let destroyError = null;
        if (this._fsmManager && this._procedureFsm) {
            try {
                this._fsmManager.destroyFsm(this._procedureFsm);
            }
            catch (error) {
                destroyError = error;
            }
        }
        this._procedureFsm = null;
        this._fsmManager = null;
        if (destroyError != null) {
            throw destroyError;
        }
    }
    /**
     * 初始化流程模块。
     * @param fsmManager 状态机模块。
     * @param procedures 流程实例列表。
     */
    initialize(fsmManager, ...procedures) {
        if (!fsmManager) {
            throw new FlFrameworkException("You must initialize FSM manager first.");
        }
        this.validateProcedures(procedures);
        if (this._fsmManager && this._procedureFsm) {
            const previousFsmManager = this._fsmManager;
            const previousProcedureFsm = this._procedureFsm;
            try {
                previousFsmManager.destroyFsm(previousProcedureFsm);
                this._procedureFsm = null;
                this._fsmManager = null;
            }
            catch (error) {
                const registeredProcedureFsm = previousFsmManager.getFsm(this.constructor);
                if (registeredProcedureFsm === previousProcedureFsm) {
                    this._fsmManager = previousFsmManager;
                    this._procedureFsm = previousProcedureFsm;
                }
                else {
                    this._fsmManager = null;
                    this._procedureFsm = null;
                }
                throw error;
            }
        }
        this._fsmManager = fsmManager;
        try {
            this._procedureFsm = this._fsmManager.createFsm(this, ...procedures);
        }
        catch (error) {
            this._fsmManager = null;
            this._procedureFsm = null;
            throw error;
        }
    }
    /**
     * 确保流程系统已初始化。
     */
    ensureInitialized() {
        if (!this._procedureFsm) {
            throw new FlFrameworkException("You must initialize procedure first.");
        }
    }
    /**
     * 确保流程系统已经启动。
     */
    ensureRunning() {
        this.ensureInitialized();
        if (!this._procedureFsm.isRunning) {
            throw new FlFrameworkException("Procedure has not started yet.");
        }
    }
    /**
     * 校验流程列表。
     * @param procedures 流程实例列表。
     */
    validateProcedures(procedures) {
        if (!procedures || procedures.length <= 0) {
            throw new FlFrameworkException("You must provide at least one procedure.");
        }
        const procedureTypes = new Set();
        for (const procedure of procedures) {
            if (!procedure) {
                throw new FlFrameworkException("Procedure is invalid.");
            }
            const procedureType = procedure.constructor;
            if (procedureTypes.has(procedureType)) {
                throw new FlFrameworkException(`Procedure ${procedureType.name} is already exists.`);
            }
            procedureTypes.add(procedureType);
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-20 22:51:17
 * @LastEditTime: 2025-04-21 20:01:11
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\procedure\index.ts
 * @Description:
 */

var index$e = /*#__PURE__*/Object.freeze({
    __proto__: null,
    ProcedureBase: ProcedureBase,
    ProcedureModule: ProcedureModule
});

/*
 * @Author: Feeling
 * @Date: 2025-06-17 17:02:34
 * @LastEditTime: 2025-06-18 16:36:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-base-result.ts
 * @Description:
 */
class HttpBaseResult {
    status;
    statusText;
    data;
    headers;
    expire;
    static create(status, statusText, data) {
        const result = ReferencePool.acquire(HttpBaseResult);
        result.status = status;
        result.statusText = statusText;
        result.data = data;
        return result;
    }
    clear() {
        this.status = 0;
        this.statusText = null;
        this.data = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-18 10:41:00
 * @LastEditTime: 2025-06-18 17:17:01
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-enum.ts
 * @Description:
 */
var HttpCodeEnum;
(function (HttpCodeEnum) {
    HttpCodeEnum[HttpCodeEnum["SUCCESS"] = 0] = "SUCCESS";
    HttpCodeEnum[HttpCodeEnum["StatusError"] = 201] = "StatusError";
    HttpCodeEnum[HttpCodeEnum["ResopnseError"] = 301] = "ResopnseError";
    HttpCodeEnum[HttpCodeEnum["TimeOutError"] = 302] = "TimeOutError";
    HttpCodeEnum[HttpCodeEnum["AbortError"] = 303] = "AbortError";
})(HttpCodeEnum || (HttpCodeEnum = {}));

class HttpModule extends FLFrameworkModule {
    _waitingQueue = new Queue();
    _responseCacheMap = new Map();
    _pendingRequestMap = new Map();
    _activeRequestSet = new Set();
    _isDestroyed = false;
    _processingCount = 0;
    maxConnectionPerServer = 5;
    requestTimeout;
    update(elapseSeconds, realElapseSec) {
        this.processQueue();
    }
    destroy() {
        this._isDestroyed = true;
        while (this._waitingQueue.size > 0) {
            const pending = this._waitingQueue.dequeue();
            if (!pending?.started) {
                pending.resolve(this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule destroyed before request started."));
            }
        }
        for (const xhr of Array.from(this._activeRequestSet)) {
            xhr.abort();
        }
        this._pendingRequestMap.clear();
        this.clearCache();
        this._processingCount = 0;
    }
    async requestResult(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey) {
        return this.createRawRequest(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey);
    }
    async request(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey) {
        const result = await this.requestResult(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey);
        try {
            if (result.status === HttpCodeEnum.SUCCESS) {
                return result.data;
            }
            return null;
        }
        finally {
            ReferencePool.release(result);
        }
    }
    getResult(url, responseType, headers, timeout, cache, cacheKey) {
        return this.requestResult(url, "GET", responseType, null, headers, timeout, true, cache, cacheKey);
    }
    get(url, responseType, headers, timeout, cache, cacheKey) {
        return this.request(url, "GET", responseType, null, headers, timeout, true, cache, cacheKey);
    }
    postResult(url, responseType, params, headers, timeout, cache, cacheKey) {
        return this.requestResult(url, "POST", responseType, params, headers, timeout, false, cache, cacheKey);
    }
    post(url, responseType, params, headers, timeout, cache, cacheKey) {
        return this.request(url, "POST", responseType, params, headers, timeout, false, cache, cacheKey);
    }
    removeCache(key) {
        this._responseCacheMap.delete(key);
    }
    clearCache() {
        this._responseCacheMap.clear();
    }
    processQueue() {
        if (this._isDestroyed) {
            return;
        }
        const maxCount = Math.max(1, this.maxConnectionPerServer || 1);
        while (this._processingCount < maxCount && this._waitingQueue.size > 0) {
            const pending = this._waitingQueue.dequeue();
            if (!pending) {
                continue;
            }
            pending.started = true;
            this.startRequest(pending);
        }
    }
    createRawRequest(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey) {
        if (this._isDestroyed) {
            return Promise.resolve(this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule has been destroyed."));
        }
        const requestKey = this.generateRequestKey(url, method, responseType, params, headers, cacheKey);
        if (dedupe && this._pendingRequestMap.has(requestKey)) {
            return this._pendingRequestMap.get(requestKey).then(snapshot => this.snapshotToResult(snapshot));
        }
        if (cache) {
            const cached = this._responseCacheMap.get(requestKey);
            if (cached && cached.expire && cached.expire > Date.now()) {
                return Promise.resolve(this.snapshotToResult(cached));
            }
            if (cached) {
                this._responseCacheMap.delete(requestKey);
            }
        }
        let resolveRequest;
        const requestPromise = new Promise((resolve) => {
            resolveRequest = resolve;
        });
        const pending = {
            headers,
            key: requestKey,
            method,
            params,
            resolve: resolveRequest,
            responseType,
            started: false,
            timeout,
            url
        };
        const sharedSnapshotPromise = requestPromise.then(result => {
            try {
                const snapshot = this.resultToSnapshot(result);
                if (!this._isDestroyed && cache && snapshot.status === HttpCodeEnum.SUCCESS) {
                    const cacheTime = typeof cache === "number" ? cache : 60000;
                    snapshot.expire = Date.now() + cacheTime;
                    this._responseCacheMap.set(requestKey, snapshot);
                }
                return snapshot;
            }
            finally {
                ReferencePool.release(result);
            }
        });
        if (dedupe !== false) {
            this._pendingRequestMap.set(requestKey, sharedSnapshotPromise);
        }
        this._waitingQueue.enqueue(pending);
        this.processQueue();
        return sharedSnapshotPromise.then(snapshot => this.snapshotToResult(snapshot));
    }
    startRequest(pending) {
        this._processingCount++;
        this.executeRequest(pending.url, pending.method, pending.responseType, pending.params, pending.headers, pending.timeout).then((response) => {
            pending.resolve(response);
        }).finally(() => {
            this._pendingRequestMap.delete(pending.key);
            this._processingCount = Math.max(0, this._processingCount - 1);
            if (!this._isDestroyed) {
                this.processQueue();
            }
        });
    }
    executeRequest(url, method, responseType, params, headers, timeout) {
        return new Promise((resolve) => {
            const xhr = new XMLHttpRequest();
            this._activeRequestSet.add(xhr);
            const requestMethod = method || "GET";
            const requestResponseType = responseType || "json";
            const requestHeaders = headers || {};
            const finishRequest = (status) => {
                const response = this.parseResponse(xhr, requestResponseType);
                response.status = status;
                this._activeRequestSet.delete(xhr);
                resolve(response);
            };
            xhr.open(requestMethod, url, true);
            xhr.timeout = timeout ?? this.requestTimeout ?? 0;
            try {
                xhr.responseType = requestResponseType === "document" ? "document"
                    : requestResponseType === "arraybuffer" ? "arraybuffer"
                        : requestResponseType === "blob" ? "blob" : "text";
            }
            catch {
                xhr.responseType = "text";
            }
            for (const key in requestHeaders) {
                if (Object.prototype.hasOwnProperty.call(requestHeaders, key)) {
                    xhr.setRequestHeader(key, requestHeaders[key]);
                }
            }
            xhr.onload = () => finishRequest(xhr.status >= 200 && xhr.status < 300 ? HttpCodeEnum.SUCCESS : HttpCodeEnum.StatusError);
            xhr.onerror = () => finishRequest(HttpCodeEnum.ResopnseError);
            xhr.ontimeout = () => finishRequest(HttpCodeEnum.TimeOutError);
            xhr.onabort = () => finishRequest(HttpCodeEnum.AbortError);
            let args = params;
            if (requestResponseType === "arraybuffer") {
                xhr.setRequestHeader("Content-Type", "application/octet-stream");
            }
            else if (params != null) {
                if (typeof params === "object" && !(params instanceof FormData) && !(params instanceof Blob) && !(params instanceof ArrayBuffer)) {
                    if (!Object.prototype.hasOwnProperty.call(requestHeaders, "Content-Type")) {
                        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
                    }
                    args = JSON.stringify(params);
                }
                else if (typeof params === "string" && !Object.prototype.hasOwnProperty.call(requestHeaders, "Content-Type")) {
                    xhr.setRequestHeader("Content-Type", "text/plain;charset=UTF-8");
                }
            }
            try {
                xhr.send(args);
            }
            catch {
                finishRequest(HttpCodeEnum.ResopnseError);
            }
        });
    }
    parseResponse(xhr, responseType) {
        const res = HttpBaseResult.create(HttpCodeEnum.SUCCESS, xhr.statusText);
        res.status = xhr.status;
        res.statusText = xhr.statusText;
        res.headers = {};
        const headerStr = xhr.getAllResponseHeaders();
        if (headerStr) {
            headerStr.split("\n").forEach(line => {
                const index = line.indexOf(":");
                if (index > 0) {
                    res.headers[line.substring(0, index).trim()] = line.substring(index + 1).trim();
                }
            });
        }
        try {
            switch (responseType) {
                case "arraybuffer":
                    res.data = xhr.response;
                    break;
                case "blob":
                    res.data = new Blob([xhr.response], { type: res.headers["content-type"] });
                    break;
                case "document":
                    res.data = xhr.responseXML;
                    break;
                case "text":
                    res.data = xhr.responseText;
                    break;
                default:
                    res.data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
                    break;
            }
        }
        catch {
            res.data = xhr.response;
        }
        return res;
    }
    resultToSnapshot(result) {
        return {
            data: result.data,
            expire: result.expire,
            headers: result.headers ? { ...result.headers } : {},
            status: result.status,
            statusText: result.statusText
        };
    }
    snapshotToResult(snapshot) {
        const result = HttpBaseResult.create(snapshot.status, snapshot.statusText, snapshot.data);
        result.headers = snapshot.headers ? { ...snapshot.headers } : {};
        result.expire = snapshot.expire;
        return result;
    }
    createFailureResult(status, statusText) {
        const result = HttpBaseResult.create(status, statusText, null);
        result.headers = {};
        return result;
    }
    generateRequestKey(url, method, responseType, params, headers, cacheKey) {
        const baseKey = `${method}:${url}:${responseType ?? "json"}`;
        const paramsKey = this.serializeKeyPart(params);
        const headersKey = this.serializeKeyPart(headers);
        const customKey = cacheKey ? `:cache=${cacheKey}` : "";
        return `${baseKey}:params=${paramsKey}:headers=${headersKey}${customKey}`;
    }
    serializeKeyPart(value, seen = new WeakSet()) {
        if (value == null) {
            return "null";
        }
        const valueType = typeof value;
        if (valueType === "string") {
            return JSON.stringify(value);
        }
        if (valueType === "number" || valueType === "boolean" || valueType === "bigint") {
            return String(value);
        }
        if (valueType !== "object") {
            return valueType;
        }
        if (seen.has(value)) {
            return "[Circular]";
        }
        seen.add(value);
        if (Array.isArray(value)) {
            return `[${value.map(item => this.serializeKeyPart(item, seen)).join(",")}]`;
        }
        if (value instanceof Date) {
            return `Date:${value.toISOString()}`;
        }
        if (typeof FormData !== "undefined" && value instanceof FormData) {
            const entries = Array.from(value.entries())
                .map(([key, item]) => `${key}:${this.serializeKeyPart(item, seen)}`)
                .sort();
            return `FormData:${entries.join("|")}`;
        }
        if (typeof Blob !== "undefined" && value instanceof Blob) {
            return `Blob:${value.type}:${value.size}`;
        }
        if (value instanceof ArrayBuffer) {
            return `ArrayBuffer:${value.byteLength}`;
        }
        if (ArrayBuffer.isView(value)) {
            return `${value.constructor.name}:${value.byteLength}`;
        }
        const entries = Object.keys(value)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${this.serializeKeyPart(value[key], seen)}`);
        return `{${entries.join(",")}}`;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-17 16:03:13
 * @LastEditTime: 2025-06-18 16:03:16
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-base-request.ts
 * @Description:
*/
class HttpBaseRequest {
    method;
    headers;
    data;
    timeout;
    responseType;
    URL;
    static create(url, method, headers, data, timeout, responseType) {
        const result = ReferencePool.acquire(HttpBaseRequest);
        result.URL = url;
        result.method = method;
        result.headers = headers;
        result.data = data;
        result.timeout = timeout;
        result.responseType = responseType;
        return result;
    }
    clear() {
        this.URL = null;
        this.method = null;
        this.headers = null;
        this.data = null;
        this.timeout = null;
        this.responseType = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-17 18:02:39
 * @LastEditTime: 2025-06-17 18:02:48
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\index.ts
 * @Description:
 */

var index$d = /*#__PURE__*/Object.freeze({
    __proto__: null,
    HttpBaseRequest: HttpBaseRequest,
    HttpBaseResult: HttpBaseResult,
    get HttpCodeEnum () { return HttpCodeEnum; },
    HttpModule: HttpModule
});

class BaseMessageSendHandler {
    /** 消息长度。 */
    NetNessageLength = 4;
    /** 消息码长度。 */
    NetCmdLength = 2;
    /** 操作类型长度。 */
    NetOperationTypeLength = 1;
    /** 压缩标记长度。 */
    NetCompressedFlagLength = 1;
    _msgHeaderLength;
    _id;
    _msgLength;
    _isCompressed;
    _limitCompressLength;
    constructor() {
        this._msgHeaderLength = this.NetNessageLength + this.NetCmdLength + this.NetOperationTypeLength + this.NetCompressedFlagLength;
    }
    get msgHeaderLength() {
        return this._msgHeaderLength;
    }
    get id() {
        return this._id;
    }
    get msgLength() {
        return this._msgLength;
    }
    get isCompressed() {
        return this._isCompressed;
    }
    get limitCompressLength() {
        return this._limitCompressLength;
    }
    handler(sendStream, request) {
        const message = request.message;
        const payload = message && typeof message === "object" ? { ...message } : {};
        const packet = {
            ...payload,
            cmd: Number(request.messageId),
            type: request.getMessageType(),
            seq: request.getSequence(),
            rpcCallId: request.getRpcCallId()
        };
        sendStream.setNetData(JSON.stringify(packet));
        return true;
    }
}

/**
 * 网络消息语义类型。
 * 用于显式区分单向通知、请求、响应与服务端推送。
 */
var NetMessageType;
(function (NetMessageType) {
    /**
     * 未知类型。
     * 主要用于兼容缺少显式 `type` 字段的旧协议包。
     */
    NetMessageType[NetMessageType["Unknown"] = 0] = "Unknown";
    /**
     * 单向通知消息。
     * 不需要响应，序号固定为 `0`。
     */
    NetMessageType[NetMessageType["Notify"] = 1] = "Notify";
    /**
     * 请求消息。
     * 需要服务端返回响应，序号必须大于 `0`。
     */
    NetMessageType[NetMessageType["Request"] = 2] = "Request";
    /**
     * 响应消息。
     * 需要命中等待中的 RPC 请求，序号必须大于 `0`。
     */
    NetMessageType[NetMessageType["Response"] = 3] = "Response";
    /**
     * 服务端主动推送消息。
     * 不属于某个等待中的 RPC 请求。
     */
    NetMessageType[NetMessageType["Push"] = 4] = "Push";
})(NetMessageType || (NetMessageType = {}));
/**
 * 解析网络消息语义类型。
 * 兼容数字枚举值与字符串名称。
 * @param value 原始消息类型值。
 * @returns 标准化后的消息类型。
 */
function resolveNetMessageType(value) {
    if (typeof value === "number" && NetMessageType[value] != null) {
        return value;
    }
    if (typeof value === "string") {
        switch (value.toLowerCase()) {
            case "notify":
                return NetMessageType.Notify;
            case "request":
                return NetMessageType.Request;
            case "response":
                return NetMessageType.Response;
            case "push":
                return NetMessageType.Push;
        }
    }
    return NetMessageType.Unknown;
}
/**
 * 解析网络消息序号。
 * 优先读取新协议的 `seq` 字段，若不存在则回退到旧协议的 `rpcCallId`。
 * @param seq 新协议序号字段。
 * @param rpcCallId 旧协议请求编号字段。
 * @returns 标准化后的消息序号；返回 `0` 表示非 RPC 消息。
 */
function resolveNetMessageSequence(seq, rpcCallId) {
    if (typeof seq === "number" && Number.isFinite(seq) && seq >= 0) {
        return seq;
    }
    if (typeof rpcCallId === "number" && Number.isFinite(rpcCallId) && rpcCallId >= 0) {
        return rpcCallId;
    }
    return 0;
}

/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:31:29
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-receive-header-handler.ts
 * @Description:
 */
class BaseMessageReceiveHeaderHandler {
    msgHeaderLength;
    id;
    msgLength;
    isCompressed;
    sequence;
    limitCompressLength;
    rpcCallId;
    messageType;
    bodyData;
    errorCode;
    errorMessage;
    constructor() {
        this.clear();
    }
    clear() {
        this.msgHeaderLength = 0;
        this.id = 0;
        this.msgLength = 0;
        this.isCompressed = false;
        this.sequence = 0;
        this.limitCompressLength = 0;
        this.rpcCallId = 0;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = 0;
        this.errorMessage = null;
        this.bodyData = null;
    }
    handler(data) {
        this.clear();
        try {
            const msgData = JSON.parse(data);
            if (!msgData || typeof msgData !== "object" || msgData.cmd == null) {
                return false;
            }
            this.id = Number(msgData.cmd);
            this.sequence = resolveNetMessageSequence(msgData.seq, msgData.rpcCallId);
            this.rpcCallId = this.sequence;
            this.messageType = resolveNetMessageType(msgData.type);
            this.errorCode = typeof msgData.errorCode === "number" ? msgData.errorCode : 0;
            this.errorMessage = typeof msgData.errorMessage === "string" ? msgData.errorMessage : null;
            this.bodyData = msgData;
            return true;
        }
        catch {
            return false;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:33:24
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-receive-body-handler.ts
 * @Description:
 */
class BaseMessageReceiveBodyHandler {
    handler(data, messageObject) {
        let jsonData = data;
        try {
            const msgData = typeof data === "string"
                ? JSON.parse(data)
                : data;
            if (msgData && typeof msgData === "object") {
                if (msgData.body != null) {
                    jsonData = msgData.body;
                }
                else {
                    const bodyData = { ...msgData };
                    delete bodyData.cmd;
                    delete bodyData.type;
                    delete bodyData.seq;
                    delete bodyData.rpcCallId;
                    delete bodyData.errorCode;
                    jsonData = bodyData;
                }
            }
        }
        catch {
        }
        messageObject.messageData = jsonData;
        return true;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-16 15:38:06
 * @LastEditTime: 2025-07-31 10:57:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\index.ts
 * @Description:
 */

var index$c = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BaseMessageReceiveBodyHandler: BaseMessageReceiveBodyHandler,
    BaseMessageReceiveHeaderHandler: BaseMessageReceiveHeaderHandler,
    BaseMessageSendHandler: BaseMessageSendHandler
});

class BaseNetworkChannelHelper {
    _channel;
    get binaryType() {
        return "blob";
    }
    shutDown() {
        this._channel = null;
    }
    sendHeartBeat() {
        return false;
    }
    deserializeMessageHeader(data) {
        if (!this._channel?.messageReceiveHeaderHandler) {
            return false;
        }
        return this._channel.messageReceiveHeaderHandler.handler(data);
    }
    deserializeMessageBody(data, messageObject) {
        if (!this._channel?.messageReceiveBodyHandler) {
            return false;
        }
        return this._channel.messageReceiveBodyHandler.handler(data, messageObject);
    }
    serializeMessage(sendStream, request) {
        if (!this._channel?.messageSendHandler) {
            return false;
        }
        return this._channel.messageSendHandler.handler(sendStream, request);
    }
}

class StringNetworkChannelHelper extends BaseNetworkChannelHelper {
    init(channel) {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new BaseMessageReceiveHeaderHandler());
        this._channel.registerReceiveBodyHandler(new BaseMessageReceiveBodyHandler());
        this._channel.registerSendHandler(new BaseMessageSendHandler());
    }
    prepareConnect() {
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-23 14:19:57
 * @LastEditTime: 2025-07-31 15:54:01
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-message-cmd-handler.ts
 * @Description:
 */
class NetMessageCMDHandler {
    static _constructorMap = new Map();
    static _messageMap = new Map();
    static addMessageCMDHandler(cmd, handler) {
        //调用形式 cmd  object+funcName
        if (this._constructorMap.has(cmd)) {
            throw new FlFrameworkException(`请求协议Id重复==>当前ID:${cmd},已有ID类型:${handler.constructor.name}`);
        }
        this._constructorMap.set(cmd, handler);
        this._messageMap.set(handler, cmd);
    }
    static getMessageCMDByHandler(handler) {
        // for (let [key, value] of this._constructorMap) {
        //     if (value == handler.constructor) {
        //         return key;
        //     }
        // }
        return this._messageMap.get(handler.constructor);
    }
    static getMessageHandlerByCMD(cmd) {
        return this._constructorMap.get(cmd);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-02 16:38:46
 * @LastEditTime: 2025-07-18 23:00:05
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-message-handler.ts
 * @Description:
 */
class NetMessageHandler {
    static _messageHandlerMap = new Map();
    static _constructorMap = new Map();
    static addHandler(handler) {
        if (!this._constructorMap.has(handler.constructor)) {
            this._constructorMap.set(handler.constructor, handler);
        }
    }
    static addMessageHandler(cmd, handler, funcName) {
        //调用形式 cmd  object+funcName
        // if (!this._constructorMap.has(handler.constructor as any)) {
        //     throw new Error(`addMessageHandler: handler class ${handler.constructor} is not registered`);
        // }
        let funcList = this._messageHandlerMap.get(cmd);
        if (!funcList) {
            funcList = [];
            this._messageHandlerMap.set(cmd, funcList);
        }
        funcList.push({ target: handler, func: funcName });
    }
    static getHandlerList(cmd, outList) {
        outList.length = 0;
        const list = this._messageHandlerMap.get(cmd) || [];
        list.forEach(handler => {
            outList.push(handler);
        });
        return outList;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-20 21:21:10
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\net-request-object.ts
 * @Description:
 */
class NetRequestObject {
    _message = null;
    _sequence = 0;
    _messageId = 0;
    _messageType = NetMessageType.Unknown;
    /**
     * 设置请求序号。
     * @param sequence 请求序号，`0` 表示不参与 RPC 匹配。
     */
    setSequence(sequence) {
        this._sequence = sequence;
    }
    /**
     * 获取请求序号。
     * @returns 当前请求序号。
     */
    getSequence() {
        return this._sequence;
    }
    /**
     * 兼容旧字段名 `rpcCallId`。
     * @param rpcCallId 旧协议请求编号。
     */
    setRpcCallId(rpcCallId) {
        this._sequence = rpcCallId;
    }
    /**
     * 兼容旧字段名 `rpcCallId`。
     * @returns 当前请求编号。
     */
    getRpcCallId() {
        return this._sequence;
    }
    /**
     * 设置消息类型。
     * @param messageType 消息语义类型。
     */
    setMessageType(messageType) {
        this._messageType = messageType;
    }
    /**
     * 获取消息类型。
     * @returns 当前消息语义类型。
     */
    getMessageType() {
        return this._messageType;
    }
    get message() {
        return this._message;
    }
    get messageId() {
        return this._messageId;
    }
    clear() {
        this._message = null;
        this._sequence = 0;
        this._messageId = 0;
        this._messageType = NetMessageType.Unknown;
    }
    static create(message, messageId, messageType = NetMessageType.Unknown, sequence = 0) {
        const request = ReferencePool.acquire(NetRequestObject);
        request._message = message;
        request._messageId = messageId;
        request._messageType = messageType;
        request._sequence = sequence;
        return request;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-22 17:56:43
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\net-response-object.ts
 * @Description:
 */
class NetResponseObject {
    /** 消息协议号。 */
    messageId = 0;
    /** 消息体数据。 */
    messageData = null;
    /** 消息序号，`0` 表示非 RPC 消息。 */
    sequence = 0;
    /** 消息语义类型。 */
    messageType = NetMessageType.Unknown;
    /** 错误码。 */
    errorCode = 0;
    /** 错误消息。 */
    errorMessage = null;
    setSequence(sequence) {
        this.sequence = sequence;
    }
    getSequence() {
        return this.sequence;
    }
    setRpcCallId(rpcCallId) {
        this.sequence = rpcCallId;
    }
    getRpcCallId() {
        return this.sequence;
    }
    setMessageType(messageType) {
        this.messageType = messageType;
    }
    getMessageType() {
        return this.messageType;
    }
    setErrorCode(errorCode) {
        this.errorCode = errorCode;
    }
    getErrorCode() {
        return this.errorCode;
    }
    setErrorMessage(errorMessage) {
        this.errorMessage = errorMessage ?? null;
    }
    getErrorMessage() {
        return this.errorMessage;
    }
    clear() {
        this.messageId = 0;
        this.messageData = null;
        this.sequence = 0;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = 0;
        this.errorMessage = null;
    }
    static create() {
        return ReferencePool.acquire(NetResponseObject);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-30 17:31:52
 * @LastEditTime: 2025-07-30 18:17:48
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\stream\net-send-stream.ts
 * @Description:
*/
class NetSendStream {
    _netData = null;
    setNetData(netData) {
        this._netData = netData;
    }
    getNetData() {
        return this._netData;
    }
    reset() {
        this._netData = null;
    }
}

/**
 * 网络适配扩展层导出。
 * 该命名空间面向引擎适配器、协议扩展和高级接入代码，
 * 用于集中暴露网络子系统中偏底层但对适配层确实有价值的类型。
 */

var index$b = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BaseNetworkChannelHelper: BaseNetworkChannelHelper,
    NetMessageCMDHandler: NetMessageCMDHandler,
    NetMessageHandler: NetMessageHandler,
    NetRequestObject: NetRequestObject,
    NetResponseObject: NetResponseObject,
    NetSendStream: NetSendStream,
    StringNetworkChannelHelper: StringNetworkChannelHelper
});

var index$a = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BaseNetworkChannelHelper: BaseNetworkChannelHelper,
    StringNetworkChannelHelper: StringNetworkChannelHelper
});

const PROTOBUF_HEADER_LENGTH$1 = 1 + 4 + 2 + 4 + 4;
/**
 * protobuf 消息发送处理器。
 * 负责将消息体补齐为框架约定的 protobuf 包头格式。
 *
 * 当前包头仍保持旧项目兼容语义：
 * - RPC 序号统一写入包头中的 `rpcCallId` 位置
 * - 框架内部继续把它视为 `sequence` 的兼容别名
 */
class ProtobufMessageSendHandler extends BaseMessageSendHandler {
    constructor() {
        super();
        this._msgHeaderLength = PROTOBUF_HEADER_LENGTH$1;
        this._limitCompressLength = Number.MAX_SAFE_INTEGER;
    }
    handler(sendStream, request) {
        const bodyBuffer = this.toUint8Array(sendStream.getNetData());
        const packet = new Uint8Array(PROTOBUF_HEADER_LENGTH$1 + bodyBuffer.length);
        const view = new DataView(packet.buffer);
        // 当前 protobuf 头布局仍与历史项目兼容：
        // flags(1) + bodyLen(4) + cmd(2) + rpcCallId/seq(4) + errorCode(4)
        view.setUint8(0, 0);
        view.setInt32(1, bodyBuffer.length, false);
        view.setInt16(5, request.messageId, false);
        view.setInt32(7, request.getRpcCallId(), false);
        view.setInt32(11, 0, false);
        packet.set(bodyBuffer, PROTOBUF_HEADER_LENGTH$1);
        sendStream.setNetData(packet.buffer);
        this._isCompressed = false;
        return true;
    }
    toUint8Array(data) {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        throw new FlFrameworkException("Protobuf message body must be binary data.");
    }
}

const PROTOBUF_HEADER_LENGTH = 1 + 4 + 2 + 4 + 4;
class ProtobufMessageReceiveHeaderHandler extends BaseMessageReceiveHeaderHandler {
    constructor() {
        super();
        this.msgHeaderLength = PROTOBUF_HEADER_LENGTH;
    }
    handler(data) {
        this.clear();
        const buffer = this.toUint8Array(data);
        if (buffer.byteLength < PROTOBUF_HEADER_LENGTH) {
            return false;
        }
        const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        this.isCompressed = view.getUint8(0) === 1;
        this.msgLength = view.getInt32(1, false);
        this.id = view.getInt16(5, false);
        this.sequence = view.getInt32(7, false);
        this.rpcCallId = this.sequence;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = view.getInt32(11, false);
        this.errorMessage = null;
        const bodyEnd = PROTOBUF_HEADER_LENGTH + this.msgLength;
        if (this.msgLength < 0 || bodyEnd > buffer.byteLength) {
            this.clear();
            return false;
        }
        this.bodyData = buffer.slice(PROTOBUF_HEADER_LENGTH, bodyEnd);
        return true;
    }
    toUint8Array(data) {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        throw new FlFrameworkException("Unsupported protobuf packet data type.");
    }
}

/**
 * protobuf 消息体接收处理器。
 * 负责把已解码的 protobuf 消息体挂载到响应对象上。
 */
class ProtobufMessageReceiveBodyHandler extends BaseMessageReceiveBodyHandler {
    handler(data, messageObject) {
        messageObject.messageData = data;
        return true;
    }
}

/**
 * Protobuf 网络通道辅助器。
 * 负责在 protobuf 消息定义和框架网络通道之间建立命令号、消息类型与消息体的映射关系。
 *
 * 当前默认兼容 Cocos 项目常见的 `MessageEnum + CMD_XXX_RQ/RS/PUSH` 命名规则，
 * 并继续兼容旧包头里的 `rpcCallId` 字段。
 */
class ProtobufNetworkChannelHelper extends BaseNetworkChannelHelper {
    _lookupMap = {};
    _messageNameToCmdMap = {};
    _cmdToMessageNameMap = {};
    _isInit = false;
    get binaryType() {
        return "arraybuffer";
    }
    init(channel) {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new ProtobufMessageReceiveHeaderHandler());
        this._channel.registerReceiveBodyHandler(new ProtobufMessageReceiveBodyHandler());
        this._channel.registerSendHandler(new ProtobufMessageSendHandler());
    }
    prepareConnect() {
    }
    /**
     * 初始化 protobuf 协议描述。
     * @param pbJson protobufjs 可识别的 JSON namespace 描述对象。
     */
    initProtocol(pbJson) {
        const root = protobufjs.Root.fromJSON(pbJson);
        const nestedKeys = Object.keys(pbJson.nested || {});
        for (const key of nestedKeys) {
            this._lookupMap[key] = root.lookup(key);
        }
        const messageEnum = this._lookupMap["MessageEnum"];
        if (messageEnum) {
            for (const [name, value] of Object.entries(messageEnum.values)) {
                this._messageNameToCmdMap[name] = value;
                this._cmdToMessageNameMap[value] = name;
            }
        }
        this._isInit = true;
    }
    serializeMessage(sendStream, request) {
        const cmd = Number(request.messageId);
        const messageType = this.getMessageType(this.getMessageNameByCmd(cmd));
        const buffer = messageType.encode(request.message).finish();
        sendStream.setNetData(buffer);
        return this._channel.messageSendHandler?.handler(sendStream, request) ?? false;
    }
    deserializeMessageHeader(data) {
        const result = this._channel.messageReceiveHeaderHandler?.handler(data) ?? false;
        if (!result || !this._channel.messageReceiveHeaderHandler) {
            return result;
        }
        const headerHandler = this._channel.messageReceiveHeaderHandler;
        headerHandler.messageType = this.resolveReceiveMessageType(Number(headerHandler.id), headerHandler.sequence);
        return true;
    }
    deserializeMessageBody(data, responseObject) {
        const bodyData = this.toUint8Array(data);
        const messageType = this.getMessageType(this.getMessageNameByCmd(Number(responseObject.messageId), true));
        const decoded = messageType.decode(bodyData);
        const message = messageType.toObject(decoded, {
            longs: String,
            defaults: false
        });
        if (!message.errorCode) {
            message.errorCode = responseObject.getErrorCode();
        }
        return this._channel.messageReceiveBodyHandler?.handler(message, responseObject) ?? false;
    }
    /**
     * 根据消息枚举名查询对应命令号。
     * @param key protobuf 中定义的消息枚举名。
     * @returns 对应命令号；未初始化或不存在时返回 `0`。
     */
    getMessageCmd(key) {
        if (!this._isInit) {
            return 0;
        }
        return this._messageNameToCmdMap[key] || 0;
    }
    /**
     * 根据命令号推导 protobuf 消息类型名。
     * @param cmd 消息命令号。
     * @param isResponse 是否按响应消息规则推导。
     * @returns protobuf 消息类型名；未找到时返回空字符串。
     */
    getMessageNameByCmd(cmd, isResponse = false) {
        if (!this._isInit) {
            return "";
        }
        const enumName = this.getMessageEnumNameByCmd(cmd);
        return enumName ? this.getMessageNameByCmdEnum(enumName, isResponse) : "";
    }
    /**
     * 根据命令号查询原始消息枚举名。
     * @param cmd 消息命令号。
     * @returns `MessageEnum` 中定义的枚举名；未找到时返回空字符串。
     */
    getMessageEnumNameByCmd(cmd) {
        if (!this._isInit) {
            return "";
        }
        return this._cmdToMessageNameMap[cmd] ?? "";
    }
    /**
     * 根据消息枚举名称推导 protobuf 消息类型名。
     *
     * 默认规则：
     * - `CMD_CREATE_ACTOR_RQ -> CreateActorRq`
     * - `CMD_CREATE_ACTOR_RQ` 的响应类型推导为 `CreateActorRs`
     * - `CMD_XXX_PUSH` 推导为 `Sync...Rs`
     *
     * @param key 枚举项名称。
     * @param isResponse 是否按响应消息规则推导。
     * @returns protobuf 消息类型名。
     */
    getMessageNameByCmdEnum(key, isResponse = false) {
        const keyList = key.split("_");
        let apiName = "";
        for (let index = 0; index < keyList.length; index++) {
            let currentKey = keyList[index];
            if (index === 0) {
                continue;
            }
            if (isResponse && index === keyList.length - 1 && currentKey !== "PUSH") {
                currentKey = "RS";
            }
            currentKey = currentKey.charAt(0).toUpperCase() + currentKey.slice(1).toLowerCase();
            apiName += currentKey;
        }
        if (keyList[keyList.length - 1] === "PUSH") {
            apiName = `Sync${apiName}Rs`;
        }
        return apiName;
    }
    /**
     * 根据 protobuf 命令号和序号推导接收消息语义。
     * 兼容当前项目的生成规则：
     * - `CMD_XXX_PUSH -> Push`
     * - 非 push 且 `sequence > 0` 时视为 `Response`
     * - 其余情况回退为 `Unknown`，交由上层继续判断
     *
     * @param cmd 消息命令号。
     * @param sequence 消息序号。
     * @returns 推导后的消息语义类型。
     */
    resolveReceiveMessageType(cmd, sequence) {
        const enumName = this.getMessageEnumNameByCmd(cmd);
        if (this.isPushMessageEnum(enumName)) {
            return NetMessageType.Push;
        }
        if (sequence > 0) {
            return NetMessageType.Response;
        }
        return NetMessageType.Unknown;
    }
    /**
     * 判断消息枚举名是否为服务端推送。
     * @param enumName `MessageEnum` 中定义的枚举名。
     * @returns 是否是以 `_PUSH` 结尾的推送消息。
     */
    isPushMessageEnum(enumName) {
        return !!enumName && enumName.endsWith("_PUSH");
    }
    getMessageType(name) {
        if (!name) {
            throw new FlFrameworkException("Protobuf message name is invalid.");
        }
        const messageType = this._lookupMap[name];
        if (!messageType || !(messageType instanceof protobufjs.Type)) {
            throw new FlFrameworkException(`Can not find protobuf message type ${name}.`);
        }
        return messageType;
    }
    toUint8Array(data) {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        throw new FlFrameworkException("Unsupported protobuf body data type.");
    }
}

var index$9 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    ProtobufMessageReceiveBodyHandler: ProtobufMessageReceiveBodyHandler,
    ProtobufMessageReceiveHeaderHandler: ProtobufMessageReceiveHeaderHandler,
    ProtobufMessageSendHandler: ProtobufMessageSendHandler,
    ProtobufNetworkChannelHelper: ProtobufNetworkChannelHelper
});

/*
 * @Author: Feeling
 * @Date: 2025-06-20 17:52:31
 * @LastEditTime: 2025-06-20 17:52:39
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\enum\address-family.ts
 * @Description: 网络地址类型。
 */
var AddressFamily;
(function (AddressFamily) {
    AddressFamily[AddressFamily["Unknown"] = 0] = "Unknown";
    /**
     * IPv4
     */
    AddressFamily[AddressFamily["IPv4"] = 1] = "IPv4";
    /**
     * IPv6
     */
    AddressFamily[AddressFamily["IPv6"] = 2] = "IPv6";
})(AddressFamily || (AddressFamily = {}));

/**
 * 网络通道关闭来源。
 */
var NetChannelCloseSource;
(function (NetChannelCloseSource) {
    /**
     * 当前没有关闭记录。
     */
    NetChannelCloseSource[NetChannelCloseSource["None"] = 0] = "None";
    /**
     * 由业务层主动调用 `close()` 关闭。
     */
    NetChannelCloseSource[NetChannelCloseSource["Manual"] = 1] = "Manual";
    /**
     * 由框架内部逻辑触发关闭，例如心跳超时。
     */
    NetChannelCloseSource[NetChannelCloseSource["Internal"] = 2] = "Internal";
    /**
     * 由底层连接中断、服务端断开等远端原因触发关闭。
     */
    NetChannelCloseSource[NetChannelCloseSource["Remote"] = 3] = "Remote";
})(NetChannelCloseSource || (NetChannelCloseSource = {}));

/*
 * @Author: Codex
 * @Date: 2026-03-25 09:15:00
 * @LastEditTime: 2026-03-25 09:15:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\enum\net-channel-state.ts
 * @Description: 网络通道状态定义。
 */
var NetChannelState;
(function (NetChannelState) {
    /**
     * 通道未连接或已断开。
     */
    NetChannelState[NetChannelState["Disconnected"] = 0] = "Disconnected";
    /**
     * 通道正在建立连接。
     */
    NetChannelState[NetChannelState["Connecting"] = 1] = "Connecting";
    /**
     * 通道已建立连接。
     */
    NetChannelState[NetChannelState["Connected"] = 2] = "Connected";
    /**
     * 通道正在主动关闭。
     */
    NetChannelState[NetChannelState["Closing"] = 3] = "Closing";
    /**
     * 通道已被销毁。
     */
    NetChannelState[NetChannelState["Destroyed"] = 4] = "Destroyed";
})(NetChannelState || (NetChannelState = {}));

/*
 * @Author: Feeling
 * @Date: 2025-06-21 15:49:52
 * @LastEditTime: 2026-03-24 18:18:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\enum\network-error-code-enum.ts
 * @Description: 网络错误码定义。
 */
var NetworkErrorCodeEnum;
(function (NetworkErrorCodeEnum) {
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["Unknown"] = 0] = "Unknown";
    /**
     * 地址族错误。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["AddressFamilyError"] = 1] = "AddressFamilyError";
    /**
     * Socket 初始化或底层套接字错误。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["SocketError"] = 2] = "SocketError";
    /**
     * 连接建立失败。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["ConnectError"] = 3] = "ConnectError";
    /**
     * 发送消息失败。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["SendError"] = 4] = "SendError";
    /**
     * 接收消息失败。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["ReceiveError"] = 5] = "ReceiveError";
    /**
     * 消息序列化失败。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["SerializeError"] = 6] = "SerializeError";
    /**
     * 消息反序列化失败。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["DeserializeError"] = 7] = "DeserializeError";
    /**
     * 连接建立前被关闭。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["ConnectClosed"] = 8] = "ConnectClosed";
    /**
     * 已建立的网络通道被关闭。
    */
    NetworkErrorCodeEnum[NetworkErrorCodeEnum["ChannelClosed"] = 9] = "ChannelClosed";
})(NetworkErrorCodeEnum || (NetworkErrorCodeEnum = {}));

/**
 * 网络消息基类。
 * 所有请求消息、推送消息和响应消息都可以围绕该抽象基类建立引用池生命周期。
 */
class IMessage {
}

/*
 * @Author: Feeling
 * @Date: 2025-07-17 11:55:11
 * @LastEditTime: 2025-07-17 11:55:51
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-closed-event-args.ts
 * @Description:
 */
class NetworkClosedEventArgs extends GameEventArgs {
    /**
     * 网络频道。
    */
    networkChannel;
    clear() {
        this.networkChannel = null;
    }
    constructor() {
        super();
        this.clear();
    }
    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @return 网络连接事件。
    */
    static create(networkChannel) {
        let eventArgs = ReferencePool.acquire(NetworkClosedEventArgs);
        eventArgs.networkChannel = networkChannel;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-17 11:23:23
 * @LastEditTime: 2025-07-17 11:54:50
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-connected-event-args.ts
 * @Description:
 */
class NetworkConnectedEventArgs extends GameEventArgs {
    /**
     * 网络频道。
    */
    networkChannel;
    /**
     * 用户自定义数据。
    */
    userData;
    clear() {
        this.networkChannel = null;
        this.userData = null;
    }
    constructor() {
        super();
        this.clear();
    }
    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param userData 用户自定义数据。
     * @return 网络连接事件。
    */
    static create(networkChannel, userData) {
        let eventArgs = ReferencePool.acquire(NetworkConnectedEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.userData = userData;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-17 11:56:56
 * @LastEditTime: 2025-07-17 11:58:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-error-event-args.ts
 * @Description: 网络错误事件。
 */
class NetworkErrorEventArgs extends GameEventArgs {
    /**
     * 网络频道。
    */
    networkChannel;
    errorCode;
    errorMsg;
    clear() {
        this.networkChannel = null;
        this.errorCode = NetworkErrorCodeEnum.SocketError;
        this.errorMsg = null;
    }
    constructor() {
        super();
        this.clear();
    }
    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param errorCode 错误码。
     * @param message 错误信息。
     * @return 网络连接事件。
    */
    static create(networkChannel, errorCode, message) {
        let eventArgs = ReferencePool.acquire(NetworkErrorEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.errorCode = errorCode;
        eventArgs.errorMsg = message;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-17 14:21:33
 * @LastEditTime: 2025-07-17 14:23:13
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-miss-heartbeat-event-args.ts
 * @Description:
 */
class NetworkMissHeartBeatEventArgs extends GameEventArgs {
    /**
     * 网络频道。
    */
    networkChannel;
    /**
     * 丢失心跳的次数。
    */
    missCount;
    clear() {
        this.networkChannel = null;
    }
    constructor() {
        super();
        this.clear();
    }
    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param missCount 心跳包已丢失次数。
     * @return 网络连接事件。
    */
    static create(networkChannel, missCount) {
        let eventArgs = ReferencePool.acquire(NetworkMissHeartBeatEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.missCount = missCount;
        return eventArgs;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-17 12:00:04
 * @LastEditTime: 2025-07-17 14:23:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\index.ts
 * @Description:
 */

var index$8 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    NetworkClosedEventArgs: NetworkClosedEventArgs,
    NetworkConnectedEventArgs: NetworkConnectedEventArgs,
    NetworkErrorEventArgs: NetworkErrorEventArgs,
    NetworkMissHeartBeatEventArgs: NetworkMissHeartBeatEventArgs
});

/**
 * 网络层内部使用的 RPC 请求句柄实现。
 */
class NetRpcRequest {
    _task;
    _resolve;
    _reject;
    _isCompleted = false;
    _isCancelled = false;
    _timeoutTimer = null;
    _cleanup;
    /**
     * 当前 RPC 请求序号。
     */
    sequence;
    constructor(sequence, timeout, cleanup) {
        this.sequence = sequence;
        this._cleanup = cleanup;
        this._task = new Promise((resolve, reject) => {
            this._resolve = resolve;
            this._reject = reject;
        }).finally(() => {
            this._clearTimer();
            this._cleanup?.();
            this._cleanup = null;
            this._resolve = null;
            this._reject = null;
        });
        if (timeout > 0) {
            this._timeoutTimer = setTimeout(() => {
                this._timeoutTimer = null;
                this.reject(new Error("Async task timeout."));
            }, timeout);
        }
    }
    /**
     * 获取当前 RPC 的异步结果。
     * @returns RPC 完成后返回的响应结果 Promise。
     */
    get task() {
        return this._task;
    }
    /**
     * 获取当前 RPC 是否已经结束。
     * @returns 已完成、失败、超时或取消后返回 `true`。
     */
    get isCompleted() {
        return this._isCompleted;
    }
    /**
     * 获取当前 RPC 是否由业务层主动取消。
     * @returns 业务主动调用 `cancel` 后返回 `true`。
     */
    get isCancelled() {
        return this._isCancelled;
    }
    /**
     * 成功结束当前 RPC。
     * @param data 响应消息。
     * @returns 是否成功结束。
     */
    resolve(data) {
        if (this._isCompleted) {
            return false;
        }
        this._isCompleted = true;
        this._resolve?.(data);
        return true;
    }
    /**
     * 失败结束当前 RPC。
     * @param reason 失败原因。
     * @returns 是否成功结束。
     */
    reject(reason) {
        if (this._isCompleted) {
            return false;
        }
        this._isCompleted = true;
        this._reject?.(reason ?? new Error("Async task failed."));
        return true;
    }
    /**
     * 主动取消当前 RPC 请求。
     * @param reason 可选取消原因。
     * @returns 本次调用是否成功触发取消。
     */
    cancel(reason) {
        if (this._isCompleted) {
            return false;
        }
        this._isCancelled = true;
        return this.reject(reason ?? new FlFrameworkException("RPC request cancelled."));
    }
    _clearTimer() {
        if (this._timeoutTimer) {
            clearTimeout(this._timeoutTimer);
            this._timeoutTimer = null;
        }
    }
}

/**
 * RPC 响应失败时抛出的标准错误对象。
 * 业务层可以稳定读取错误码、错误消息、请求序号以及原始响应体。
 */
class NetRpcResponseError extends FlFrameworkException {
    /**
     * 服务端或协议层返回的错误码。
     */
    errorCode;
    /**
     * 对应 RPC 的请求序号。
     */
    sequence;
    /**
     * 对应响应的消息协议号。
     */
    messageId;
    /**
     * 标准化后的错误消息。
     */
    errorMessage;
    /**
     * 原始响应对象。
     * 可能来自响应体解析结果，也可能为 `null`。
     */
    response;
    /**
     * 创建 RPC 响应错误对象。
     * @param errorCode 错误码。
     * @param sequence RPC 请求序号。
     * @param messageId 响应消息协议号。
     * @param errorMessage 错误消息。
     * @param response 原始响应对象。
     */
    constructor(errorCode, sequence, messageId, errorMessage, response) {
        const normalizedMessage = errorMessage?.trim() || null;
        super(normalizedMessage
            ? `RPC response error, code: ${errorCode}, message: ${normalizedMessage}.`
            : `RPC response error, code: ${errorCode}.`);
        this.name = "NetRpcResponseError";
        this.errorCode = errorCode;
        this.sequence = sequence;
        this.messageId = messageId;
        this.errorMessage = normalizedMessage;
        this.response = response ?? null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-21 17:57:19
 * @LastEditTime: 2025-06-21 18:02:11
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-channel-base.ts
 * @Description:
 */
/**
 * 网络频道基类。
 * 负责管理连接状态、发送队列、接收分发、心跳检测以及 RPC 等待请求。
 */
class NetChannelBase {
    _rpcTimeout;
    _state;
    _lastConnectAddress = null;
    _lastConnectProtocols = null;
    _lastCloseSource = NetChannelCloseSource.None;
    /**
     * 已丢失的心跳次数。
     */
    missedHeartBeatCount;
    /**
     * 心跳发送间隔，单位为秒。
     */
    heartBeatIntervalSeconds;
    /**
     * 心跳超时时长，单位为秒。
     */
    heartBeatTimeoutSeconds;
    _messageHeartbeatHandler;
    _heartBeatElapseSeconds;
    _lastReceiveElapseSeconds;
    /**
     * 注册心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerHeartBeatHandler(handler) {
        this._messageHeartbeatHandler = handler;
        if (!handler) {
            return;
        }
        this.heartBeatIntervalSeconds = handler.heartBeatIntervalSeconds;
        if (this.heartBeatTimeoutSeconds <= 0) {
            this.heartBeatTimeoutSeconds = handler.heartBeatIntervalSeconds;
        }
        this.missHeartBeatCountByClose = handler.missHeartBeatCountByClose;
    }
    /**
     * 注册发送方向的心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerSendHeartHandler(handler) {
        this.registerHeartBeatHandler(handler);
    }
    /**
     * 注册接收方向的心跳处理器。
     * @param handler 心跳处理器实例。
     */
    registerReceiveHeartHandler(handler) {
        this.registerHeartBeatHandler(handler);
    }
    /**
     * 发起连接流程。
     * 子类通常会在 `super.connect` 成功后执行具体的连接实现。
     * @param address 目标地址。
     * @param protocols 可选子协议。
     * @returns 是否允许继续连接。
     */
    connect(address, protocols) {
        if (this.socket) {
            this.close();
            this.socket = null;
        }
        return new Promise((resolve) => {
            if (!address) {
                this.setState(NetChannelState.Disconnected);
                resolve(false);
            }
            else {
                this._lastConnectAddress = address;
                this._lastConnectProtocols = protocols ?? null;
                this._lastCloseSource = NetChannelCloseSource.None;
                this.setState(NetChannelState.Connecting);
                resolve(true);
            }
        });
    }
    /**
     * 关闭当前网络频道。
     */
    close() {
        this._closeChannel(NetChannelCloseSource.Manual);
    }
    /**
     * 按指定来源关闭当前网络频道。
     * @param closeSource 关闭来源。
     */
    _closeChannel(closeSource) {
        this._lastCloseSource = closeSource;
        if (!this.socket) {
            if (this._state !== NetChannelState.Destroyed) {
                this.setState(NetChannelState.Disconnected);
            }
            return;
        }
        this.setState(NetChannelState.Closing);
        this.active = false;
        this.isConnecting = false;
        try {
            this.socket.shutDown();
        }
        catch (error) {
        }
        finally {
            this.socket.close();
            this.socket = null;
        }
        this._resetChannelRuntimeState();
        this._releasePendingSendRequests();
        this._clearWaitRequests();
        this._releasePendingReceiveMessages();
        this.setState(NetChannelState.Disconnected);
        this.onNetChannelClosed?.(this);
    }
    /**
     * 发送消息。
     * @param message 要发送的消息对象。
     */
    send(message) {
        this._enqueueMessage(message, NetMessageType.Notify, 0);
    }
    /**
     * 发送消息并等待响应。
     * @param messageObject 请求消息。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 响应结果。
     */
    sendAsync(messageObject, rpcTimeout) {
        return this.sendCancelableAsync(messageObject, rpcTimeout).task;
    }
    /**
     * 发送消息并返回可取消的 RPC 句柄。
     * @param messageObject 请求消息。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
     * @returns 可取消的 RPC 句柄。
     */
    sendCancelableAsync(messageObject, rpcTimeout) {
        const sequence = this._allocateRpcSequence();
        if (!this._enqueueMessage(messageObject, NetMessageType.Request, sequence)) {
            return this._createRejectedRpcRequest(sequence, new FlFrameworkException("Send async message failure."));
        }
        return this._startWaitRequest(sequence, rpcTimeout);
    }
    /**
     * 默认心跳间隔时长，单位为秒。
     * @default 30
    */
    defaultHeartBeatInterval = 30;
    /**
     * 默认丢失心跳后断开连接的次数。
     * @default 10
    */
    defaultMissHeartBeatCountByClose = 10;
    _sendMessagePoolQueue = new Queue();
    _networkChannelHelper;
    _executionMessageLinkedList = new FLFrameworkLinkedList();
    _messageHandlerList = [];
    _messageSendHandler;
    _messageReceiveHeaderHandler;
    _messageReceiveBodyHandler;
    _messageDecompressHandler;
    _messageCompressHandler;
    /**
     * 网络地址类型。
    */
    addressFamily;
    /**
     * 收到消息时是否重置心跳计时。
     */
    resetHeartBeatElapseSecondsWhenReceiveMsg;
    /**
     * 丢失心跳后断开连接的次数。
     */
    missHeartBeatCountByClose;
    /**
     * 忽略发送日志的消息 ID 列表。
    */
    ignoreSendIds;
    /**
     * 忽略接收日志的消息 ID 列表。
    */
    ignoreReceiveIds;
    /**
     * 当前频道使用的 socket。
    */
    socket;
    /**
     * 成功发送的消息数量。
     */
    sendMsgCount;
    /**
     * 当前发送队列中的待发送消息数量。
     */
    hasSendMsgCount;
    /**
     * 频道接收消息计数。
     */
    receiveMsgCount;
    /** 频道 ID。 */
    channelId;
    /**
     * 获取是否正在连接。
     * @description 当频道正在连接时，返回 true。
     * @returns {boolean}
     */
    isConnecting = false;
    _isDestroyed;
    _isActive = false;
    /**
     * 数据发送流。
    */
    _sendStream;
    /**
     * 当前通道分配到的下一个 RPC 序号。
    */
    _nextRpcSequence;
    /** 异步等待请求列表，通过 RPC 异步调用发起的请求会在这里等待返回结果。 */
    _waitRequestMap = new Map();
    /**
     * 当 socket 连接成功时触发。
    */
    onNetChannelConnected;
    /**
     * 当 socket 连接关闭时触发。
    */
    onNetChannelClosed;
    /**
     * 当 socket 频道激活状态变化时触发。
    */
    onNetChannelActiveChanged;
    /**
     * 当 socket 频道丢失心跳消息时触发。
    */
    onNetChannelMissedHeartBeat;
    /**
     * 当 socket 频道报错时触发。
    */
    onNetChannelError;
    /**
     * 获取是否已激活。
    */
    get active() {
        return this._isActive;
    }
    set active(value) {
        if (this._isActive === value) {
            return;
        }
        this._isActive = value;
        this.onNetChannelActiveChanged?.(this, value);
    }
    get state() {
        return this._state;
    }
    /**
     * 获取最近一次显式发起连接时使用的地址。
     */
    get lastConnectAddress() {
        return this._lastConnectAddress;
    }
    /**
     * 获取最近一次显式发起连接时使用的子协议。
     */
    get lastConnectProtocols() {
        return this._lastConnectProtocols;
    }
    /**
     * 获取最近一次通道关闭来源。
     */
    get lastCloseSource() {
        return this._lastCloseSource;
    }
    /**
     * 构造函数。
     * @param channelId 频道 ID。
     * @param netChannelHelper 网络频道助手。
     * @param rpcTimeout RPC 超时时间，单位为毫秒。
    */
    constructor(channelId, netChannelHelper, rpcTimeout) {
        this.channelId = channelId;
        this._networkChannelHelper = netChannelHelper;
        this.addressFamily = AddressFamily.Unknown;
        this.resetHeartBeatElapseSecondsWhenReceiveMsg = false;
        this.heartBeatIntervalSeconds = this.defaultHeartBeatInterval;
        this.heartBeatTimeoutSeconds = this.defaultHeartBeatInterval;
        this.socket = null;
        this.missHeartBeatCountByClose = this.defaultMissHeartBeatCountByClose;
        this.missedHeartBeatCount = 0;
        this.sendMsgCount = 0;
        this.hasSendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._isActive = false;
        this._isDestroyed = false;
        this._state = NetChannelState.Disconnected;
        this.isConnecting = false;
        this._messageHeartbeatHandler = null;
        this._heartBeatElapseSeconds = 0;
        this._lastReceiveElapseSeconds = 0;
        this._sendStream = new NetSendStream();
        this._rpcTimeout = rpcTimeout;
        this._nextRpcSequence = 1;
        this._networkChannelHelper.init(this);
    }
    get messageHeartbeatHandler() {
        return this._messageHeartbeatHandler;
    }
    get messageReceiveHeaderHandler() {
        return this._messageReceiveHeaderHandler;
    }
    get messageReceiveBodyHandler() {
        return this._messageReceiveBodyHandler;
    }
    get messageSendHandler() {
        return this._messageSendHandler;
    }
    get messageCompressHandler() {
        return this._messageCompressHandler;
    }
    get messageDecompressHandler() {
        return this._messageDecompressHandler;
    }
    registerSendHandler(handler) {
        this._messageSendHandler = handler;
    }
    registerReceiveHeaderHandler(handler) {
        this._messageReceiveHeaderHandler = handler;
    }
    registerReceiveBodyHandler(handler) {
        this._messageReceiveBodyHandler = handler;
    }
    registerMessageCompressHandler(handler) {
        this._messageCompressHandler = handler;
    }
    registerMessageDecompressHandler(handler) {
        this._messageDecompressHandler = handler;
    }
    get isConnected() {
        if (this.socket) {
            return this.socket.isConnected;
        }
        return false;
    }
    /**
     * 更新网络频道。
     * @param elapseSeconds 逻辑流逝时间，单位为秒。
     * @param realElapseSeconds 真实流逝时间，单位为秒。
     * @returns 无返回值。
    */
    update(elapseSeconds, realElapseSeconds) {
        if (!this.socket || !this.active) {
            return;
        }
        this._processSendList();
        this._processReceiveList();
        if (!this.socket || !this.active) {
            return;
        }
        this._processHeartBeatMessage(realElapseSeconds);
    }
    /**
     * 处理待发送消息。
    */
    _processSendList() {
        if (!this._sendMessagePoolQueue || this._sendMessagePoolQueue.size <= 0) {
            return false;
        }
        while (this._sendMessagePoolQueue.size) {
            let msg = this._sendMessagePoolQueue.dequeue();
            let serializeResult = false;
            try {
                serializeResult = this._processSendMessage(msg);
            }
            catch (error) {
                this.active = false;
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (this.onNetChannelError) {
                    this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, errorMessage);
                    return;
                }
                throw error;
            }
            finally {
                if (msg) {
                    ReferencePool.release(msg);
                }
            }
            if (!serializeResult) {
                if (!this.active) {
                    return;
                }
                if (this.onNetChannelError) {
                    this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, "Serialized message failure.");
                    return;
                }
                throw new FlFrameworkException("Serialized message failure.");
            }
        }
    }
    /**
     * 处理接收到的消息。
    */
    _processReceiveList() {
        while (this._executionMessageLinkedList.first) {
            let msg = this._executionMessageLinkedList.first.value;
            if (this.resetHeartBeatElapseSecondsWhenReceiveMsg) {
                this._lastReceiveElapseSeconds = 0;
                this.missedHeartBeatCount = 0;
            }
            try {
                // 执行等待中的 RPC 请求。
                let excuteState = this._exucteWaitRequest(msg);
                if (excuteState) {
                    this._executionMessageLinkedList.removeFirst();
                    ReferencePool.release(msg);
                    continue;
                }
                // 执行消息处理器回调。
                let handlers = NetMessageHandler.getHandlerList(msg.messageId, this._messageHandlerList);
                handlers.forEach((handler) => {
                    try {
                        handler.func.call(handler.target, msg.messageData);
                    }
                    catch (error) {
                        FLLogger.error(`_processReceive error:${handler.target.constructor.name}.${handler.func.name}`);
                    }
                });
                // 执行业务回调。
                // 已支持同步调用，这里不再额外提供回调包装形式，避免频繁创建匿名函数。
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                FLLogger.error(`_processReceive error:${errorMessage}`, error);
            }
            // finally {
            // }
            const obj = this._executionMessageLinkedList.removeFirst();
            if (obj && obj.value) ;
            ReferencePool.release(msg);
        }
    }
    /**
     * 处理心跳消息。
     * @param realElapseSeconds 真实流逝时间。
    */
    _processHeartBeatMessage(realElapseSeconds) {
        if (!this._messageHeartbeatHandler) {
            return;
        }
        this._heartBeatElapseSeconds += realElapseSeconds;
        this._lastReceiveElapseSeconds += realElapseSeconds;
        if (this.heartBeatIntervalSeconds > 0 && this._heartBeatElapseSeconds >= this.heartBeatIntervalSeconds) {
            this._heartBeatElapseSeconds = 0;
            try {
                this._messageHeartbeatHandler.handle();
            }
            catch (error) {
                this.onNetChannelError?.(this, NetworkErrorCodeEnum.SendError, error instanceof Error ? error.message : String(error));
            }
        }
        if (this.heartBeatTimeoutSeconds > 0 && this._lastReceiveElapseSeconds >= this.heartBeatTimeoutSeconds) {
            this._lastReceiveElapseSeconds = 0;
            this.missedHeartBeatCount++;
            this.onNetChannelMissedHeartBeat?.(this, this.missedHeartBeatCount);
            if (this.missHeartBeatCountByClose > 0 && this.missedHeartBeatCount >= this.missHeartBeatCountByClose) {
                this._closeChannel(NetChannelCloseSource.Internal);
            }
        }
    }
    _processSendMessage(request) {
        let serializeResult = this._networkChannelHelper.serializeMessage(this._sendStream, request);
        if (serializeResult) {
            this.sendMsgCount++;
            this.hasSendMsgCount = this._sendMessagePoolQueue.size;
        }
        return serializeResult;
    }
    _clearWaitRequests() {
        if (this._waitRequestMap.size <= 0) {
            return;
        }
        for (const request of this._waitRequestMap.values()) {
            request.reject(new FlFrameworkException("Network channel closed."));
        }
        this._waitRequestMap.clear();
    }
    _releasePendingSendRequests() {
        while (this._sendMessagePoolQueue.size > 0) {
            const request = this._sendMessagePoolQueue.dequeue();
            if (request) {
                ReferencePool.release(request);
            }
        }
        this.hasSendMsgCount = 0;
        this._sendStream?.reset();
    }
    _releasePendingReceiveMessages() {
        while (this._executionMessageLinkedList.first) {
            const node = this._executionMessageLinkedList.removeFirst();
            if (node?.value) {
                ReferencePool.release(node.value);
            }
        }
    }
    _exucteWaitRequest(msg) {
        if (!this._shouldHandleAsRpcResponse(msg)) {
            return false;
        }
        const sequence = msg.getSequence();
        if (!sequence) {
            return false;
        }
        const request = this._waitRequestMap.get(sequence);
        if (!request) {
            return true;
        }
        const rpcErrorCode = this._resolveRpcResponseErrorCode(msg);
        if (rpcErrorCode !== 0) {
            request.reject(this._createRpcResponseError(msg, rpcErrorCode));
            return this._waitRequestMap.delete(sequence);
        }
        request.resolve(msg.messageData);
        const deleteResult = this._waitRequestMap.delete(sequence);
        return deleteResult;
    }
    /**
     * 设置忽略日志的网络 ID 列表。
     * @param ignoreSendIds 忽略发送的消息 ID 列表。
     * @param ignoreReceiveIds 忽略接收的消息 ID 列表。
    */
    setIgnoreLogNetworkIds(ignoreSendIds, ignoreReceiveIds) {
        this.ignoreSendIds = ignoreSendIds;
        this.ignoreReceiveIds = ignoreReceiveIds;
    }
    destroy(isDestroy) {
        if (this._isDestroyed) {
            return;
        }
        if (isDestroy) {
            this.close();
            this._releasePendingSendRequests();
            this._isDestroyed = true;
            this.setState(NetChannelState.Destroyed);
        }
    }
    setState(value) {
        this._state = value;
    }
    /**
     * 标记最近一次通道关闭来源。
     * @param closeSource 关闭来源。
     */
    _setLastCloseSource(closeSource) {
        this._lastCloseSource = closeSource;
    }
    _resetChannelRuntimeState() {
        this.sendMsgCount = 0;
        this.hasSendMsgCount = 0;
        this.receiveMsgCount = 0;
        this.missedHeartBeatCount = 0;
        this._heartBeatElapseSeconds = 0;
        this._lastReceiveElapseSeconds = 0;
        this._nextRpcSequence = 1;
    }
    _enqueueMessage(message, messageType, sequence) {
        if (!this._ensureCanSend(message)) {
            return false;
        }
        if (!this._sendMessagePoolQueue) {
            return false;
        }
        const messageId = NetMessageCMDHandler.getMessageCMDByHandler(message);
        if (messageId == null) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, `Message ${message.constructor.name} has not registered a network command id.`);
                return false;
            }
            throw new FlFrameworkException(`Message ${message.constructor.name} has not registered a network command id.`);
        }
        const request = NetRequestObject.create(message, messageId, messageType, sequence);
        this._sendMessagePoolQueue.enqueue(request);
        this.hasSendMsgCount = this._sendMessagePoolQueue.size;
        return true;
    }
    _ensureCanSend(message) {
        if (!this.socket) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "You must connect socket first.");
                return false;
            }
            throw new FlFrameworkException("You must connect socket first.");
        }
        if (!this.active) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "Channel is not active.");
                return false;
            }
            throw new FlFrameworkException("Channel is not active.");
        }
        if (!message) {
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SendError, "Message object is null.");
                return false;
            }
            throw new FlFrameworkException("Message object is null.");
        }
        return true;
    }
    _allocateRpcSequence() {
        const sequence = this._nextRpcSequence;
        this._nextRpcSequence++;
        if (this._nextRpcSequence <= 0 || this._nextRpcSequence > Number.MAX_SAFE_INTEGER) {
            this._nextRpcSequence = 1;
        }
        return sequence;
    }
    _shouldHandleAsRpcResponse(msg) {
        const sequence = msg.getSequence();
        if (!sequence) {
            return false;
        }
        if (msg.getMessageType() === NetMessageType.Response) {
            return true;
        }
        return msg.getMessageType() === NetMessageType.Unknown;
    }
    _resolveRpcResponseErrorCode(msg) {
        const headerErrorCode = msg.getErrorCode();
        if (headerErrorCode !== 0) {
            return headerErrorCode;
        }
        const responseMessage = this._tryGetResponseMessage(msg.messageData);
        if (responseMessage && typeof responseMessage.errorCode === "number") {
            return responseMessage.errorCode;
        }
        return 0;
    }
    _createRpcResponseError(msg, errorCode) {
        const responseMessage = this._tryGetResponseMessage(msg.messageData);
        const errorMessage = responseMessage?.errorMessage ?? msg.getErrorMessage() ?? null;
        return new NetRpcResponseError(errorCode, msg.getSequence(), msg.messageId, errorMessage, responseMessage);
    }
    _tryGetResponseMessage(data) {
        if (!data || typeof data !== "object") {
            return null;
        }
        const response = data;
        if (typeof response.errorCode !== "number") {
            return null;
        }
        return response;
    }
    _startWaitRequest(sequence, rpcTimeout) {
        if (!sequence) {
            return this._createRejectedRpcRequest(sequence, new FlFrameworkException("rpc sequence parse error."));
        }
        const currentRequest = this._waitRequestMap.get(sequence);
        if (currentRequest) {
            return currentRequest;
        }
        const request = new NetRpcRequest(sequence, rpcTimeout ?? this._rpcTimeout, () => {
            const storedRequest = this._waitRequestMap.get(sequence);
            if (storedRequest === request) {
                this._waitRequestMap.delete(sequence);
            }
        });
        this._waitRequestMap.set(sequence, request);
        return request;
    }
    _createRejectedRpcRequest(sequence, reason) {
        const request = new NetRpcRequest(sequence, 0, () => {
        });
        request.reject(reason);
        return request;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:01:44
 * @LastEditTime: 2025-07-31 14:37:19
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\websocket\web-net-socket.ts
 * @Description:
*/
class WebNetSocket {
    _isConnecting = false;
    _socket;
    _connectTask;
    _address;
    _protocols;
    _isConnected = false;
    _binaryType = "blob";
    _onMessage;
    _onClose;
    _onError;
    _onOpen;
    constructor(address, protocols) {
        this._address = address;
        this._protocols = protocols;
    }
    initHandler(onOpen, onMessage, onClose, onError) {
        this._onOpen = onOpen;
        this._onMessage = onMessage;
        this._onClose = onClose;
        this._onError = onError;
    }
    initBinaryType(binaryType) {
        if (binaryType) {
            this._binaryType = binaryType;
        }
    }
    close() {
        this._isConnecting = false;
        this._finishConnectTask(false);
        if (!this._socket) {
            this._isConnected = false;
            return;
        }
        try {
            this._socket.close();
        }
        finally {
            this._socket.onopen = null;
            this._socket.onmessage = null;
            this._socket.onerror = null;
            this._socket.onclose = null;
            this._socket = null;
            this._isConnected = false;
        }
    }
    shutDown() {
        this._isConnecting = false;
        this._finishConnectTask(false);
        if (!this._socket) {
            this._isConnected = false;
            return;
        }
        this._socket.onopen = null;
        this._socket.onmessage = null;
        this._socket.onerror = null;
        this._socket.onclose = null;
        this._isConnected = false;
    }
    async connectAsync() {
        this._isConnecting = true;
        this._connectTask = FLAsyncTask.create(false);
        this._socket = new WebSocket(this._address, this._protocols);
        this._socket.onopen = this.onOpen.bind(this);
        this._socket.onmessage = this.onMessage.bind(this);
        this._socket.onerror = this.onError.bind(this);
        this._socket.onclose = this.onClose.bind(this);
        this._socket.binaryType = this._binaryType;
        return this._connectTask.task;
    }
    onOpen(ev) {
        this._isConnecting = false;
        this._isConnected = true;
        this._finishConnectTask(true);
        this._onOpen?.(ev);
    }
    onError(ev) {
        this._isConnecting = false;
        this._isConnected = false;
        this._finishConnectTask(false);
        this._onError?.(ev);
    }
    onMessage(ev) {
        this._onMessage?.(ev.data);
    }
    onClose(ev) {
        const wasConnecting = this._isConnecting;
        this._isConnecting = false;
        this._isConnected = false;
        if (wasConnecting) {
            this._finishConnectTask(false);
        }
        if (this._socket) {
            this._socket.onopen = null;
            this._socket.onmessage = null;
            this._socket.onerror = null;
            this._socket.onclose = null;
            this._socket = null;
        }
        this._onClose?.(ev);
    }
    send(data) {
        this._socket?.send(data);
    }
    get isConnected() {
        return this._isConnected;
    }
    _finishConnectTask(result) {
        if (!this._connectTask) {
            return;
        }
        this._connectTask.finish(true, result);
        ReferencePool.release(this._connectTask);
        this._connectTask = null;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:15:23
 * @LastEditTime: 2026-03-24 18:21:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\websocket\websocket-channel.ts
 * @Description: WebSocket 通道实现。
 */
/**
 * WebSocket 网络通道实现。
 * 基于浏览器或运行时提供的 WebSocket 对象完成连接、收发包与关闭处理。
 */
class WebSocketChannel extends NetChannelBase {
    /**
     * 连接到目标 WebSocket 地址。
     * @param address WebSocket 地址。
     * @param protocols 可选子协议。
     * @returns 连接是否成功建立。
     */
    async connect(address, protocols) {
        if (this.isConnecting) {
            return false;
        }
        this.isConnecting = true;
        const canConnect = await super.connect(address, protocols);
        if (!canConnect) {
            this.isConnecting = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }
        this.socket = new WebNetSocket(address, protocols);
        if (!this.socket) {
            const errorMessage = "Initialize network channel failure.";
            this.setState(NetChannelState.Disconnected);
            this.isConnecting = false;
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SocketError, errorMessage);
                return false;
            }
            throw new FlFrameworkException(errorMessage);
        }
        this.socket.initBinaryType(this._networkChannelHelper.binaryType);
        this.socket.initHandler(null, this._onMessage.bind(this), this._onClose.bind(this));
        this._networkChannelHelper.prepareConnect();
        return this._connectAsync();
    }
    /**
     * 执行实际的异步连接流程。
     * @param userData 可选的连接附加数据。
     * @returns 连接是否成功。
     */
    async _connectAsync(userData) {
        try {
            const socket = this.socket;
            const connected = await socket.connectAsync();
            if (!connected) {
                this.isConnecting = false;
                this.setState(NetChannelState.Disconnected);
                if (this.socket) {
                    this.onNetChannelError?.(this, NetworkErrorCodeEnum.ConnectError, "Connect failure.");
                }
                return false;
            }
            return this._onConnected(userData);
        }
        catch (error) {
            this.isConnecting = false;
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.ConnectError, error instanceof Error ? error.message : String(error));
                return false;
            }
            throw error;
        }
    }
    /**
     * 处理连接成功后的状态初始化。
     * @param userData 可选的连接附加数据。
     * @returns 初始化是否成功。
     */
    _onConnected(userData) {
        this.isConnecting = false;
        const socket = this.socket;
        if (!socket || !socket.isConnected) {
            this.active = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }
        this.sendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._sendMessagePoolQueue.clear();
        this._setLastCloseSource(NetChannelCloseSource.None);
        this.setState(NetChannelState.Connected);
        this.onNetChannelConnected?.(this, userData);
        this.active = true;
        return true;
    }
    /**
     * 处理单条发送请求。
     * @param request 待发送请求对象。
     * @returns 是否发送成功。
     */
    _processSendMessage(request) {
        if (this.isClosed) {
            this.active = false;
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.SendError, "net channel is closed");
            return false;
        }
        try {
            const serializeResult = super._processSendMessage(request);
            if (!serializeResult) {
                throw new FlFrameworkException("serialize message error");
            }
            const socket = this.socket;
            const data = this._sendStream.getNetData();
            socket.send(data);
            return serializeResult;
        }
        finally {
            this._sendStream.reset();
        }
    }
    /**
     * 处理底层收到的网络数据。
     * @param data 原始网络数据。
     */
    _onMessage(data) {
        let messageObject = null;
        let enqueued = false;
        try {
            this.receiveMsgCount++;
            let processSuccess = this._networkChannelHelper.deserializeMessageHeader(data);
            if (processSuccess) {
                if (this.messageReceiveHeaderHandler) {
                    data = this.messageReceiveHeaderHandler.bodyData;
                    if (!this.messageReceiveHeaderHandler.errorCode && this.messageReceiveHeaderHandler.isCompressed && this.messageDecompressHandler) {
                        data = this.messageDecompressHandler.handler(data);
                    }
                }
                messageObject = NetResponseObject.create();
                let cmd = 0;
                if (this.messageReceiveHeaderHandler) {
                    cmd = this.messageReceiveHeaderHandler.id;
                    messageObject.setSequence(this.messageReceiveHeaderHandler.sequence);
                    messageObject.setRpcCallId(this.messageReceiveHeaderHandler.rpcCallId);
                    messageObject.setMessageType(this.messageReceiveHeaderHandler.messageType);
                    messageObject.setErrorCode(this.messageReceiveHeaderHandler.errorCode);
                    messageObject.setErrorMessage(this.messageReceiveHeaderHandler.errorMessage);
                }
                messageObject.messageId = cmd;
                if (!messageObject.getErrorCode()) {
                    processSuccess = this._networkChannelHelper.deserializeMessageBody(data, messageObject);
                    if (!processSuccess) {
                        this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message body is invalid.");
                        ReferencePool.release(messageObject);
                        return;
                    }
                }
                this._executionMessageLinkedList.addLast(messageObject);
                enqueued = true;
            }
            else {
                this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message header is invalid.");
            }
        }
        catch {
            if (messageObject && !enqueued) {
                ReferencePool.release(messageObject);
            }
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message body is invalid.");
        }
    }
    /**
     * 处理底层 WebSocket 关闭事件。
     * @param ev 关闭事件对象。
     */
    _onClose(ev) {
        const wasConnecting = this.isConnecting;
        const wasActive = this.active;
        const closeReason = ev?.reason || (wasConnecting ? "Connection closed before connect completed." : "Network channel closed.");
        const closeErrorCode = wasConnecting ? NetworkErrorCodeEnum.ConnectClosed : NetworkErrorCodeEnum.ChannelClosed;
        this.isConnecting = false;
        this.active = false;
        this._setLastCloseSource(NetChannelCloseSource.Remote);
        this.setState(NetChannelState.Disconnected);
        this._resetChannelRuntimeState();
        this._clearWaitRequests();
        this._releasePendingSendRequests();
        this._releasePendingReceiveMessages();
        this.socket = null;
        if (wasConnecting) {
            this.onNetChannelError?.(this, closeErrorCode, closeReason);
        }
        else if (wasActive) {
            this.onNetChannelError?.(this, closeErrorCode, closeReason);
        }
        this.onNetChannelClosed?.(this);
    }
    /**
     * 获取通道是否已关闭。
     */
    get isClosed() {
        return !this.socket || !this.socket.isConnected;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-07-17 10:52:55
 * @LastEditTime: 2025-07-31 14:24:04
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\network-module.ts
 * @Description: 网络模块实现。
 */
class NetworkModule extends FLFrameworkModule {
    _channelMap = new Map();
    _pendingReconnectMap = new Map();
    _channelErrorMap = new Map();
    _reconnectGenerationMap = new Map();
    _networkConnectedEventHandler;
    _networkClosedEventHandler;
    _networkMissHeartBeatEventHandler;
    _networkErrorEventHandler;
    _reconnectPolicy = null;
    get channelCount() {
        return this._channelMap.size;
    }
    get reconnectPolicy() {
        return this._reconnectPolicy;
    }
    set reconnectPolicy(value) {
        this._reconnectPolicy = value;
        if (!value) {
            this._pendingReconnectMap.clear();
        }
    }
    constructor() {
        super();
        this._networkConnectedEventHandler = new FCEventHandler();
        this._networkClosedEventHandler = new FCEventHandler();
        this._networkMissHeartBeatEventHandler = new FCEventHandler();
        this._networkErrorEventHandler = new FCEventHandler();
    }
    networkConnectedEvent = {
        add: (value) => {
            this._networkConnectedEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkConnectedEventHandler.unsubscribe(value);
        }
    };
    networkClosedEvent = {
        add: (value) => {
            this._networkClosedEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkClosedEventHandler.unsubscribe(value);
        }
    };
    networkMissHeartBeatEvent = {
        add: (value) => {
            this._networkMissHeartBeatEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkMissHeartBeatEventHandler.unsubscribe(value);
        }
    };
    networkErrorEvent = {
        add: (value) => {
            this._networkErrorEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkErrorEventHandler.unsubscribe(value);
        }
    };
    update(elapseSeconds, realElapseSec) {
        this._channelMap.forEach(channel => {
            channel.update(elapseSeconds, realElapseSec);
        });
        this._updateReconnects(realElapseSec);
    }
    destroy() {
        this.shutdown();
    }
    shutdown() {
        this._channelMap.forEach(channel => {
            channel.onNetChannelConnected = null;
            channel.onNetChannelClosed = null;
            channel.onNetChannelMissedHeartBeat = null;
            channel.onNetChannelError = null;
            channel.destroy(true);
        });
        this._channelMap.clear();
        this._pendingReconnectMap.clear();
        this._channelErrorMap.clear();
        this._reconnectGenerationMap.clear();
        this._networkConnectedEventHandler.clear();
        this._networkClosedEventHandler.clear();
        this._networkMissHeartBeatEventHandler.clear();
        this._networkErrorEventHandler.clear();
    }
    hasNetChannel(channelId) {
        return this._channelMap.has(channelId);
    }
    getNetChannel(channelId) {
        const channel = this._channelMap.get(channelId);
        if (!channel) {
            throw new FlFrameworkException(`NetChannel ${channelId} does not exist.`);
        }
        return channel;
    }
    getNetChannelState(channelId) {
        return this._channelMap.get(channelId)?.state ?? null;
    }
    getNetChannelsByState(state, outList) {
        outList = outList || [];
        outList.length = 0;
        for (const channel of this._channelMap.values()) {
            if (channel.state === state) {
                outList.push(channel);
            }
        }
        return outList;
    }
    getAllNetChannel(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._channelMap.values());
        return outList;
    }
    destroyNetChannel(channelId) {
        if (channelId == null) {
            return false;
        }
        const channel = this._channelMap.get(channelId);
        if (channel) {
            channel.onNetChannelConnected = null;
            channel.onNetChannelClosed = null;
            channel.onNetChannelMissedHeartBeat = null;
            channel.onNetChannelError = null;
            channel.destroy(true);
        }
        this._pendingReconnectMap.delete(channelId);
        this._channelErrorMap.delete(channelId);
        this._reconnectGenerationMap.delete(channelId);
        return this._channelMap.delete(channelId);
    }
    createNetChannel(channelId, networkChannelHelper, rpcTimeout) {
        if (channelId == null) {
            throw new FlFrameworkException("channelId can not be null.");
        }
        if (!networkChannelHelper) {
            throw new FlFrameworkException("networkChannelHelper can not be null.");
        }
        if (this.hasNetChannel(channelId)) {
            throw new FlFrameworkException(`NetChannel ${channelId} already exists.`);
        }
        let channel = this.createNetChannelInstance(channelId, networkChannelHelper, rpcTimeout);
        channel.onNetChannelConnected = this._onNetChannelConnected.bind(this);
        channel.onNetChannelClosed = this._onNetChannelClosed.bind(this);
        channel.onNetChannelMissedHeartBeat = this._onNetChannelMissedHeartBeat.bind(this);
        channel.onNetChannelError = this._onNetChannelError.bind(this);
        this._channelMap.set(channelId, channel);
        return channel;
    }
    cancelReconnect(channelId) {
        const channel = this._channelMap.get(channelId);
        const hasPendingReconnect = this._pendingReconnectMap.delete(channelId);
        const nextGeneration = (this._reconnectGenerationMap.get(channelId) ?? 0) + 1;
        this._reconnectGenerationMap.set(channelId, nextGeneration);
        if (channel?.isConnecting) {
            channel.close();
            return true;
        }
        return hasPendingReconnect;
    }
    /**
     * 创建底层网络通道实例。
     * 子类可覆写该方法，用于在测试或特定运行时注入自定义通道。
     * @param channelId 通道编号。
     * @param networkChannelHelper 通道辅助器。
     * @param rpcTimeout RPC 超时时间。
     * @returns 网络通道实例。
     */
    createNetChannelInstance(channelId, networkChannelHelper, rpcTimeout) {
        return new WebSocketChannel(channelId, networkChannelHelper, rpcTimeout);
    }
    _onNetChannelConnected(channel) {
        this._pendingReconnectMap.delete(channel.channelId);
        this._channelErrorMap.delete(channel.channelId);
        const eventArgs = NetworkConnectedEventArgs.create(channel);
        this._networkConnectedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _onNetChannelClosed(channel) {
        this._scheduleReconnect(channel);
        const eventArgs = NetworkClosedEventArgs.create(channel);
        this._networkClosedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _onNetChannelMissedHeartBeat(channel, missCount) {
        const eventArgs = NetworkMissHeartBeatEventArgs.create(channel, missCount);
        this._networkMissHeartBeatEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _onNetChannelError(channel, errorCode, errorMsg) {
        this._channelErrorMap.set(channel.channelId, {
            errorCode,
            errorMsg: errorMsg ?? null
        });
        const eventArgs = NetworkErrorEventArgs.create(channel, errorCode, errorMsg);
        this._networkErrorEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _updateReconnects(realElapseSec) {
        if (!this._reconnectPolicy || this._pendingReconnectMap.size <= 0) {
            return;
        }
        for (const [channelId, record] of Array.from(this._pendingReconnectMap.entries())) {
            if (record.isConnecting) {
                continue;
            }
            record.remainingDelaySeconds -= realElapseSec;
            if (record.remainingDelaySeconds > 0) {
                continue;
            }
            void this._tryReconnect(channelId, record);
        }
    }
    async _tryReconnect(channelId, record) {
        const channel = this._channelMap.get(channelId);
        if (!channel) {
            this._pendingReconnectMap.delete(channelId);
            return;
        }
        if (!channel.lastConnectAddress) {
            this._pendingReconnectMap.delete(channelId);
            return;
        }
        record.isConnecting = true;
        try {
            const result = await channel.connect(channel.lastConnectAddress, channel.lastConnectProtocols ?? undefined);
            const currentRecord = this._pendingReconnectMap.get(channelId);
            if (currentRecord !== record || currentRecord?.generation !== record.generation) {
                if (result) {
                    channel.close();
                }
                return;
            }
            if (result) {
                return;
            }
            currentRecord.isConnecting = false;
            this._scheduleReconnect(channel, currentRecord.attempt + 1);
        }
        catch (error) {
            const currentRecord = this._pendingReconnectMap.get(channelId);
            if (currentRecord !== record) {
                return;
            }
            currentRecord.isConnecting = false;
            this._channelErrorMap.set(channelId, {
                errorCode: NetworkErrorCodeEnum.ConnectError,
                errorMsg: error instanceof Error ? error.message : String(error)
            });
            this._scheduleReconnect(channel, currentRecord.attempt + 1);
        }
    }
    _scheduleReconnect(channel, attempt) {
        if (!this._reconnectPolicy) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }
        if (channel.lastCloseSource === NetChannelCloseSource.Manual) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }
        if (!channel.lastConnectAddress) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }
        const nextAttempt = Math.max(1, attempt ?? (this._pendingReconnectMap.get(channel.channelId)?.attempt ?? 0) + 1);
        const context = this._createReconnectContext(channel, nextAttempt);
        if (!this._reconnectPolicy.shouldReconnect(context)) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }
        const delay = Math.max(0, this._reconnectPolicy.getReconnectDelaySeconds(context) || 0);
        this._pendingReconnectMap.set(channel.channelId, {
            attempt: nextAttempt,
            generation: this._reconnectGenerationMap.get(channel.channelId) ?? 0,
            isConnecting: false,
            remainingDelaySeconds: delay
        });
    }
    _createReconnectContext(channel, attempt) {
        const lastError = this._channelErrorMap.get(channel.channelId);
        return {
            address: channel.lastConnectAddress,
            attempt,
            channel,
            channelId: channel.channelId,
            closeSource: channel.lastCloseSource,
            lastErrorCode: lastError?.errorCode ?? null,
            lastErrorMessage: lastError?.errorMsg ?? null,
            protocols: channel.lastConnectProtocols
        };
    }
}

function message(key) {
    return function (target, propertyKey, descriptor) {
        const func = descriptor.value;
        if (typeof func !== "function") {
            throw new FlFrameworkException(`message decorator can only be applied to methods, but ${propertyKey} is not a function.`);
        }
        NetMessageHandler.addMessageHandler(key, target, func);
    };
}
/**
 * 网络监听装饰器，只有添加过此类的装饰器才可以在方法前使用message装饰器
 * @returns
*/
function handler(target) {
    NetMessageHandler.addHandler(target);
    // return (target: Object) => {
    // }
}
/**
 * 网络消息号装饰器
 * @param cmd
 * @returns
 */
function cmd(cmd) {
    return function (target) {
        NetMessageCMDHandler.addMessageCMDHandler(cmd, target);
    };
}

var netDecorator = /*#__PURE__*/Object.freeze({
    __proto__: null,
    cmd: cmd,
    handler: handler,
    message: message
});

var index$7 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    get AddressFamily () { return AddressFamily; },
    BaseMessageReceiveBodyHandler: BaseMessageReceiveBodyHandler,
    BaseMessageReceiveHeaderHandler: BaseMessageReceiveHeaderHandler,
    BaseMessageSendHandler: BaseMessageSendHandler,
    IMessage: IMessage,
    get NetChannelCloseSource () { return NetChannelCloseSource; },
    get NetChannelState () { return NetChannelState; },
    NetMessageCMDHandler: NetMessageCMDHandler,
    NetMessageHandler: NetMessageHandler,
    get NetMessageType () { return NetMessageType; },
    NetRequestObject: NetRequestObject,
    NetResponseObject: NetResponseObject,
    NetRpcRequest: NetRpcRequest,
    NetRpcResponseError: NetRpcResponseError,
    NetSendStream: NetSendStream,
    NetworkClosedEventArgs: NetworkClosedEventArgs,
    NetworkConnectedEventArgs: NetworkConnectedEventArgs,
    get NetworkErrorCodeEnum () { return NetworkErrorCodeEnum; },
    NetworkErrorEventArgs: NetworkErrorEventArgs,
    NetworkMissHeartBeatEventArgs: NetworkMissHeartBeatEventArgs,
    NetworkModule: NetworkModule,
    adapter: index$b,
    cmd: cmd,
    event: index$8,
    handler: index$c,
    helper: index$a,
    message: message,
    netDecorator: netDecorator,
    protobuf: index$9,
    resolveNetMessageSequence: resolveNetMessageSequence,
    resolveNetMessageType: resolveNetMessageType
});

class LocalizationLanguageChangedEventArgs extends FlFrameworkEventArgs {
    _previousLanguage = 0 /* LanguageType.Unspecified */;
    _currentLanguage = 0 /* LanguageType.Unspecified */;
    get previousLanguage() {
        return this._previousLanguage;
    }
    get currentLanguage() {
        return this._currentLanguage;
    }
    static create(previousLanguage, currentLanguage) {
        const eventArgs = ReferencePool.acquire(LocalizationLanguageChangedEventArgs);
        eventArgs._previousLanguage = previousLanguage;
        eventArgs._currentLanguage = currentLanguage;
        return eventArgs;
    }
    clear() {
        this._previousLanguage = 0 /* LanguageType.Unspecified */;
        this._currentLanguage = 0 /* LanguageType.Unspecified */;
    }
}

class LocalizationModule extends FLFrameworkModule {
    _textMap = new Map();
    _languageChangedEventHandler = new FCEventHandler();
    _helper = null;
    _source = null;
    _storage = null;
    _language = 0 /* LanguageType.Unspecified */;
    _fallbackLanguage = 14 /* LanguageType.English */;
    languageChangedEvent = {
        add: (value) => {
            this._languageChangedEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._languageChangedEventHandler.unsubscribe(value);
        }
    };
    get language() {
        return this._language;
    }
    get fallbackLanguage() {
        return this._fallbackLanguage;
    }
    update(elapseSeconds, realElapseSec) {
    }
    destroy() {
        this._textMap.clear();
        this._languageChangedEventHandler.clear();
        this._helper = null;
        this._source = null;
        this._storage = null;
        this._language = 0 /* LanguageType.Unspecified */;
        this._fallbackLanguage = 14 /* LanguageType.English */;
    }
    setLocalizationHelper(helper) {
        this._helper = helper;
        if (this._language === 0 /* LanguageType.Unspecified */) {
            this.useSystemLanguage(this._fallbackLanguage);
        }
    }
    setLocalizationSource(source) {
        this._source = source;
    }
    setLocalizationStorage(storage) {
        this._storage = storage;
    }
    useSystemLanguage(defaultLanguage) {
        const previousLanguage = this._language;
        const systemLanguage = this._helper?.systemLanguageType ?? 0 /* LanguageType.Unspecified */;
        if (systemLanguage !== 0 /* LanguageType.Unspecified */) {
            this._language = systemLanguage;
        }
        else if (defaultLanguage !== undefined) {
            this._language = defaultLanguage;
        }
        else if (this._language === 0 /* LanguageType.Unspecified */) {
            this._language = this._fallbackLanguage;
        }
        this.emitLanguageChanged(previousLanguage, this._language);
        return this._language;
    }
    setLanguage(language) {
        if (language === 0 /* LanguageType.Unspecified */) {
            this.useSystemLanguage(this._fallbackLanguage);
            return;
        }
        this.ensureLanguage(language);
        const previousLanguage = this._language;
        this._language = language;
        this.emitLanguageChanged(previousLanguage, this._language);
    }
    setFallbackLanguage(language) {
        this.ensureLanguage(language);
        const previousLanguage = this._language;
        this._fallbackLanguage = language;
        if (this._language === 0 /* LanguageType.Unspecified */) {
            this._language = language;
        }
        this.emitLanguageChanged(previousLanguage, this._language);
    }
    hasText(key, language) {
        this.ensureKey(key);
        const resolvedLanguage = this.resolveLanguage(language);
        return this.findText(key, resolvedLanguage) != null;
    }
    getText(key, language, defaultValue) {
        this.ensureKey(key);
        const resolvedLanguage = this.resolveLanguage(language);
        const text = this.findText(key, resolvedLanguage);
        if (text != null) {
            return text;
        }
        return defaultValue ?? key;
    }
    format(key, args, language, defaultValue) {
        const text = this.getText(key, language, defaultValue);
        return this.formatText(text, args);
    }
    setText(language, key, value) {
        this.ensureLanguage(language);
        this.ensureKey(key);
        this.getOrCreateTextMap(language).set(key, value ?? "");
    }
    addTexts(language, texts, replace = false) {
        this.ensureLanguage(language);
        if (!texts) {
            throw new FlFrameworkException("Localization texts are invalid.");
        }
        const textMap = replace ? new Map() : this.getOrCreateTextMap(language);
        for (const [key, value] of Object.entries(texts)) {
            if (!key) {
                continue;
            }
            textMap.set(key, value ?? "");
        }
        if (replace) {
            this._textMap.set(language, textMap);
        }
    }
    removeText(language, key) {
        this.ensureLanguage(language);
        this.ensureKey(key);
        return this._textMap.get(language)?.delete(key) ?? false;
    }
    clearTexts(language) {
        if (language === undefined) {
            this._textMap.clear();
            return;
        }
        this.ensureLanguage(language);
        this._textMap.delete(language);
    }
    async loadTextsAsync(language, replace = false) {
        if (!this._source) {
            throw new FlFrameworkException("Localization source is invalid.");
        }
        const resolvedLanguage = this.resolveLanguage(language);
        const texts = await Promise.resolve(this._source.loadTexts(resolvedLanguage));
        if (texts != null && !this.isLocalizationTextMap(texts)) {
            throw new FlFrameworkException("Localization texts must be a plain object map.");
        }
        const normalizedTexts = texts ?? {};
        this.addTexts(resolvedLanguage, normalizedTexts, replace);
        return normalizedTexts;
    }
    reloadCurrentLanguageTextsAsync(replace = true) {
        return this.loadTextsAsync(this._language, replace);
    }
    async restoreLanguageAsync(defaultLanguage) {
        const storedLanguage = await Promise.resolve(this._storage?.loadLanguage() ?? null);
        if (storedLanguage != null && this.isLanguageValue(storedLanguage) && storedLanguage !== 0 /* LanguageType.Unspecified */) {
            this.setLanguage(storedLanguage);
            return this._language;
        }
        this.useSystemLanguage(defaultLanguage ?? this._fallbackLanguage);
        return this._language;
    }
    async persistLanguageAsync() {
        if (!this._storage || this._language === 0 /* LanguageType.Unspecified */) {
            return;
        }
        await Promise.resolve(this._storage.saveLanguage(this._language));
    }
    resolveLanguage(language) {
        if (language !== undefined && language !== 0 /* LanguageType.Unspecified */) {
            return language;
        }
        if (this._language !== 0 /* LanguageType.Unspecified */) {
            return this._language;
        }
        return this.useSystemLanguage(this._fallbackLanguage);
    }
    findText(key, language) {
        const currentText = this._textMap.get(language)?.get(key);
        if (currentText != null) {
            return currentText;
        }
        if (language !== this._fallbackLanguage) {
            const fallbackText = this._textMap.get(this._fallbackLanguage)?.get(key);
            if (fallbackText != null) {
                return fallbackText;
            }
        }
        return null;
    }
    getOrCreateTextMap(language) {
        let textMap = this._textMap.get(language);
        if (!textMap) {
            textMap = new Map();
            this._textMap.set(language, textMap);
        }
        return textMap;
    }
    formatText(text, args) {
        if (!args) {
            return text;
        }
        if (Array.isArray(args)) {
            return text.replace(/\{(\d+)\}/g, (match, index) => {
                const argIndex = Number(index);
                return argIndex < args.length ? String(args[argIndex] ?? "") : match;
            });
        }
        return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
            return Object.prototype.hasOwnProperty.call(args, key) ? String(args[key] ?? "") : match;
        });
    }
    ensureLanguage(language) {
        if (!this.isLanguageValue(language) || language === 0 /* LanguageType.Unspecified */) {
            throw new FlFrameworkException("Language type is invalid.");
        }
    }
    ensureKey(key) {
        if (!key) {
            throw new FlFrameworkException("Localization key is invalid.");
        }
    }
    emitLanguageChanged(previousLanguage, currentLanguage) {
        if (previousLanguage === currentLanguage || this._languageChangedEventHandler.isEmpty) {
            return;
        }
        const eventArgs = LocalizationLanguageChangedEventArgs.create(previousLanguage, currentLanguage);
        this._languageChangedEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    isLanguageValue(language) {
        return Number.isInteger(language) && language >= 0 /* LanguageType.Unspecified */ && language <= 50 /* LanguageType.Vietnamese */;
    }
    isLocalizationTextMap(texts) {
        if (typeof texts !== "object" || texts == null || Array.isArray(texts)) {
            return false;
        }
        return Object.values(texts).every((value) => value == null || typeof value === "string");
    }
}

var index$6 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    LocalizationLanguageChangedEventArgs: LocalizationLanguageChangedEventArgs
});

class JsonLocalizationSource {
    _registry;
    _languageKeyResolver;
    constructor(registry, options) {
        if (!registry) {
            throw new FlFrameworkException("Localization json registry is invalid.");
        }
        this._registry = registry;
        this._languageKeyResolver = options?.languageKeyResolver ?? ((language) => String(language));
    }
    loadTexts(language) {
        const languageKey = this._languageKeyResolver(language);
        const texts = this._registry[languageKey] ?? null;
        if (texts != null && (typeof texts !== "object" || Array.isArray(texts))) {
            throw new FlFrameworkException("Localization json texts are invalid.");
        }
        return texts;
    }
}

class RemoteLocalizationSource {
    _urlBuilder;
    _transform;
    _requestInit;
    _fetcher;
    constructor(options) {
        if (!options?.urlBuilder) {
            throw new FlFrameworkException("Localization remote urlBuilder is invalid.");
        }
        this._urlBuilder = options.urlBuilder;
        this._transform = options.transform ?? ((data) => data);
        this._requestInit = options.requestInit;
        this._fetcher = options.fetcher ?? this.resolveDefaultFetcher();
    }
    async loadTexts(language) {
        const url = this._urlBuilder(language);
        const response = await this._fetcher(url, this._requestInit);
        if (!response.ok) {
            throw new FlFrameworkException(`Localization request failed: ${response.status} ${response.statusText}`);
        }
        const data = await response.json();
        const texts = this._transform(data, language) ?? null;
        if (texts != null && (typeof texts !== "object" || Array.isArray(texts))) {
            throw new FlFrameworkException("Localization remote texts are invalid.");
        }
        return texts;
    }
    resolveDefaultFetcher() {
        if (typeof fetch !== "function") {
            throw new FlFrameworkException("Localization fetcher is invalid.");
        }
        return fetch;
    }
}

var index$5 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    JsonLocalizationSource: JsonLocalizationSource,
    RemoteLocalizationSource: RemoteLocalizationSource
});

class BrowserLocalizationStorage {
    _storageKey;
    constructor(_storageKey = "fl-framework.language") {
        this._storageKey = _storageKey;
    }
    loadLanguage() {
        if (typeof localStorage === "undefined") {
            return null;
        }
        const rawValue = localStorage.getItem(this._storageKey);
        if (rawValue == null || rawValue === "") {
            return null;
        }
        const language = Number(rawValue);
        if (Number.isNaN(language)) {
            return null;
        }
        if (language < 0 /* LanguageType.Unspecified */ || language > 50 /* LanguageType.Vietnamese */) {
            return null;
        }
        return language;
    }
    saveLanguage(language) {
        if (typeof localStorage === "undefined") {
            return;
        }
        localStorage.setItem(this._storageKey, String(language));
    }
}

var index$4 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BrowserLocalizationStorage: BrowserLocalizationStorage
});

/**
 * 本地化模块公共导出。
 * 包含语言枚举、本地化模块、事件参数以及数据源和存储扩展点。
 */

var index$3 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BrowserLocalizationStorage: BrowserLocalizationStorage,
    JsonLocalizationSource: JsonLocalizationSource,
    LocalizationLanguageChangedEventArgs: LocalizationLanguageChangedEventArgs,
    LocalizationModule: LocalizationModule,
    RemoteLocalizationSource: RemoteLocalizationSource,
    event: index$6,
    sources: index$5,
    storage: index$4
});

/*
 * @Author: Feeling
 * @Date: 2025-05-14 14:42:09
 * @LastEditTime: 2025-05-15 15:24:17
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\helper\fl-zip.ts
 * @Description:
 */
class FLZip {
    static _zipHelper = null;
    static setZipHelper(zipHelper) {
        this._zipHelper = zipHelper;
    }
    /**
     * 解压文件
     * @param buffer 文件二进制流
     * @param onProgress 文件解压进度处理函数
     * @param dataType 解压的数据类型
     * @param unzipFiles 解压的文件列表
     */
    static unzip(buffer, dataType, onProgress, unzipFiles) {
        if (!this._zipHelper) {
            throw new FlFrameworkException("FLZip helper is invalid.");
        }
        return this._zipHelper.unzip(buffer, dataType, onProgress, unzipFiles);
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-05-14 14:20:18
 * @LastEditTime: 2025-05-14 14:43:50
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\helper\index.ts
 * @Description:
*/

var index$2 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLZip: FLZip
});

var NODE_ENV = "production";
function die(error) {
    for (var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
        args[_key - 1] = arguments[_key];
    }
    throw new Error(typeof error === "number" ? "[MobX] minified error nr: " + error + (args.length ? " " + args.map(String).join(",") : "") + ". Find the full error at: https://github.com/mobxjs/mobx/blob/main/packages/mobx/src/errors.ts" : "[MobX] " + error);
}
var mockGlobal = {};
function getGlobal() {
    if (typeof globalThis !== "undefined") {
        return globalThis;
    }
    if (typeof window !== "undefined") {
        return window;
    }
    if (typeof global !== "undefined") {
        return global;
    }
    if (typeof self !== "undefined") {
        return self;
    }
    return mockGlobal;
}
// We shorten anything used > 5 times
var assign = Object.assign;
var getDescriptor = Object.getOwnPropertyDescriptor;
var defineProperty = Object.defineProperty;
var objectPrototype = Object.prototype;
var EMPTY_ARRAY = [];
Object.freeze(EMPTY_ARRAY);
var EMPTY_OBJECT = {};
Object.freeze(EMPTY_OBJECT);
var hasProxy = typeof Proxy !== "undefined";
var plainObjectString = /*#__PURE__*/ Object.toString();
function assertProxies() {
    if (!hasProxy) {
        die("Proxy not available");
    }
}
/**
 * Makes sure that the provided function is invoked at most once.
 */
function once(func) {
    var invoked = false;
    return function () {
        if (invoked) {
            return;
        }
        invoked = true;
        return func.apply(this, arguments);
    };
}
var noop = function noop() { };
function isFunction(fn) {
    return typeof fn === "function";
}
function isStringish(value) {
    var t = typeof value;
    switch (t) {
        case "string":
        case "symbol":
        case "number":
            return true;
    }
    return false;
}
function isObject(value) {
    return value !== null && typeof value === "object";
}
function isPlainObject(value) {
    if (!isObject(value)) {
        return false;
    }
    var proto = Object.getPrototypeOf(value);
    if (proto == null) {
        return true;
    }
    var protoConstructor = Object.hasOwnProperty.call(proto, "constructor") && proto.constructor;
    return typeof protoConstructor === "function" && protoConstructor.toString() === plainObjectString;
}
// https://stackoverflow.com/a/37865170
function isGenerator(obj) {
    var constructor = obj == null ? void 0 : obj.constructor;
    if (!constructor) {
        return false;
    }
    if ("GeneratorFunction" === constructor.name || "GeneratorFunction" === constructor.displayName) {
        return true;
    }
    return false;
}
function addHiddenProp(object, propName, value) {
    defineProperty(object, propName, {
        enumerable: false,
        writable: true,
        configurable: true,
        value: value
    });
}
function addHiddenFinalProp(object, propName, value) {
    defineProperty(object, propName, {
        enumerable: false,
        writable: false,
        configurable: true,
        value: value
    });
}
function createInstanceofPredicate(name, theClass) {
    var propName = "isMobX" + name;
    theClass.prototype[propName] = true;
    return function (x) {
        return isObject(x) && x[propName] === true;
    };
}
/**
 * Yields true for both native and observable Map, even across different windows.
 */
function isES6Map(thing) {
    return thing != null && Object.prototype.toString.call(thing) === "[object Map]";
}
/**
 * Makes sure a Map is an instance of non-inherited native or observable Map.
 */
function isPlainES6Map(thing) {
    var mapProto = Object.getPrototypeOf(thing);
    var objectProto = Object.getPrototypeOf(mapProto);
    var nullProto = Object.getPrototypeOf(objectProto);
    return nullProto === null;
}
/**
 * Yields true for both native and observable Set, even across different windows.
 */
function isES6Set(thing) {
    return thing != null && Object.prototype.toString.call(thing) === "[object Set]";
}
var hasGetOwnPropertySymbols = typeof Object.getOwnPropertySymbols !== "undefined";
/**
 * Returns the following: own enumerable keys and symbols.
 */
function getPlainObjectKeys(object) {
    var keys = Object.keys(object);
    // Not supported in IE, so there are not going to be symbol props anyway...
    if (!hasGetOwnPropertySymbols) {
        return keys;
    }
    var symbols = Object.getOwnPropertySymbols(object);
    if (!symbols.length) {
        return keys;
    }
    return [].concat(keys, symbols.filter(function (s) {
        return objectPrototype.propertyIsEnumerable.call(object, s);
    }));
}
// From Immer utils
// Returns all own keys, including non-enumerable and symbolic
var ownKeys = typeof Reflect !== "undefined" && Reflect.ownKeys ? Reflect.ownKeys : hasGetOwnPropertySymbols ? function (obj) {
    return Object.getOwnPropertyNames(obj).concat(Object.getOwnPropertySymbols(obj));
} : /* istanbul ignore next */ Object.getOwnPropertyNames;
function toPrimitive(value) {
    return value === null ? null : typeof value === "object" ? "" + value : value;
}
function hasProp(target, prop) {
    return objectPrototype.hasOwnProperty.call(target, prop);
}
// From Immer utils
var getOwnPropertyDescriptors = Object.getOwnPropertyDescriptors || function getOwnPropertyDescriptors(target) {
    // Polyfill needed for Hermes and IE, see https://github.com/facebook/hermes/issues/274
    var res = {};
    // Note: without polyfill for ownKeys, symbols won't be picked up
    ownKeys(target).forEach(function (key) {
        res[key] = getDescriptor(target, key);
    });
    return res;
};
function getFlag(flags, mask) {
    return !!(flags & mask);
}
function setFlag(flags, mask, newValue) {
    if (newValue) {
        flags |= mask;
    }
    else {
        flags &= ~mask;
    }
    return flags;
}
function _arrayLikeToArray(r, a) {
    (null == a || a > r.length) && (a = r.length);
    for (var e = 0, n = Array(a); e < a; e++)
        n[e] = r[e];
    return n;
}
function _defineProperties(e, r) {
    for (var t = 0; t < r.length; t++) {
        var o = r[t];
        o.enumerable = o.enumerable || false, o.configurable = true, "value" in o && (o.writable = true), Object.defineProperty(e, _toPropertyKey(o.key), o);
    }
}
function _createClass(e, r, t) {
    return r && _defineProperties(e.prototype, r), Object.defineProperty(e, "prototype", {
        writable: false
    }), e;
}
function _createForOfIteratorHelperLoose(r, e) {
    var t = "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
    if (t)
        return (t = t.call(r)).next.bind(t);
    if (Array.isArray(r) || (t = _unsupportedIterableToArray(r)) || e) {
        t && (r = t);
        var o = 0;
        return function () {
            return o >= r.length ? {
                done: true
            } : {
                done: false,
                value: r[o++]
            };
        };
    }
    throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _extends() {
    return _extends = Object.assign ? Object.assign.bind() : function (n) {
        for (var e = 1; e < arguments.length; e++) {
            var t = arguments[e];
            for (var r in t)
                ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]);
        }
        return n;
    }, _extends.apply(null, arguments);
}
function _inheritsLoose(t, o) {
    t.prototype = Object.create(o.prototype), t.prototype.constructor = t, _setPrototypeOf(t, o);
}
function _setPrototypeOf(t, e) {
    return _setPrototypeOf = Object.setPrototypeOf ? Object.setPrototypeOf.bind() : function (t, e) {
        return t.__proto__ = e, t;
    }, _setPrototypeOf(t, e);
}
function _toPrimitive(t, r) {
    if ("object" != typeof t || !t)
        return t;
    var e = t[Symbol.toPrimitive];
    if (void 0 !== e) {
        var i = e.call(t, r);
        if ("object" != typeof i)
            return i;
        throw new TypeError("@@toPrimitive must return a primitive value.");
    }
    return (String )(t);
}
function _toPropertyKey(t) {
    var i = _toPrimitive(t, "string");
    return "symbol" == typeof i ? i : i + "";
}
function _unsupportedIterableToArray(r, a) {
    if (r) {
        if ("string" == typeof r)
            return _arrayLikeToArray(r, a);
        var t = {}.toString.call(r).slice(8, -1);
        return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
    }
}
var storedAnnotationsSymbol = /*#__PURE__*/ Symbol("mobx-stored-annotations");
/**
 * Creates a function that acts as
 * - decorator
 * - annotation object
 */
function createDecoratorAnnotation(annotation) {
    function decorator(target, property) {
        if (is20223Decorator(property)) {
            return annotation.decorate_20223_(target, property);
        }
        else {
            storeAnnotation(target, property, annotation);
        }
    }
    return Object.assign(decorator, annotation);
}
/**
 * Stores annotation to prototype,
 * so it can be inspected later by `makeObservable` called from constructor
 */
function storeAnnotation(prototype, key, annotation) {
    if (!hasProp(prototype, storedAnnotationsSymbol)) {
        addHiddenProp(prototype, storedAnnotationsSymbol, _extends({}, prototype[storedAnnotationsSymbol]));
    }
    // Ignore override
    if (!isOverride(annotation)) {
        prototype[storedAnnotationsSymbol][key] = annotation;
    }
}
/**
 * Collects annotations from prototypes and stores them on target (instance)
 */
function collectStoredAnnotations(target) {
    if (!hasProp(target, storedAnnotationsSymbol)) {
        // if (__DEV__ && !target[storedAnnotationsSymbol]) {
        //     die(
        //         `No annotations were passed to makeObservable, but no decorated members have been found either`
        //     )
        // }
        // We need a copy as we will remove annotation from the list once it's applied.
        addHiddenProp(target, storedAnnotationsSymbol, _extends({}, target[storedAnnotationsSymbol]));
    }
    return target[storedAnnotationsSymbol];
}
function is20223Decorator(context) {
    return typeof context == "object" && typeof context["kind"] == "string";
}
var $mobx = /*#__PURE__*/ Symbol("mobx administration");
var Atom = /*#__PURE__*/ function () {
    /**
     * Create a new atom. For debugging purposes it is recommended to give it a name.
     * The onBecomeObserved and onBecomeUnobserved callbacks can be used for resource management.
     */
    function Atom(name_) {
        if (name_ === void 0) {
            name_ = "Atom";
        }
        this.name_ = void 0;
        this.flags_ = 0;
        this.observers_ = new Set();
        this.lastAccessedBy_ = 0;
        this.lowestObserverState_ = IDerivationState_.NOT_TRACKING_;
        // onBecomeObservedListeners
        this.onBOL = void 0;
        // onBecomeUnobservedListeners
        this.onBUOL = void 0;
        this.name_ = name_;
    }
    // for effective unobserving. BaseAtom has true, for extra optimization, so its onBecomeUnobserved never gets called, because it's not needed
    var _proto = Atom.prototype;
    _proto.onBO = function onBO() {
        if (this.onBOL) {
            this.onBOL.forEach(function (listener) {
                return listener();
            });
        }
    };
    _proto.onBUO = function onBUO() {
        if (this.onBUOL) {
            this.onBUOL.forEach(function (listener) {
                return listener();
            });
        }
    };
    _proto.reportObserved = function reportObserved$1() {
        return reportObserved(this);
    };
    _proto.reportChanged = function reportChanged() {
        startBatch();
        propagateChanged(this);
        endBatch();
    };
    _proto.toString = function toString() {
        return this.name_;
    };
    return _createClass(Atom, [{
            key: "isBeingObserved",
            get: function get() {
                return getFlag(this.flags_, Atom.isBeingObservedMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Atom.isBeingObservedMask_, newValue);
            }
        }, {
            key: "isPendingUnobservation",
            get: function get() {
                return getFlag(this.flags_, Atom.isPendingUnobservationMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Atom.isPendingUnobservationMask_, newValue);
            }
        }, {
            key: "diffValue",
            get: function get() {
                return getFlag(this.flags_, Atom.diffValueMask_) ? 1 : 0;
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Atom.diffValueMask_, newValue === 1 ? true : false);
            }
        }]);
}();
Atom.isBeingObservedMask_ = 1;
Atom.isPendingUnobservationMask_ = 2;
Atom.diffValueMask_ = 4;
var isAtom = /*#__PURE__*/ createInstanceofPredicate("Atom", Atom);
function createAtom(name, onBecomeObservedHandler, onBecomeUnobservedHandler) {
    if (onBecomeObservedHandler === void 0) {
        onBecomeObservedHandler = noop;
    }
    if (onBecomeUnobservedHandler === void 0) {
        onBecomeUnobservedHandler = noop;
    }
    var atom = new Atom(name);
    // default `noop` listener will not initialize the hook Set
    if (onBecomeObservedHandler !== noop) {
        onBecomeObserved(atom, onBecomeObservedHandler);
    }
    if (onBecomeUnobservedHandler !== noop) {
        onBecomeUnobserved(atom, onBecomeUnobservedHandler);
    }
    return atom;
}
function structuralComparer(a, b) {
    return deepEqual(a, b);
}
function defaultComparer(a, b) {
    if (Object.is) {
        return Object.is(a, b);
    }
    return a === b ? a !== 0 || 1 / a === 1 / b : a !== a && b !== b;
}
var comparer = {
    structural: structuralComparer,
    "default": defaultComparer};
function deepEnhancer(v, _, name) {
    // it is an observable already, done
    if (isObservable(v)) {
        return v;
    }
    // something that can be converted and mutated?
    if (Array.isArray(v)) {
        return observable.array(v, {
            name: name
        });
    }
    if (isPlainObject(v)) {
        return observable.object(v, undefined, {
            name: name
        });
    }
    if (isES6Map(v)) {
        return observable.map(v, {
            name: name
        });
    }
    if (isES6Set(v)) {
        return observable.set(v, {
            name: name
        });
    }
    if (typeof v === "function" && !isAction(v) && !isFlow(v)) {
        if (isGenerator(v)) {
            return flow(v);
        }
        else {
            return autoAction(name, v);
        }
    }
    return v;
}
function shallowEnhancer(v, _, name) {
    if (v === undefined || v === null) {
        return v;
    }
    if (isObservableObject$1(v) || isObservableArray(v) || isObservableMap(v) || isObservableSet(v)) {
        return v;
    }
    if (Array.isArray(v)) {
        return observable.array(v, {
            name: name,
            deep: false
        });
    }
    if (isPlainObject(v)) {
        return observable.object(v, undefined, {
            name: name,
            deep: false
        });
    }
    if (isES6Map(v)) {
        return observable.map(v, {
            name: name,
            deep: false
        });
    }
    if (isES6Set(v)) {
        return observable.set(v, {
            name: name,
            deep: false
        });
    }
}
function referenceEnhancer(newValue) {
    // never turn into an observable
    return newValue;
}
function refStructEnhancer(v, oldValue) {
    if (deepEqual(v, oldValue)) {
        return oldValue;
    }
    return v;
}
var OVERRIDE = "override";
function isOverride(annotation) {
    return annotation.annotationType_ === OVERRIDE;
}
function createActionAnnotation(name, options) {
    return {
        annotationType_: name,
        options_: options,
        make_: make_$1,
        extend_: extend_$1,
        decorate_20223_: decorate_20223_$1
    };
}
function make_$1(adm, key, descriptor, source) {
    var _this$options_;
    // bound
    if ((_this$options_ = this.options_) != null && _this$options_.bound) {
        return this.extend_(adm, key, descriptor, false) === null ? 0 /* MakeResult.Cancel */ : 1 /* MakeResult.Break */;
    }
    // own
    if (source === adm.target_) {
        return this.extend_(adm, key, descriptor, false) === null ? 0 /* MakeResult.Cancel */ : 2 /* MakeResult.Continue */;
    }
    // prototype
    if (isAction(descriptor.value)) {
        // A prototype could have been annotated already by other constructor,
        // rest of the proto chain must be annotated already
        return 1 /* MakeResult.Break */;
    }
    var actionDescriptor = createActionDescriptor(adm, this, key, descriptor, false);
    defineProperty(source, key, actionDescriptor);
    return 2 /* MakeResult.Continue */;
}
function extend_$1(adm, key, descriptor, proxyTrap) {
    var actionDescriptor = createActionDescriptor(adm, this, key, descriptor);
    return adm.defineProperty_(key, actionDescriptor, proxyTrap);
}
function decorate_20223_$1(mthd, context) {
    var kind = context.kind, name = context.name, addInitializer = context.addInitializer;
    var ann = this;
    var _createAction = function _createAction(m) {
        var _ann$options_$name, _ann$options_, _ann$options_$autoAct, _ann$options_2;
        return createAction((_ann$options_$name = (_ann$options_ = ann.options_) == null ? void 0 : _ann$options_.name) != null ? _ann$options_$name : name.toString(), m, (_ann$options_$autoAct = (_ann$options_2 = ann.options_) == null ? void 0 : _ann$options_2.autoAction) != null ? _ann$options_$autoAct : false);
    };
    if (kind == "field") {
        return function (initMthd) {
            var _ann$options_3;
            var mthd = initMthd;
            if (!isAction(mthd)) {
                mthd = _createAction(mthd);
            }
            if ((_ann$options_3 = ann.options_) != null && _ann$options_3.bound) {
                mthd = mthd.bind(this);
                mthd.isMobxAction = true;
            }
            return mthd;
        };
    }
    if (kind == "method") {
        var _this$options_2;
        if (!isAction(mthd)) {
            mthd = _createAction(mthd);
        }
        if ((_this$options_2 = this.options_) != null && _this$options_2.bound) {
            addInitializer(function () {
                var self = this;
                var bound = self[name].bind(self);
                bound.isMobxAction = true;
                self[name] = bound;
            });
        }
        return mthd;
    }
    die("Cannot apply '" + ann.annotationType_ + "' to '" + String(name) + "' (kind: " + kind + "):" + ("\n'" + ann.annotationType_ + "' can only be used on properties with a function value."));
}
function assertActionDescriptor(adm, _ref, key, _ref2) {
    _ref.annotationType_;
    _ref2.value;
}
function createActionDescriptor(adm, annotation, key, descriptor, 
// provides ability to disable safeDescriptors for prototypes
safeDescriptors) {
    var _annotation$options_, _annotation$options_$, _annotation$options_2, _annotation$options_$2, _annotation$options_3, _annotation$options_4, _adm$proxy_2;
    if (safeDescriptors === void 0) {
        safeDescriptors = globalState.safeDescriptors;
    }
    assertActionDescriptor(adm, annotation, key, descriptor);
    var value = descriptor.value;
    if ((_annotation$options_ = annotation.options_) != null && _annotation$options_.bound) {
        var _adm$proxy_;
        value = value.bind((_adm$proxy_ = adm.proxy_) != null ? _adm$proxy_ : adm.target_);
    }
    return {
        value: createAction((_annotation$options_$ = (_annotation$options_2 = annotation.options_) == null ? void 0 : _annotation$options_2.name) != null ? _annotation$options_$ : key.toString(), value, (_annotation$options_$2 = (_annotation$options_3 = annotation.options_) == null ? void 0 : _annotation$options_3.autoAction) != null ? _annotation$options_$2 : false, 
        // https://github.com/mobxjs/mobx/discussions/3140
        (_annotation$options_4 = annotation.options_) != null && _annotation$options_4.bound ? (_adm$proxy_2 = adm.proxy_) != null ? _adm$proxy_2 : adm.target_ : undefined),
        // Non-configurable for classes
        // prevents accidental field redefinition in subclass
        configurable: safeDescriptors ? adm.isPlainObject_ : true,
        // https://github.com/mobxjs/mobx/pull/2641#issuecomment-737292058
        enumerable: false,
        // Non-obsevable, therefore non-writable
        // Also prevents rewriting in subclass constructor
        writable: safeDescriptors ? false : true
    };
}
function createFlowAnnotation(name, options) {
    return {
        annotationType_: name,
        options_: options,
        make_: make_$2,
        extend_: extend_$2,
        decorate_20223_: decorate_20223_$2
    };
}
function make_$2(adm, key, descriptor, source) {
    var _this$options_;
    // own
    if (source === adm.target_) {
        return this.extend_(adm, key, descriptor, false) === null ? 0 /* MakeResult.Cancel */ : 2 /* MakeResult.Continue */;
    }
    // prototype
    // bound - must annotate protos to support super.flow()
    if ((_this$options_ = this.options_) != null && _this$options_.bound && (!hasProp(adm.target_, key) || !isFlow(adm.target_[key]))) {
        if (this.extend_(adm, key, descriptor, false) === null) {
            return 0 /* MakeResult.Cancel */;
        }
    }
    if (isFlow(descriptor.value)) {
        // A prototype could have been annotated already by other constructor,
        // rest of the proto chain must be annotated already
        return 1 /* MakeResult.Break */;
    }
    var flowDescriptor = createFlowDescriptor(adm, this, key, descriptor, false, false);
    defineProperty(source, key, flowDescriptor);
    return 2 /* MakeResult.Continue */;
}
function extend_$2(adm, key, descriptor, proxyTrap) {
    var _this$options_2;
    var flowDescriptor = createFlowDescriptor(adm, this, key, descriptor, (_this$options_2 = this.options_) == null ? void 0 : _this$options_2.bound);
    return adm.defineProperty_(key, flowDescriptor, proxyTrap);
}
function decorate_20223_$2(mthd, context) {
    var _this$options_3;
    var name = context.name, addInitializer = context.addInitializer;
    if (!isFlow(mthd)) {
        mthd = flow(mthd);
    }
    if ((_this$options_3 = this.options_) != null && _this$options_3.bound) {
        addInitializer(function () {
            var self = this;
            var bound = self[name].bind(self);
            bound.isMobXFlow = true;
            self[name] = bound;
        });
    }
    return mthd;
}
function assertFlowDescriptor(adm, _ref, key, _ref2) {
    _ref.annotationType_;
    _ref2.value;
}
function createFlowDescriptor(adm, annotation, key, descriptor, bound, 
// provides ability to disable safeDescriptors for prototypes
safeDescriptors) {
    if (safeDescriptors === void 0) {
        safeDescriptors = globalState.safeDescriptors;
    }
    assertFlowDescriptor(adm, annotation, key, descriptor);
    var value = descriptor.value;
    // In case of flow.bound, the descriptor can be from already annotated prototype
    if (!isFlow(value)) {
        value = flow(value);
    }
    if (bound) {
        var _adm$proxy_;
        // We do not keep original function around, so we bind the existing flow
        value = value.bind((_adm$proxy_ = adm.proxy_) != null ? _adm$proxy_ : adm.target_);
        // This is normally set by `flow`, but `bind` returns new function...
        value.isMobXFlow = true;
    }
    return {
        value: value,
        // Non-configurable for classes
        // prevents accidental field redefinition in subclass
        configurable: safeDescriptors ? adm.isPlainObject_ : true,
        // https://github.com/mobxjs/mobx/pull/2641#issuecomment-737292058
        enumerable: false,
        // Non-obsevable, therefore non-writable
        // Also prevents rewriting in subclass constructor
        writable: safeDescriptors ? false : true
    };
}
function createComputedAnnotation(name, options) {
    return {
        annotationType_: name,
        options_: options,
        make_: make_$3,
        extend_: extend_$3,
        decorate_20223_: decorate_20223_$3
    };
}
function make_$3(adm, key, descriptor) {
    return this.extend_(adm, key, descriptor, false) === null ? 0 /* MakeResult.Cancel */ : 1 /* MakeResult.Break */;
}
function extend_$3(adm, key, descriptor, proxyTrap) {
    assertComputedDescriptor(adm, this, key, descriptor);
    return adm.defineComputedProperty_(key, _extends({}, this.options_, {
        get: descriptor.get,
        set: descriptor.set
    }), proxyTrap);
}
function decorate_20223_$3(get, context) {
    var ann = this;
    var key = context.name, addInitializer = context.addInitializer;
    addInitializer(function () {
        var adm = asObservableObject(this)[$mobx];
        var options = _extends({}, ann.options_, {
            get: get,
            context: this
        });
        options.name || (options.name = "ObservableObject." + key.toString());
        adm.values_.set(key, new ComputedValue(options));
    });
    return function () {
        return this[$mobx].getObservablePropValue_(key);
    };
}
function assertComputedDescriptor(adm, _ref, key, _ref2) {
    _ref.annotationType_;
    _ref2.get;
}
function createObservableAnnotation(name, options) {
    return {
        annotationType_: name,
        options_: options,
        make_: make_$4,
        extend_: extend_$4,
        decorate_20223_: decorate_20223_$4
    };
}
function make_$4(adm, key, descriptor) {
    return this.extend_(adm, key, descriptor, false) === null ? 0 /* MakeResult.Cancel */ : 1 /* MakeResult.Break */;
}
function extend_$4(adm, key, descriptor, proxyTrap) {
    var _this$options_$enhanc, _this$options_;
    assertObservableDescriptor(adm, this);
    return adm.defineObservableProperty_(key, descriptor.value, (_this$options_$enhanc = (_this$options_ = this.options_) == null ? void 0 : _this$options_.enhancer) != null ? _this$options_$enhanc : deepEnhancer, proxyTrap);
}
function decorate_20223_$4(desc, context) {
    var ann = this;
    var kind = context.kind, name = context.name;
    // The laziness here is not ideal... It's a workaround to how 2022.3 Decorators are implemented:
    //   `addInitializer` callbacks are executed _before_ any accessors are defined (instead of the ideal-for-us right after each).
    //   This means that, if we were to do our stuff in an `addInitializer`, we'd attempt to read a private slot
    //   before it has been initialized. The runtime doesn't like that and throws a `Cannot read private member
    //   from an object whose class did not declare it` error.
    // TODO: it seems that this will not be required anymore in the final version of the spec
    // See TODO: link
    var initializedObjects = new WeakSet();
    function initializeObservable(target, value) {
        var _ann$options_$enhance, _ann$options_;
        var adm = asObservableObject(target)[$mobx];
        var observable = new ObservableValue(value, (_ann$options_$enhance = (_ann$options_ = ann.options_) == null ? void 0 : _ann$options_.enhancer) != null ? _ann$options_$enhance : deepEnhancer, "ObservableObject." + name.toString(), false);
        adm.values_.set(name, observable);
        initializedObjects.add(target);
    }
    if (kind == "accessor") {
        return {
            get: function get() {
                if (!initializedObjects.has(this)) {
                    initializeObservable(this, desc.get.call(this));
                }
                return this[$mobx].getObservablePropValue_(name);
            },
            set: function set(value) {
                if (!initializedObjects.has(this)) {
                    initializeObservable(this, value);
                }
                return this[$mobx].setObservablePropValue_(name, value);
            },
            init: function init(value) {
                if (!initializedObjects.has(this)) {
                    initializeObservable(this, value);
                }
                return value;
            }
        };
    }
    return;
}
function assertObservableDescriptor(adm, _ref, key, descriptor) {
    _ref.annotationType_;
}
var AUTO = "true";
var autoAnnotation = /*#__PURE__*/ createAutoAnnotation();
function createAutoAnnotation(options) {
    return {
        annotationType_: AUTO,
        options_: options,
        make_: make_$5,
        extend_: extend_$5,
        decorate_20223_: decorate_20223_$5
    };
}
function make_$5(adm, key, descriptor, source) {
    var _this$options_3, _this$options_4;
    // getter -> computed
    if (descriptor.get) {
        return computed.make_(adm, key, descriptor, source);
    }
    // lone setter -> action setter
    if (descriptor.set) {
        // TODO make action applicable to setter and delegate to action.make_
        var set = createAction(key.toString(), descriptor.set);
        // own
        if (source === adm.target_) {
            return adm.defineProperty_(key, {
                configurable: globalState.safeDescriptors ? adm.isPlainObject_ : true,
                set: set
            }) === null ? 0 /* MakeResult.Cancel */ : 2 /* MakeResult.Continue */;
        }
        // proto
        defineProperty(source, key, {
            configurable: true,
            set: set
        });
        return 2 /* MakeResult.Continue */;
    }
    // function on proto -> autoAction/flow
    if (source !== adm.target_ && typeof descriptor.value === "function") {
        var _this$options_2;
        if (isGenerator(descriptor.value)) {
            var _this$options_;
            var flowAnnotation = (_this$options_ = this.options_) != null && _this$options_.autoBind ? flow.bound : flow;
            return flowAnnotation.make_(adm, key, descriptor, source);
        }
        var actionAnnotation = (_this$options_2 = this.options_) != null && _this$options_2.autoBind ? autoAction.bound : autoAction;
        return actionAnnotation.make_(adm, key, descriptor, source);
    }
    // other -> observable
    // Copy props from proto as well, see test:
    // "decorate should work with Object.create"
    var observableAnnotation = ((_this$options_3 = this.options_) == null ? void 0 : _this$options_3.deep) === false ? observable.ref : observable;
    // if function respect autoBind option
    if (typeof descriptor.value === "function" && (_this$options_4 = this.options_) != null && _this$options_4.autoBind) {
        var _adm$proxy_;
        descriptor.value = descriptor.value.bind((_adm$proxy_ = adm.proxy_) != null ? _adm$proxy_ : adm.target_);
    }
    return observableAnnotation.make_(adm, key, descriptor, source);
}
function extend_$5(adm, key, descriptor, proxyTrap) {
    var _this$options_5, _this$options_6;
    // getter -> computed
    if (descriptor.get) {
        return computed.extend_(adm, key, descriptor, proxyTrap);
    }
    // lone setter -> action setter
    if (descriptor.set) {
        // TODO make action applicable to setter and delegate to action.extend_
        return adm.defineProperty_(key, {
            configurable: globalState.safeDescriptors ? adm.isPlainObject_ : true,
            set: createAction(key.toString(), descriptor.set)
        }, proxyTrap);
    }
    // other -> observable
    // if function respect autoBind option
    if (typeof descriptor.value === "function" && (_this$options_5 = this.options_) != null && _this$options_5.autoBind) {
        var _adm$proxy_2;
        descriptor.value = descriptor.value.bind((_adm$proxy_2 = adm.proxy_) != null ? _adm$proxy_2 : adm.target_);
    }
    var observableAnnotation = ((_this$options_6 = this.options_) == null ? void 0 : _this$options_6.deep) === false ? observable.ref : observable;
    return observableAnnotation.extend_(adm, key, descriptor, proxyTrap);
}
function decorate_20223_$5(desc, context) {
    die("'" + this.annotationType_ + "' cannot be used as a decorator");
}
var OBSERVABLE = "observable";
var OBSERVABLE_REF = "observable.ref";
var OBSERVABLE_SHALLOW = "observable.shallow";
var OBSERVABLE_STRUCT = "observable.struct";
// Predefined bags of create observable options, to avoid allocating temporarily option objects
// in the majority of cases
var defaultCreateObservableOptions = {
    deep: true,
    name: undefined,
    defaultDecorator: undefined,
    proxy: true
};
Object.freeze(defaultCreateObservableOptions);
function asCreateObservableOptions(thing) {
    return thing || defaultCreateObservableOptions;
}
var observableAnnotation = /*#__PURE__*/ createObservableAnnotation(OBSERVABLE);
var observableRefAnnotation = /*#__PURE__*/ createObservableAnnotation(OBSERVABLE_REF, {
    enhancer: referenceEnhancer
});
var observableShallowAnnotation = /*#__PURE__*/ createObservableAnnotation(OBSERVABLE_SHALLOW, {
    enhancer: shallowEnhancer
});
var observableStructAnnotation = /*#__PURE__*/ createObservableAnnotation(OBSERVABLE_STRUCT, {
    enhancer: refStructEnhancer
});
var observableDecoratorAnnotation = /*#__PURE__*/ createDecoratorAnnotation(observableAnnotation);
function getEnhancerFromOptions(options) {
    return options.deep === true ? deepEnhancer : options.deep === false ? referenceEnhancer : getEnhancerFromAnnotation(options.defaultDecorator);
}
function getAnnotationFromOptions(options) {
    var _options$defaultDecor;
    return options ? (_options$defaultDecor = options.defaultDecorator) != null ? _options$defaultDecor : createAutoAnnotation(options) : undefined;
}
function getEnhancerFromAnnotation(annotation) {
    var _annotation$options_$, _annotation$options_;
    return !annotation ? deepEnhancer : (_annotation$options_$ = (_annotation$options_ = annotation.options_) == null ? void 0 : _annotation$options_.enhancer) != null ? _annotation$options_$ : deepEnhancer;
}
/**
 * Turns an object, array or function into a reactive structure.
 * @param v the value which should become observable.
 */
function createObservable(v, arg2, arg3) {
    // @observable someProp; (2022.3 Decorators)
    if (is20223Decorator(arg2)) {
        return observableAnnotation.decorate_20223_(v, arg2);
    }
    // @observable someProp;
    if (isStringish(arg2)) {
        storeAnnotation(v, arg2, observableAnnotation);
        return;
    }
    // already observable - ignore
    if (isObservable(v)) {
        return v;
    }
    // plain object
    if (isPlainObject(v)) {
        return observable.object(v, arg2, arg3);
    }
    // Array
    if (Array.isArray(v)) {
        return observable.array(v, arg2);
    }
    // Map
    if (isES6Map(v)) {
        return observable.map(v, arg2);
    }
    // Set
    if (isES6Set(v)) {
        return observable.set(v, arg2);
    }
    // other object - ignore
    if (typeof v === "object" && v !== null) {
        return v;
    }
    // anything else
    return observable.box(v, arg2);
}
assign(createObservable, observableDecoratorAnnotation);
var observableFactories = {
    box: function box(value, options) {
        var o = asCreateObservableOptions(options);
        return new ObservableValue(value, getEnhancerFromOptions(o), o.name, true, o.equals);
    },
    array: function array(initialValues, options) {
        var o = asCreateObservableOptions(options);
        return (globalState.useProxies === false || o.proxy === false ? createLegacyArray : createObservableArray)(initialValues, getEnhancerFromOptions(o), o.name);
    },
    map: function map(initialValues, options) {
        var o = asCreateObservableOptions(options);
        return new ObservableMap(initialValues, getEnhancerFromOptions(o), o.name);
    },
    set: function set(initialValues, options) {
        var o = asCreateObservableOptions(options);
        return new ObservableSet(initialValues, getEnhancerFromOptions(o), o.name);
    },
    object: function object(props, decorators, options) {
        return initObservable(function () {
            return extendObservable(globalState.useProxies === false || (options == null ? void 0 : options.proxy) === false ? asObservableObject({}, options) : asDynamicObservableObject({}, options), props, decorators);
        });
    },
    ref: /*#__PURE__*/ createDecoratorAnnotation(observableRefAnnotation),
    shallow: /*#__PURE__*/ createDecoratorAnnotation(observableShallowAnnotation),
    deep: observableDecoratorAnnotation,
    struct: /*#__PURE__*/ createDecoratorAnnotation(observableStructAnnotation)
};
// eslint-disable-next-line
var observable = /*#__PURE__*/ assign(createObservable, observableFactories);
var COMPUTED = "computed";
var COMPUTED_STRUCT = "computed.struct";
var computedAnnotation = /*#__PURE__*/ createComputedAnnotation(COMPUTED);
var computedStructAnnotation = /*#__PURE__*/ createComputedAnnotation(COMPUTED_STRUCT, {
    equals: comparer.structural
});
/**
 * Decorator for class properties: @computed get value() { return expr; }.
 * For legacy purposes also invokable as ES5 observable created: `computed(() => expr)`;
 */
var computed = function computed(arg1, arg2) {
    if (is20223Decorator(arg2)) {
        // @computed (2022.3 Decorators)
        return computedAnnotation.decorate_20223_(arg1, arg2);
    }
    if (isStringish(arg2)) {
        // @computed
        return storeAnnotation(arg1, arg2, computedAnnotation);
    }
    if (isPlainObject(arg1)) {
        // @computed({ options })
        return createDecoratorAnnotation(createComputedAnnotation(COMPUTED, arg1));
    }
    var opts = isPlainObject(arg2) ? arg2 : {};
    opts.get = arg1;
    opts.name || (opts.name = arg1.name || ""); /* for generated name */
    return new ComputedValue(opts);
};
Object.assign(computed, computedAnnotation);
computed.struct = /*#__PURE__*/ createDecoratorAnnotation(computedStructAnnotation);
var _getDescriptor$config, _getDescriptor;
// we don't use globalState for these in order to avoid possible issues with multiple
// mobx versions
var currentActionId = 0;
var nextActionId = 1;
var isFunctionNameConfigurable = (_getDescriptor$config = (_getDescriptor = /*#__PURE__*/ getDescriptor(function () { }, "name")) == null ? void 0 : _getDescriptor.configurable) != null ? _getDescriptor$config : false;
// we can safely recycle this object
var tmpNameDescriptor = {
    value: "action",
    configurable: true,
    writable: false,
    enumerable: false
};
function createAction(actionName, fn, autoAction, ref) {
    if (autoAction === void 0) {
        autoAction = false;
    }
    function res() {
        return executeAction(actionName, autoAction, fn, ref || this, arguments);
    }
    res.isMobxAction = true;
    res.toString = function () {
        return fn.toString();
    };
    if (isFunctionNameConfigurable) {
        tmpNameDescriptor.value = actionName;
        defineProperty(res, "name", tmpNameDescriptor);
    }
    return res;
}
function executeAction(actionName, canRunAsDerivation, fn, scope, args) {
    var runInfo = _startAction(actionName, canRunAsDerivation);
    try {
        return fn.apply(scope, args);
    }
    catch (err) {
        runInfo.error_ = err;
        throw err;
    }
    finally {
        _endAction(runInfo);
    }
}
function _startAction(actionName, canRunAsDerivation, 
// true for autoAction
scope, args) {
    var notifySpy_ = NODE_ENV !== "production";
    var startTime_ = 0;
    var prevDerivation_ = globalState.trackingDerivation;
    var runAsAction = !canRunAsDerivation || !prevDerivation_;
    startBatch();
    var prevAllowStateChanges_ = globalState.allowStateChanges; // by default preserve previous allow
    if (runAsAction) {
        untrackedStart();
        prevAllowStateChanges_ = allowStateChangesStart(true);
    }
    var prevAllowStateReads_ = allowStateReadsStart(true);
    var runInfo = {
        runAsAction_: runAsAction,
        prevDerivation_: prevDerivation_,
        prevAllowStateChanges_: prevAllowStateChanges_,
        prevAllowStateReads_: prevAllowStateReads_,
        notifySpy_: notifySpy_,
        startTime_: startTime_,
        actionId_: nextActionId++,
        parentActionId_: currentActionId
    };
    currentActionId = runInfo.actionId_;
    return runInfo;
}
function _endAction(runInfo) {
    if (currentActionId !== runInfo.actionId_) {
        die(30);
    }
    currentActionId = runInfo.parentActionId_;
    if (runInfo.error_ !== undefined) {
        globalState.suppressReactionErrors = true;
    }
    allowStateChangesEnd(runInfo.prevAllowStateChanges_);
    allowStateReadsEnd(runInfo.prevAllowStateReads_);
    endBatch();
    if (runInfo.runAsAction_) {
        untrackedEnd(runInfo.prevDerivation_);
    }
    globalState.suppressReactionErrors = false;
}
function allowStateChanges(allowStateChanges, func) {
    var prev = allowStateChangesStart(allowStateChanges);
    try {
        return func();
    }
    finally {
        allowStateChangesEnd(prev);
    }
}
function allowStateChangesStart(allowStateChanges) {
    var prev = globalState.allowStateChanges;
    globalState.allowStateChanges = allowStateChanges;
    return prev;
}
function allowStateChangesEnd(prev) {
    globalState.allowStateChanges = prev;
}
var ObservableValue = /*#__PURE__*/ function (_Atom) {
    function ObservableValue(value, enhancer, name_, notifySpy, equals) {
        var _this;
        if (name_ === void 0) {
            name_ = "ObservableValue";
        }
        if (equals === void 0) {
            equals = comparer["default"];
        }
        _this = _Atom.call(this, name_) || this;
        _this.enhancer = void 0;
        _this.name_ = void 0;
        _this.equals = void 0;
        _this.hasUnreportedChange_ = false;
        _this.interceptors_ = void 0;
        _this.changeListeners_ = void 0;
        _this.value_ = void 0;
        _this.dehancer = void 0;
        _this.enhancer = enhancer;
        _this.name_ = name_;
        _this.equals = equals;
        _this.value_ = enhancer(value, undefined, name_);
        return _this;
    }
    _inheritsLoose(ObservableValue, _Atom);
    var _proto = ObservableValue.prototype;
    _proto.dehanceValue = function dehanceValue(value) {
        if (this.dehancer !== undefined) {
            return this.dehancer(value);
        }
        return value;
    };
    _proto.set = function set(newValue) {
        this.value_;
        newValue = this.prepareNewValue_(newValue);
        if (newValue !== globalState.UNCHANGED) {
            this.setNewValue_(newValue);
        }
    };
    _proto.prepareNewValue_ = function prepareNewValue_(newValue) {
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                object: this,
                type: UPDATE,
                newValue: newValue
            });
            if (!change) {
                return globalState.UNCHANGED;
            }
            newValue = change.newValue;
        }
        // apply modifier
        newValue = this.enhancer(newValue, this.value_, this.name_);
        return this.equals(this.value_, newValue) ? globalState.UNCHANGED : newValue;
    };
    _proto.setNewValue_ = function setNewValue_(newValue) {
        var oldValue = this.value_;
        this.value_ = newValue;
        this.reportChanged();
        if (hasListeners(this)) {
            notifyListeners(this, {
                type: UPDATE,
                object: this,
                newValue: newValue,
                oldValue: oldValue
            });
        }
    };
    _proto.get = function get() {
        this.reportObserved();
        return this.dehanceValue(this.value_);
    };
    _proto.intercept_ = function intercept_(handler) {
        return registerInterceptor(this, handler);
    };
    _proto.observe_ = function observe_(listener, fireImmediately) {
        if (fireImmediately) {
            listener({
                observableKind: "value",
                debugObjectName: this.name_,
                object: this,
                type: UPDATE,
                newValue: this.value_,
                oldValue: undefined
            });
        }
        return registerListener(this, listener);
    };
    _proto.raw = function raw() {
        // used by MST ot get undehanced value
        return this.value_;
    };
    _proto.toJSON = function toJSON() {
        return this.get();
    };
    _proto.toString = function toString() {
        return this.name_ + "[" + this.value_ + "]";
    };
    _proto.valueOf = function valueOf() {
        return toPrimitive(this.get());
    };
    _proto[Symbol.toPrimitive] = function () {
        return this.valueOf();
    };
    return ObservableValue;
}(Atom);
var isObservableValue = /*#__PURE__*/ createInstanceofPredicate("ObservableValue", ObservableValue);
/**
 * A node in the state dependency root that observes other nodes, and can be observed itself.
 *
 * ComputedValue will remember the result of the computation for the duration of the batch, or
 * while being observed.
 *
 * During this time it will recompute only when one of its direct dependencies changed,
 * but only when it is being accessed with `ComputedValue.get()`.
 *
 * Implementation description:
 * 1. First time it's being accessed it will compute and remember result
 *    give back remembered result until 2. happens
 * 2. First time any deep dependency change, propagate POSSIBLY_STALE to all observers, wait for 3.
 * 3. When it's being accessed, recompute if any shallow dependency changed.
 *    if result changed: propagate STALE to all observers, that were POSSIBLY_STALE from the last step.
 *    go to step 2. either way
 *
 * If at any point it's outside batch and it isn't observed: reset everything and go to 1.
 */
var ComputedValue = /*#__PURE__*/ function () {
    /**
     * Create a new computed value based on a function expression.
     *
     * The `name` property is for debug purposes only.
     *
     * The `equals` property specifies the comparer function to use to determine if a newly produced
     * value differs from the previous value. Two comparers are provided in the library; `defaultComparer`
     * compares based on identity comparison (===), and `structuralComparer` deeply compares the structure.
     * Structural comparison can be convenient if you always produce a new aggregated object and
     * don't want to notify observers if it is structurally the same.
     * This is useful for working with vectors, mouse coordinates etc.
     */
    function ComputedValue(options) {
        this.dependenciesState_ = IDerivationState_.NOT_TRACKING_;
        this.observing_ = [];
        // nodes we are looking at. Our value depends on these nodes
        this.newObserving_ = null;
        // during tracking it's an array with new observed observers
        this.observers_ = new Set();
        this.runId_ = 0;
        this.lastAccessedBy_ = 0;
        this.lowestObserverState_ = IDerivationState_.UP_TO_DATE_;
        this.unboundDepsCount_ = 0;
        this.value_ = new CaughtException(null);
        this.name_ = void 0;
        this.triggeredBy_ = void 0;
        this.flags_ = 0;
        this.derivation = void 0;
        // N.B: unminified as it is used by MST
        this.setter_ = void 0;
        this.isTracing_ = TraceMode.NONE;
        this.scope_ = void 0;
        this.equals_ = void 0;
        this.requiresReaction_ = void 0;
        this.keepAlive_ = void 0;
        this.onBOL = void 0;
        this.onBUOL = void 0;
        if (!options.get) {
            die(31);
        }
        this.derivation = options.get;
        this.name_ = options.name || ("ComputedValue");
        if (options.set) {
            this.setter_ = createAction("ComputedValue-setter", options.set);
        }
        this.equals_ = options.equals || (options.compareStructural || options.struct ? comparer.structural : comparer["default"]);
        this.scope_ = options.context;
        this.requiresReaction_ = options.requiresReaction;
        this.keepAlive_ = !!options.keepAlive;
    }
    var _proto = ComputedValue.prototype;
    _proto.onBecomeStale_ = function onBecomeStale_() {
        propagateMaybeChanged(this);
    };
    _proto.onBO = function onBO() {
        if (this.onBOL) {
            this.onBOL.forEach(function (listener) {
                return listener();
            });
        }
    };
    _proto.onBUO = function onBUO() {
        if (this.onBUOL) {
            this.onBUOL.forEach(function (listener) {
                return listener();
            });
        }
    };
    /**
     * Returns the current value of this computed value.
     * Will evaluate its computation first if needed.
     */
    _proto.get = function get() {
        if (this.isComputing) {
            die(32, this.name_, this.derivation);
        }
        if (globalState.inBatch === 0 &&
            // !globalState.trackingDerivatpion &&
            this.observers_.size === 0 && !this.keepAlive_) {
            if (shouldCompute(this)) {
                this.warnAboutUntrackedRead_();
                startBatch(); // See perf test 'computed memoization'
                this.value_ = this.computeValue_(false);
                endBatch();
            }
        }
        else {
            reportObserved(this);
            if (shouldCompute(this)) {
                var prevTrackingContext = globalState.trackingContext;
                if (this.keepAlive_ && !prevTrackingContext) {
                    globalState.trackingContext = this;
                }
                if (this.trackAndCompute()) {
                    propagateChangeConfirmed(this);
                }
                globalState.trackingContext = prevTrackingContext;
            }
        }
        var result = this.value_;
        if (isCaughtException(result)) {
            throw result.cause;
        }
        return result;
    };
    _proto.set = function set(value) {
        if (this.setter_) {
            if (this.isRunningSetter) {
                die(33, this.name_);
            }
            this.isRunningSetter = true;
            try {
                this.setter_.call(this.scope_, value);
            }
            finally {
                this.isRunningSetter = false;
            }
        }
        else {
            die(34, this.name_);
        }
    };
    _proto.trackAndCompute = function trackAndCompute() {
        // N.B: unminified as it is used by MST
        var oldValue = this.value_;
        var wasSuspended = /* see #1208 */ this.dependenciesState_ === IDerivationState_.NOT_TRACKING_;
        var newValue = this.computeValue_(true);
        var changed = wasSuspended || isCaughtException(oldValue) || isCaughtException(newValue) || !this.equals_(oldValue, newValue);
        if (changed) {
            this.value_ = newValue;
        }
        return changed;
    };
    _proto.computeValue_ = function computeValue_(track) {
        this.isComputing = true;
        // don't allow state changes during computation
        var prev = allowStateChangesStart(false);
        var res;
        if (track) {
            res = trackDerivedFunction(this, this.derivation, this.scope_);
        }
        else {
            if (globalState.disableErrorBoundaries === true) {
                res = this.derivation.call(this.scope_);
            }
            else {
                try {
                    res = this.derivation.call(this.scope_);
                }
                catch (e) {
                    res = new CaughtException(e);
                }
            }
        }
        allowStateChangesEnd(prev);
        this.isComputing = false;
        return res;
    };
    _proto.suspend_ = function suspend_() {
        if (!this.keepAlive_) {
            clearObserving(this);
            this.value_ = undefined; // don't hold on to computed value!
        }
    };
    _proto.observe_ = function observe_(listener, fireImmediately) {
        var _this = this;
        var firstTime = true;
        var prevValue = undefined;
        return autorun(function () {
            // TODO: why is this in a different place than the spyReport() function? in all other observables it's called in the same place
            var newValue = _this.get();
            if (!firstTime || fireImmediately) {
                var prevU = untrackedStart();
                listener({
                    observableKind: "computed",
                    debugObjectName: _this.name_,
                    type: UPDATE,
                    object: _this,
                    newValue: newValue,
                    oldValue: prevValue
                });
                untrackedEnd(prevU);
            }
            firstTime = false;
            prevValue = newValue;
        });
    };
    _proto.warnAboutUntrackedRead_ = function warnAboutUntrackedRead_() {
        {
            return;
        }
    };
    _proto.toString = function toString() {
        return this.name_ + "[" + this.derivation.toString() + "]";
    };
    _proto.valueOf = function valueOf() {
        return toPrimitive(this.get());
    };
    _proto[Symbol.toPrimitive] = function () {
        return this.valueOf();
    };
    return _createClass(ComputedValue, [{
            key: "isComputing",
            get: function get() {
                return getFlag(this.flags_, ComputedValue.isComputingMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, ComputedValue.isComputingMask_, newValue);
            }
        }, {
            key: "isRunningSetter",
            get: function get() {
                return getFlag(this.flags_, ComputedValue.isRunningSetterMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, ComputedValue.isRunningSetterMask_, newValue);
            }
        }, {
            key: "isBeingObserved",
            get: function get() {
                return getFlag(this.flags_, ComputedValue.isBeingObservedMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, ComputedValue.isBeingObservedMask_, newValue);
            }
        }, {
            key: "isPendingUnobservation",
            get: function get() {
                return getFlag(this.flags_, ComputedValue.isPendingUnobservationMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, ComputedValue.isPendingUnobservationMask_, newValue);
            }
        }, {
            key: "diffValue",
            get: function get() {
                return getFlag(this.flags_, ComputedValue.diffValueMask_) ? 1 : 0;
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, ComputedValue.diffValueMask_, newValue === 1 ? true : false);
            }
        }]);
}();
ComputedValue.isComputingMask_ = 1;
ComputedValue.isRunningSetterMask_ = 2;
ComputedValue.isBeingObservedMask_ = 4;
ComputedValue.isPendingUnobservationMask_ = 8;
ComputedValue.diffValueMask_ = 16;
var isComputedValue = /*#__PURE__*/ createInstanceofPredicate("ComputedValue", ComputedValue);
var IDerivationState_;
(function (IDerivationState_) {
    // before being run or (outside batch and not being observed)
    // at this point derivation is not holding any data about dependency tree
    IDerivationState_[IDerivationState_["NOT_TRACKING_"] = -1] = "NOT_TRACKING_";
    // no shallow dependency changed since last computation
    // won't recalculate derivation
    // this is what makes mobx fast
    IDerivationState_[IDerivationState_["UP_TO_DATE_"] = 0] = "UP_TO_DATE_";
    // some deep dependency changed, but don't know if shallow dependency changed
    // will require to check first if UP_TO_DATE or POSSIBLY_STALE
    // currently only ComputedValue will propagate POSSIBLY_STALE
    //
    // having this state is second big optimization:
    // don't have to recompute on every dependency change, but only when it's needed
    IDerivationState_[IDerivationState_["POSSIBLY_STALE_"] = 1] = "POSSIBLY_STALE_";
    // A shallow dependency has changed since last computation and the derivation
    // will need to recompute when it's needed next.
    IDerivationState_[IDerivationState_["STALE_"] = 2] = "STALE_";
})(IDerivationState_ || (IDerivationState_ = {}));
var TraceMode;
(function (TraceMode) {
    TraceMode[TraceMode["NONE"] = 0] = "NONE";
    TraceMode[TraceMode["LOG"] = 1] = "LOG";
    TraceMode[TraceMode["BREAK"] = 2] = "BREAK";
})(TraceMode || (TraceMode = {}));
var CaughtException = function CaughtException(cause) {
    this.cause = void 0;
    this.cause = cause;
    // Empty
};
function isCaughtException(e) {
    return e instanceof CaughtException;
}
/**
 * Finds out whether any dependency of the derivation has actually changed.
 * If dependenciesState is 1 then it will recalculate dependencies,
 * if any dependency changed it will propagate it by changing dependenciesState to 2.
 *
 * By iterating over the dependencies in the same order that they were reported and
 * stopping on the first change, all the recalculations are only called for ComputedValues
 * that will be tracked by derivation. That is because we assume that if the first x
 * dependencies of the derivation doesn't change then the derivation should run the same way
 * up until accessing x-th dependency.
 */
function shouldCompute(derivation) {
    switch (derivation.dependenciesState_) {
        case IDerivationState_.UP_TO_DATE_:
            return false;
        case IDerivationState_.NOT_TRACKING_:
        case IDerivationState_.STALE_:
            return true;
        case IDerivationState_.POSSIBLY_STALE_:
            {
                // state propagation can occur outside of action/reactive context #2195
                var prevAllowStateReads = allowStateReadsStart(true);
                var prevUntracked = untrackedStart(); // no need for those computeds to be reported, they will be picked up in trackDerivedFunction.
                var obs = derivation.observing_, l = obs.length;
                for (var i = 0; i < l; i++) {
                    var obj = obs[i];
                    if (isComputedValue(obj)) {
                        if (globalState.disableErrorBoundaries) {
                            obj.get();
                        }
                        else {
                            try {
                                obj.get();
                            }
                            catch (e) {
                                // we are not interested in the value *or* exception at this moment, but if there is one, notify all
                                untrackedEnd(prevUntracked);
                                allowStateReadsEnd(prevAllowStateReads);
                                return true;
                            }
                        }
                        // if ComputedValue `obj` actually changed it will be computed and propagated to its observers.
                        // and `derivation` is an observer of `obj`
                        // invariantShouldCompute(derivation)
                        if (derivation.dependenciesState_ === IDerivationState_.STALE_) {
                            untrackedEnd(prevUntracked);
                            allowStateReadsEnd(prevAllowStateReads);
                            return true;
                        }
                    }
                }
                changeDependenciesStateTo0(derivation);
                untrackedEnd(prevUntracked);
                allowStateReadsEnd(prevAllowStateReads);
                return false;
            }
    }
}
function checkIfStateModificationsAreAllowed(atom) {
    {
        return;
    }
}
/**
 * Executes the provided function `f` and tracks which observables are being accessed.
 * The tracking information is stored on the `derivation` object and the derivation is registered
 * as observer of any of the accessed observables.
 */
function trackDerivedFunction(derivation, f, context) {
    var prevAllowStateReads = allowStateReadsStart(true);
    changeDependenciesStateTo0(derivation);
    // Preallocate array; will be trimmed by bindDependencies.
    derivation.newObserving_ = new Array(
    // Reserve constant space for initial dependencies, dynamic space otherwise.
    // See https://github.com/mobxjs/mobx/pull/3833
    derivation.runId_ === 0 ? 100 : derivation.observing_.length);
    derivation.unboundDepsCount_ = 0;
    derivation.runId_ = ++globalState.runId;
    var prevTracking = globalState.trackingDerivation;
    globalState.trackingDerivation = derivation;
    globalState.inBatch++;
    var result;
    if (globalState.disableErrorBoundaries === true) {
        result = f.call(context);
    }
    else {
        try {
            result = f.call(context);
        }
        catch (e) {
            result = new CaughtException(e);
        }
    }
    globalState.inBatch--;
    globalState.trackingDerivation = prevTracking;
    bindDependencies(derivation);
    allowStateReadsEnd(prevAllowStateReads);
    return result;
}
/**
 * diffs newObserving with observing.
 * update observing to be newObserving with unique observables
 * notify observers that become observed/unobserved
 */
function bindDependencies(derivation) {
    // invariant(derivation.dependenciesState !== IDerivationState.NOT_TRACKING, "INTERNAL ERROR bindDependencies expects derivation.dependenciesState !== -1");
    var prevObserving = derivation.observing_;
    var observing = derivation.observing_ = derivation.newObserving_;
    var lowestNewObservingDerivationState = IDerivationState_.UP_TO_DATE_;
    // Go through all new observables and check diffValue: (this list can contain duplicates):
    //   0: first occurrence, change to 1 and keep it
    //   1: extra occurrence, drop it
    var i0 = 0, l = derivation.unboundDepsCount_;
    for (var i = 0; i < l; i++) {
        var dep = observing[i];
        if (dep.diffValue === 0) {
            dep.diffValue = 1;
            if (i0 !== i) {
                observing[i0] = dep;
            }
            i0++;
        }
        // Upcast is 'safe' here, because if dep is IObservable, `dependenciesState` will be undefined,
        // not hitting the condition
        if (dep.dependenciesState_ > lowestNewObservingDerivationState) {
            lowestNewObservingDerivationState = dep.dependenciesState_;
        }
    }
    observing.length = i0;
    derivation.newObserving_ = null; // newObserving shouldn't be needed outside tracking (statement moved down to work around FF bug, see #614)
    // Go through all old observables and check diffValue: (it is unique after last bindDependencies)
    //   0: it's not in new observables, unobserve it
    //   1: it keeps being observed, don't want to notify it. change to 0
    l = prevObserving.length;
    while (l--) {
        var _dep = prevObserving[l];
        if (_dep.diffValue === 0) {
            removeObserver(_dep, derivation);
        }
        _dep.diffValue = 0;
    }
    // Go through all new observables and check diffValue: (now it should be unique)
    //   0: it was set to 0 in last loop. don't need to do anything.
    //   1: it wasn't observed, let's observe it. set back to 0
    while (i0--) {
        var _dep2 = observing[i0];
        if (_dep2.diffValue === 1) {
            _dep2.diffValue = 0;
            addObserver(_dep2, derivation);
        }
    }
    // Some new observed derivations may become stale during this derivation computation
    // so they have had no chance to propagate staleness (#916)
    if (lowestNewObservingDerivationState !== IDerivationState_.UP_TO_DATE_) {
        derivation.dependenciesState_ = lowestNewObservingDerivationState;
        derivation.onBecomeStale_();
    }
}
function clearObserving(derivation) {
    // invariant(globalState.inBatch > 0, "INTERNAL ERROR clearObserving should be called only inside batch");
    var obs = derivation.observing_;
    derivation.observing_ = [];
    var i = obs.length;
    while (i--) {
        removeObserver(obs[i], derivation);
    }
    derivation.dependenciesState_ = IDerivationState_.NOT_TRACKING_;
}
function untracked(action) {
    var prev = untrackedStart();
    try {
        return action();
    }
    finally {
        untrackedEnd(prev);
    }
}
function untrackedStart() {
    var prev = globalState.trackingDerivation;
    globalState.trackingDerivation = null;
    return prev;
}
function untrackedEnd(prev) {
    globalState.trackingDerivation = prev;
}
function allowStateReadsStart(allowStateReads) {
    var prev = globalState.allowStateReads;
    globalState.allowStateReads = allowStateReads;
    return prev;
}
function allowStateReadsEnd(prev) {
    globalState.allowStateReads = prev;
}
/**
 * needed to keep `lowestObserverState` correct. when changing from (2 or 1) to 0
 *
 */
function changeDependenciesStateTo0(derivation) {
    if (derivation.dependenciesState_ === IDerivationState_.UP_TO_DATE_) {
        return;
    }
    derivation.dependenciesState_ = IDerivationState_.UP_TO_DATE_;
    var obs = derivation.observing_;
    var i = obs.length;
    while (i--) {
        obs[i].lowestObserverState_ = IDerivationState_.UP_TO_DATE_;
    }
}
var MobXGlobals = function MobXGlobals() {
    /**
     * MobXGlobals version.
     * MobX compatiblity with other versions loaded in memory as long as this version matches.
     * It indicates that the global state still stores similar information
     *
     * N.B: this version is unrelated to the package version of MobX, and is only the version of the
     * internal state storage of MobX, and can be the same across many different package versions
     */
    this.version = 6;
    /**
     * globally unique token to signal unchanged
     */
    this.UNCHANGED = {};
    /**
     * Currently running derivation
     */
    this.trackingDerivation = null;
    /**
     * Currently running reaction. This determines if we currently have a reactive context.
     * (Tracking derivation is also set for temporal tracking of computed values inside actions,
     * but trackingReaction can only be set by a form of Reaction)
     */
    this.trackingContext = null;
    /**
     * Each time a derivation is tracked, it is assigned a unique run-id
     */
    this.runId = 0;
    /**
     * 'guid' for general purpose. Will be persisted amongst resets.
     */
    this.mobxGuid = 0;
    /**
     * Are we in a batch block? (and how many of them)
     */
    this.inBatch = 0;
    /**
     * Observables that don't have observers anymore, and are about to be
     * suspended, unless somebody else accesses it in the same batch
     *
     * @type {IObservable[]}
     */
    this.pendingUnobservations = [];
    /**
     * List of scheduled, not yet executed, reactions.
     */
    this.pendingReactions = [];
    /**
     * Are we currently processing reactions?
     */
    this.isRunningReactions = false;
    /**
     * Is it allowed to change observables at this point?
     * In general, MobX doesn't allow that when running computations and React.render.
     * To ensure that those functions stay pure.
     */
    this.allowStateChanges = false;
    /**
     * Is it allowed to read observables at this point?
     * Used to hold the state needed for `observableRequiresReaction`
     */
    this.allowStateReads = true;
    /**
     * If strict mode is enabled, state changes are by default not allowed
     */
    this.enforceActions = true;
    /**
     * Spy callbacks
     */
    this.spyListeners = [];
    /**
     * Globally attached error handlers that react specifically to errors in reactions
     */
    this.globalReactionErrorHandlers = [];
    /**
     * Warn if computed values are accessed outside a reactive context
     */
    this.computedRequiresReaction = false;
    /**
     * (Experimental)
     * Warn if you try to create to derivation / reactive context without accessing any observable.
     */
    this.reactionRequiresObservable = false;
    /**
     * (Experimental)
     * Warn if observables are accessed outside a reactive context
     */
    this.observableRequiresReaction = false;
    /*
     * Don't catch and rethrow exceptions. This is useful for inspecting the state of
     * the stack when an exception occurs while debugging.
     */
    this.disableErrorBoundaries = false;
    /*
     * If true, we are already handling an exception in an action. Any errors in reactions should be suppressed, as
     * they are not the cause, see: https://github.com/mobxjs/mobx/issues/1836
     */
    this.suppressReactionErrors = false;
    this.useProxies = true;
    /*
     * print warnings about code that would fail if proxies weren't available
     */
    this.verifyProxies = false;
    /**
     * False forces all object's descriptors to
     * writable: true
     * configurable: true
     */
    this.safeDescriptors = true;
};
var canMergeGlobalState = true;
var globalState = /*#__PURE__*/ function () {
    var global = /*#__PURE__*/ getGlobal();
    if (global.__mobxInstanceCount > 0 && !global.__mobxGlobals) {
        canMergeGlobalState = false;
    }
    if (global.__mobxGlobals && global.__mobxGlobals.version !== new MobXGlobals().version) {
        canMergeGlobalState = false;
    }
    if (!canMergeGlobalState) {
        // Because this is a IIFE we need to let isolateCalled a chance to change
        // so we run it after the event loop completed at least 1 iteration
        setTimeout(function () {
            {
                die(35);
            }
        }, 1);
        return new MobXGlobals();
    }
    else if (global.__mobxGlobals) {
        global.__mobxInstanceCount += 1;
        if (!global.__mobxGlobals.UNCHANGED) {
            global.__mobxGlobals.UNCHANGED = {};
        } // make merge backward compatible
        return global.__mobxGlobals;
    }
    else {
        global.__mobxInstanceCount = 1;
        return global.__mobxGlobals = /*#__PURE__*/ new MobXGlobals();
    }
}();
// function invariantObservers(observable: IObservable) {
//     const list = observable.observers
//     const map = observable.observersIndexes
//     const l = list.length
//     for (let i = 0; i < l; i++) {
//         const id = list[i].__mapid
//         if (i) {
//             invariant(map[id] === i, "INTERNAL ERROR maps derivation.__mapid to index in list") // for performance
//         } else {
//             invariant(!(id in map), "INTERNAL ERROR observer on index 0 shouldn't be held in map.") // for performance
//         }
//     }
//     invariant(
//         list.length === 0 || Object.keys(map).length === list.length - 1,
//         "INTERNAL ERROR there is no junk in map"
//     )
// }
function addObserver(observable, node) {
    // invariant(node.dependenciesState !== -1, "INTERNAL ERROR, can add only dependenciesState !== -1");
    // invariant(observable._observers.indexOf(node) === -1, "INTERNAL ERROR add already added node");
    // invariantObservers(observable);
    observable.observers_.add(node);
    if (observable.lowestObserverState_ > node.dependenciesState_) {
        observable.lowestObserverState_ = node.dependenciesState_;
    }
    // invariantObservers(observable);
    // invariant(observable._observers.indexOf(node) !== -1, "INTERNAL ERROR didn't add node");
}
function removeObserver(observable, node) {
    // invariant(globalState.inBatch > 0, "INTERNAL ERROR, remove should be called only inside batch");
    // invariant(observable._observers.indexOf(node) !== -1, "INTERNAL ERROR remove already removed node");
    // invariantObservers(observable);
    observable.observers_["delete"](node);
    if (observable.observers_.size === 0) {
        // deleting last observer
        queueForUnobservation(observable);
    }
    // invariantObservers(observable);
    // invariant(observable._observers.indexOf(node) === -1, "INTERNAL ERROR remove already removed node2");
}
function queueForUnobservation(observable) {
    if (observable.isPendingUnobservation === false) {
        // invariant(observable._observers.length === 0, "INTERNAL ERROR, should only queue for unobservation unobserved observables");
        observable.isPendingUnobservation = true;
        globalState.pendingUnobservations.push(observable);
    }
}
/**
 * Batch starts a transaction, at least for purposes of memoizing ComputedValues when nothing else does.
 * During a batch `onBecomeUnobserved` will be called at most once per observable.
 * Avoids unnecessary recalculations.
 */
function startBatch() {
    globalState.inBatch++;
}
function endBatch() {
    if (--globalState.inBatch === 0) {
        runReactions();
        // the batch is actually about to finish, all unobserving should happen here.
        var list = globalState.pendingUnobservations;
        for (var i = 0; i < list.length; i++) {
            var observable = list[i];
            observable.isPendingUnobservation = false;
            if (observable.observers_.size === 0) {
                if (observable.isBeingObserved) {
                    // if this observable had reactive observers, trigger the hooks
                    observable.isBeingObserved = false;
                    observable.onBUO();
                }
                if (observable instanceof ComputedValue) {
                    // computed values are automatically teared down when the last observer leaves
                    // this process happens recursively, this computed might be the last observabe of another, etc..
                    observable.suspend_();
                }
            }
        }
        globalState.pendingUnobservations = [];
    }
}
function reportObserved(observable) {
    var derivation = globalState.trackingDerivation;
    if (derivation !== null) {
        /**
         * Simple optimization, give each derivation run an unique id (runId)
         * Check if last time this observable was accessed the same runId is used
         * if this is the case, the relation is already known
         */
        if (derivation.runId_ !== observable.lastAccessedBy_) {
            observable.lastAccessedBy_ = derivation.runId_;
            // Tried storing newObserving, or observing, or both as Set, but performance didn't come close...
            derivation.newObserving_[derivation.unboundDepsCount_++] = observable;
            if (!observable.isBeingObserved && globalState.trackingContext) {
                observable.isBeingObserved = true;
                observable.onBO();
            }
        }
        return observable.isBeingObserved;
    }
    else if (observable.observers_.size === 0 && globalState.inBatch > 0) {
        queueForUnobservation(observable);
    }
    return false;
}
// function invariantLOS(observable: IObservable, msg: string) {
//     // it's expensive so better not run it in produciton. but temporarily helpful for testing
//     const min = getObservers(observable).reduce((a, b) => Math.min(a, b.dependenciesState), 2)
//     if (min >= observable.lowestObserverState) return // <- the only assumption about `lowestObserverState`
//     throw new Error(
//         "lowestObserverState is wrong for " +
//             msg +
//             " because " +
//             min +
//             " < " +
//             observable.lowestObserverState
//     )
// }
/**
 * NOTE: current propagation mechanism will in case of self reruning autoruns behave unexpectedly
 * It will propagate changes to observers from previous run
 * It's hard or maybe impossible (with reasonable perf) to get it right with current approach
 * Hopefully self reruning autoruns aren't a feature people should depend on
 * Also most basic use cases should be ok
 */
// Called by Atom when its value changes
function propagateChanged(observable) {
    // invariantLOS(observable, "changed start");
    if (observable.lowestObserverState_ === IDerivationState_.STALE_) {
        return;
    }
    observable.lowestObserverState_ = IDerivationState_.STALE_;
    // Ideally we use for..of here, but the downcompiled version is really slow...
    observable.observers_.forEach(function (d) {
        if (d.dependenciesState_ === IDerivationState_.UP_TO_DATE_) {
            d.onBecomeStale_();
        }
        d.dependenciesState_ = IDerivationState_.STALE_;
    });
    // invariantLOS(observable, "changed end");
}
// Called by ComputedValue when it recalculate and its value changed
function propagateChangeConfirmed(observable) {
    // invariantLOS(observable, "confirmed start");
    if (observable.lowestObserverState_ === IDerivationState_.STALE_) {
        return;
    }
    observable.lowestObserverState_ = IDerivationState_.STALE_;
    observable.observers_.forEach(function (d) {
        if (d.dependenciesState_ === IDerivationState_.POSSIBLY_STALE_) {
            d.dependenciesState_ = IDerivationState_.STALE_;
        }
        else if (d.dependenciesState_ === IDerivationState_.UP_TO_DATE_ // this happens during computing of `d`, just keep lowestObserverState up to date.
        ) {
            observable.lowestObserverState_ = IDerivationState_.UP_TO_DATE_;
        }
    });
    // invariantLOS(observable, "confirmed end");
}
// Used by computed when its dependency changed, but we don't wan't to immediately recompute.
function propagateMaybeChanged(observable) {
    // invariantLOS(observable, "maybe start");
    if (observable.lowestObserverState_ !== IDerivationState_.UP_TO_DATE_) {
        return;
    }
    observable.lowestObserverState_ = IDerivationState_.POSSIBLY_STALE_;
    observable.observers_.forEach(function (d) {
        if (d.dependenciesState_ === IDerivationState_.UP_TO_DATE_) {
            d.dependenciesState_ = IDerivationState_.POSSIBLY_STALE_;
            d.onBecomeStale_();
        }
    });
    // invariantLOS(observable, "maybe end");
}
var Reaction = /*#__PURE__*/ function () {
    function Reaction(name_, onInvalidate_, errorHandler_, requiresObservable_) {
        if (name_ === void 0) {
            name_ = "Reaction";
        }
        this.name_ = void 0;
        this.onInvalidate_ = void 0;
        this.errorHandler_ = void 0;
        this.requiresObservable_ = void 0;
        this.observing_ = [];
        // nodes we are looking at. Our value depends on these nodes
        this.newObserving_ = [];
        this.dependenciesState_ = IDerivationState_.NOT_TRACKING_;
        this.runId_ = 0;
        this.unboundDepsCount_ = 0;
        this.flags_ = 0;
        this.isTracing_ = TraceMode.NONE;
        this.name_ = name_;
        this.onInvalidate_ = onInvalidate_;
        this.errorHandler_ = errorHandler_;
        this.requiresObservable_ = requiresObservable_;
    }
    var _proto = Reaction.prototype;
    _proto.onBecomeStale_ = function onBecomeStale_() {
        this.schedule_();
    };
    _proto.schedule_ = function schedule_() {
        if (!this.isScheduled) {
            this.isScheduled = true;
            globalState.pendingReactions.push(this);
            runReactions();
        }
    };
    _proto.runReaction_ = function runReaction_() {
        if (!this.isDisposed) {
            startBatch();
            this.isScheduled = false;
            var prev = globalState.trackingContext;
            globalState.trackingContext = this;
            if (shouldCompute(this)) {
                this.isTrackPending = true;
                try {
                    this.onInvalidate_();
                    if (NODE_ENV !== "production" && this.isTrackPending && isSpyEnabled()) ;
                }
                catch (e) {
                    this.reportExceptionInDerivation_(e);
                }
            }
            globalState.trackingContext = prev;
            endBatch();
        }
    };
    _proto.track = function track(fn) {
        if (this.isDisposed) {
            return;
            // console.warn("Reaction already disposed") // Note: Not a warning / error in mobx 4 either
        }
        startBatch();
        this.isRunning = true;
        var prevReaction = globalState.trackingContext; // reactions could create reactions...
        globalState.trackingContext = this;
        var result = trackDerivedFunction(this, fn, undefined);
        globalState.trackingContext = prevReaction;
        this.isRunning = false;
        this.isTrackPending = false;
        if (this.isDisposed) {
            // disposed during last run. Clean up everything that was bound after the dispose call.
            clearObserving(this);
        }
        if (isCaughtException(result)) {
            this.reportExceptionInDerivation_(result.cause);
        }
        endBatch();
    };
    _proto.reportExceptionInDerivation_ = function reportExceptionInDerivation_(error) {
        var _this = this;
        if (this.errorHandler_) {
            this.errorHandler_(error, this);
            return;
        }
        if (globalState.disableErrorBoundaries) {
            throw error;
        }
        var message = "[mobx] uncaught error in '" + this + "'";
        if (!globalState.suppressReactionErrors) {
            console.error(message, error);
            /** If debugging brought you here, please, read the above message :-). Tnx! */
        } // prettier-ignore
        globalState.globalReactionErrorHandlers.forEach(function (f) {
            return f(error, _this);
        });
    };
    _proto.dispose = function dispose() {
        if (!this.isDisposed) {
            this.isDisposed = true;
            if (!this.isRunning) {
                // if disposed while running, clean up later. Maybe not optimal, but rare case
                startBatch();
                clearObserving(this);
                endBatch();
            }
        }
    };
    _proto.getDisposer_ = function getDisposer_(abortSignal) {
        var _this2 = this;
        var dispose = function dispose() {
            _this2.dispose();
            abortSignal == null || abortSignal.removeEventListener == null || abortSignal.removeEventListener("abort", dispose);
        };
        abortSignal == null || abortSignal.addEventListener == null || abortSignal.addEventListener("abort", dispose);
        dispose[$mobx] = this;
        return dispose;
    };
    _proto.toString = function toString() {
        return "Reaction[" + this.name_ + "]";
    };
    _proto.trace = function trace$1(enterBreakPoint) {
    };
    return _createClass(Reaction, [{
            key: "isDisposed",
            get: function get() {
                return getFlag(this.flags_, Reaction.isDisposedMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Reaction.isDisposedMask_, newValue);
            }
        }, {
            key: "isScheduled",
            get: function get() {
                return getFlag(this.flags_, Reaction.isScheduledMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Reaction.isScheduledMask_, newValue);
            }
        }, {
            key: "isTrackPending",
            get: function get() {
                return getFlag(this.flags_, Reaction.isTrackPendingMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Reaction.isTrackPendingMask_, newValue);
            }
        }, {
            key: "isRunning",
            get: function get() {
                return getFlag(this.flags_, Reaction.isRunningMask_);
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Reaction.isRunningMask_, newValue);
            }
        }, {
            key: "diffValue",
            get: function get() {
                return getFlag(this.flags_, Reaction.diffValueMask_) ? 1 : 0;
            },
            set: function set(newValue) {
                this.flags_ = setFlag(this.flags_, Reaction.diffValueMask_, newValue === 1 ? true : false);
            }
        }]);
}();
Reaction.isDisposedMask_ = 1;
Reaction.isScheduledMask_ = 2;
Reaction.isTrackPendingMask_ = 4;
Reaction.isRunningMask_ = 8;
Reaction.diffValueMask_ = 16;
/**
 * Magic number alert!
 * Defines within how many times a reaction is allowed to re-trigger itself
 * until it is assumed that this is gonna be a never ending loop...
 */
var MAX_REACTION_ITERATIONS = 100;
var reactionScheduler = function reactionScheduler(f) {
    return f();
};
function runReactions() {
    // Trampolining, if runReactions are already running, new reactions will be picked up
    if (globalState.inBatch > 0 || globalState.isRunningReactions) {
        return;
    }
    reactionScheduler(runReactionsHelper);
}
function runReactionsHelper() {
    globalState.isRunningReactions = true;
    var allReactions = globalState.pendingReactions;
    var iterations = 0;
    // While running reactions, new reactions might be triggered.
    // Hence we work with two variables and check whether
    // we converge to no remaining reactions after a while.
    while (allReactions.length > 0) {
        if (++iterations === MAX_REACTION_ITERATIONS) {
            console.error("[mobx] cycle in reaction: " + allReactions[0]);
            allReactions.splice(0); // clear reactions
        }
        var remainingReactions = allReactions.splice(0);
        for (var i = 0, l = remainingReactions.length; i < l; i++) {
            remainingReactions[i].runReaction_();
        }
    }
    globalState.isRunningReactions = false;
}
var isReaction = /*#__PURE__*/ createInstanceofPredicate("Reaction", Reaction);
function isSpyEnabled() {
    return NODE_ENV !== "production";
}
function spyReport(event) {
    {
        return;
    } // dead code elimination can do the rest
}
function spyReportStart(event) {
    {
        return;
    }
}
function spyReportEnd(change) {
    {
        return;
    }
}
function spy(listener) {
    {
        console.warn("[mobx.spy] Is a no-op in production builds");
        return function () { };
    }
}
var ACTION = "action";
var ACTION_BOUND = "action.bound";
var AUTOACTION = "autoAction";
var AUTOACTION_BOUND = "autoAction.bound";
var DEFAULT_ACTION_NAME = "<unnamed action>";
var actionAnnotation = /*#__PURE__*/ createActionAnnotation(ACTION);
var actionBoundAnnotation = /*#__PURE__*/ createActionAnnotation(ACTION_BOUND, {
    bound: true
});
var autoActionAnnotation = /*#__PURE__*/ createActionAnnotation(AUTOACTION, {
    autoAction: true
});
var autoActionBoundAnnotation = /*#__PURE__*/ createActionAnnotation(AUTOACTION_BOUND, {
    autoAction: true,
    bound: true
});
function createActionFactory(autoAction) {
    var res = function action(arg1, arg2) {
        // action(fn() {})
        if (isFunction(arg1)) {
            return createAction(arg1.name || DEFAULT_ACTION_NAME, arg1, autoAction);
        }
        // action("name", fn() {})
        if (isFunction(arg2)) {
            return createAction(arg1, arg2, autoAction);
        }
        // @action (2022.3 Decorators)
        if (is20223Decorator(arg2)) {
            return (autoAction ? autoActionAnnotation : actionAnnotation).decorate_20223_(arg1, arg2);
        }
        // @action
        if (isStringish(arg2)) {
            return storeAnnotation(arg1, arg2, autoAction ? autoActionAnnotation : actionAnnotation);
        }
        // action("name") & @action("name")
        if (isStringish(arg1)) {
            return createDecoratorAnnotation(createActionAnnotation(autoAction ? AUTOACTION : ACTION, {
                name: arg1,
                autoAction: autoAction
            }));
        }
    };
    return res;
}
var action = /*#__PURE__*/ createActionFactory(false);
Object.assign(action, actionAnnotation);
var autoAction = /*#__PURE__*/ createActionFactory(true);
Object.assign(autoAction, autoActionAnnotation);
action.bound = /*#__PURE__*/ createDecoratorAnnotation(actionBoundAnnotation);
autoAction.bound = /*#__PURE__*/ createDecoratorAnnotation(autoActionBoundAnnotation);
function runInAction(fn) {
    return executeAction(fn.name || DEFAULT_ACTION_NAME, false, fn, this, undefined);
}
function isAction(thing) {
    return isFunction(thing) && thing.isMobxAction === true;
}
/**
 * Creates a named reactive view and keeps it alive, so that the view is always
 * updated if one of the dependencies changes, even when the view is not further used by something else.
 * @param view The reactive view
 * @returns disposer function, which can be used to stop the view from being updated in the future.
 */
function autorun(view, opts) {
    var _opts$name, _opts, _opts2, _opts3;
    if (opts === void 0) {
        opts = EMPTY_OBJECT;
    }
    var name = (_opts$name = (_opts = opts) == null ? void 0 : _opts.name) != null ? _opts$name : "Autorun";
    var runSync = !opts.scheduler && !opts.delay;
    var reaction;
    if (runSync) {
        // normal autorun
        reaction = new Reaction(name, function () {
            this.track(reactionRunner);
        }, opts.onError, opts.requiresObservable);
    }
    else {
        var scheduler = createSchedulerFromOptions(opts);
        // debounced autorun
        var isScheduled = false;
        reaction = new Reaction(name, function () {
            if (!isScheduled) {
                isScheduled = true;
                scheduler(function () {
                    isScheduled = false;
                    if (!reaction.isDisposed) {
                        reaction.track(reactionRunner);
                    }
                });
            }
        }, opts.onError, opts.requiresObservable);
    }
    function reactionRunner() {
        view(reaction);
    }
    if (!((_opts2 = opts) != null && (_opts2 = _opts2.signal) != null && _opts2.aborted)) {
        reaction.schedule_();
    }
    return reaction.getDisposer_((_opts3 = opts) == null ? void 0 : _opts3.signal);
}
var run = function run(f) {
    return f();
};
function createSchedulerFromOptions(opts) {
    return opts.scheduler ? opts.scheduler : opts.delay ? function (f) {
        return setTimeout(f, opts.delay);
    } : run;
}
function reaction(expression, effect, opts) {
    var _opts$name2, _opts4, _opts5;
    if (opts === void 0) {
        opts = EMPTY_OBJECT;
    }
    var name = (_opts$name2 = opts.name) != null ? _opts$name2 : "Reaction";
    var effectAction = action(name, opts.onError ? wrapErrorHandler(opts.onError, effect) : effect);
    var runSync = !opts.scheduler && !opts.delay;
    var scheduler = createSchedulerFromOptions(opts);
    var firstTime = true;
    var isScheduled = false;
    var value;
    var equals = opts.compareStructural ? comparer.structural : opts.equals || comparer["default"];
    var r = new Reaction(name, function () {
        if (firstTime || runSync) {
            reactionRunner();
        }
        else if (!isScheduled) {
            isScheduled = true;
            scheduler(reactionRunner);
        }
    }, opts.onError, opts.requiresObservable);
    function reactionRunner() {
        isScheduled = false;
        if (r.isDisposed) {
            return;
        }
        var changed = false;
        var oldValue = value;
        r.track(function () {
            var nextValue = allowStateChanges(false, function () {
                return expression(r);
            });
            changed = firstTime || !equals(value, nextValue);
            value = nextValue;
        });
        if (firstTime && opts.fireImmediately) {
            effectAction(value, oldValue, r);
        }
        else if (!firstTime && changed) {
            effectAction(value, oldValue, r);
        }
        firstTime = false;
    }
    if (!((_opts4 = opts) != null && (_opts4 = _opts4.signal) != null && _opts4.aborted)) {
        r.schedule_();
    }
    return r.getDisposer_((_opts5 = opts) == null ? void 0 : _opts5.signal);
}
function wrapErrorHandler(errorHandler, baseFn) {
    return function () {
        try {
            return baseFn.apply(this, arguments);
        }
        catch (e) {
            errorHandler.call(this, e);
        }
    };
}
var ON_BECOME_OBSERVED = "onBO";
var ON_BECOME_UNOBSERVED = "onBUO";
function onBecomeObserved(thing, arg2, arg3) {
    return interceptHook(ON_BECOME_OBSERVED, thing, arg2, arg3);
}
function onBecomeUnobserved(thing, arg2, arg3) {
    return interceptHook(ON_BECOME_UNOBSERVED, thing, arg2, arg3);
}
function interceptHook(hook, thing, arg2, arg3) {
    var atom = getAtom(thing);
    var cb = isFunction(arg3) ? arg3 : arg2;
    var listenersKey = hook + "L";
    if (atom[listenersKey]) {
        atom[listenersKey].add(cb);
    }
    else {
        atom[listenersKey] = new Set([cb]);
    }
    return function () {
        var hookListeners = atom[listenersKey];
        if (hookListeners) {
            hookListeners["delete"](cb);
            if (hookListeners.size === 0) {
                delete atom[listenersKey];
            }
        }
    };
}
function extendObservable(target, properties, annotations, options) {
    // Pull descriptors first, so we don't have to deal with props added by administration ($mobx)
    var descriptors = getOwnPropertyDescriptors(properties);
    initObservable(function () {
        var adm = asObservableObject(target, options)[$mobx];
        ownKeys(descriptors).forEach(function (key) {
            adm.extend_(key, descriptors[key], 
            // must pass "undefined" for { key: undefined }
            !annotations ? true : key in annotations ? annotations[key] : true);
        });
    });
    return target;
}
var generatorId = 0;
function FlowCancellationError() {
    this.message = "FLOW_CANCELLED";
}
FlowCancellationError.prototype = /*#__PURE__*/ Object.create(Error.prototype);
var flowAnnotation = /*#__PURE__*/ createFlowAnnotation("flow");
var flowBoundAnnotation = /*#__PURE__*/ createFlowAnnotation("flow.bound", {
    bound: true
});
var flow = /*#__PURE__*/ Object.assign(function flow(arg1, arg2) {
    // @flow (2022.3 Decorators)
    if (is20223Decorator(arg2)) {
        return flowAnnotation.decorate_20223_(arg1, arg2);
    }
    // @flow
    if (isStringish(arg2)) {
        return storeAnnotation(arg1, arg2, flowAnnotation);
    }
    var generator = arg1;
    var name = generator.name || "<unnamed flow>";
    // Implementation based on https://github.com/tj/co/blob/master/index.js
    var res = function res() {
        var ctx = this;
        var args = arguments;
        var runId = ++generatorId;
        var gen = action(name + " - runid: " + runId + " - init", generator).apply(ctx, args);
        var rejector;
        var pendingPromise = undefined;
        var promise = new Promise(function (resolve, reject) {
            var stepId = 0;
            rejector = reject;
            function onFulfilled(res) {
                pendingPromise = undefined;
                var ret;
                try {
                    ret = action(name + " - runid: " + runId + " - yield " + stepId++, gen.next).call(gen, res);
                }
                catch (e) {
                    return reject(e);
                }
                next(ret);
            }
            function onRejected(err) {
                pendingPromise = undefined;
                var ret;
                try {
                    ret = action(name + " - runid: " + runId + " - yield " + stepId++, gen["throw"]).call(gen, err);
                }
                catch (e) {
                    return reject(e);
                }
                next(ret);
            }
            function next(ret) {
                if (isFunction(ret == null ? void 0 : ret.then)) {
                    // an async iterator
                    ret.then(next, reject);
                    return;
                }
                if (ret.done) {
                    return resolve(ret.value);
                }
                pendingPromise = Promise.resolve(ret.value);
                return pendingPromise.then(onFulfilled, onRejected);
            }
            onFulfilled(undefined); // kick off the process
        });
        promise.cancel = action(name + " - runid: " + runId + " - cancel", function () {
            try {
                if (pendingPromise) {
                    cancelPromise(pendingPromise);
                }
                // Finally block can return (or yield) stuff..
                var _res = gen["return"](undefined);
                // eat anything that promise would do, it's cancelled!
                var yieldedPromise = Promise.resolve(_res.value);
                yieldedPromise.then(noop, noop);
                cancelPromise(yieldedPromise); // maybe it can be cancelled :)
                // reject our original promise
                rejector(new FlowCancellationError());
            }
            catch (e) {
                rejector(e); // there could be a throwing finally block
            }
        });
        return promise;
    };
    res.isMobXFlow = true;
    return res;
}, flowAnnotation);
flow.bound = /*#__PURE__*/ createDecoratorAnnotation(flowBoundAnnotation);
function cancelPromise(promise) {
    if (isFunction(promise.cancel)) {
        promise.cancel();
    }
}
function isFlow(fn) {
    return (fn == null ? void 0 : fn.isMobXFlow) === true;
}
function _isComputed(value, property) {
    {
        return isComputedValue(value);
    }
}
function isComputed(value) {
    return _isComputed(value);
}
function _isObservable(value, property) {
    if (!value) {
        return false;
    }
    // For first check, see #701
    return isObservableObject$1(value) || !!value[$mobx] || isAtom(value) || isReaction(value) || isComputedValue(value);
}
function isObservable(value) {
    return _isObservable(value);
}
function apiOwnKeys(obj) {
    if (isObservableObject$1(obj)) {
        return obj[$mobx].ownKeys_();
    }
    die(38);
}
function observe(thing, propOrCb, cbOrFire, fireImmediately) {
    if (isFunction(cbOrFire)) {
        return observeObservableProperty(thing, propOrCb, cbOrFire, fireImmediately);
    }
    else {
        return observeObservable(thing, propOrCb, cbOrFire);
    }
}
function observeObservable(thing, listener, fireImmediately) {
    return getAdministration(thing).observe_(listener, fireImmediately);
}
function observeObservableProperty(thing, property, listener, fireImmediately) {
    return getAdministration(thing, property).observe_(listener, fireImmediately);
}
function cache(map, key, value) {
    map.set(key, value);
    return value;
}
function toJSHelper(source, __alreadySeen) {
    if (source == null || typeof source !== "object" || source instanceof Date || !isObservable(source)) {
        return source;
    }
    if (isObservableValue(source) || isComputedValue(source)) {
        return toJSHelper(source.get(), __alreadySeen);
    }
    if (__alreadySeen.has(source)) {
        return __alreadySeen.get(source);
    }
    if (isObservableArray(source)) {
        var res = cache(__alreadySeen, source, new Array(source.length));
        source.forEach(function (value, idx) {
            res[idx] = toJSHelper(value, __alreadySeen);
        });
        return res;
    }
    if (isObservableSet(source)) {
        var _res = cache(__alreadySeen, source, new Set());
        source.forEach(function (value) {
            _res.add(toJSHelper(value, __alreadySeen));
        });
        return _res;
    }
    if (isObservableMap(source)) {
        var _res2 = cache(__alreadySeen, source, new Map());
        source.forEach(function (value, key) {
            _res2.set(key, toJSHelper(value, __alreadySeen));
        });
        return _res2;
    }
    else {
        // must be observable object
        var _res3 = cache(__alreadySeen, source, {});
        apiOwnKeys(source).forEach(function (key) {
            if (objectPrototype.propertyIsEnumerable.call(source, key)) {
                _res3[key] = toJSHelper(source[key], __alreadySeen);
            }
        });
        return _res3;
    }
}
/**
 * Recursively converts an observable to it's non-observable native counterpart.
 * It does NOT recurse into non-observables, these are left as they are, even if they contain observables.
 * Computed and other non-enumerable properties are completely ignored.
 * Complex scenarios require custom solution, eg implementing `toJSON` or using `serializr` lib.
 */
function toJS(source, options) {
    return toJSHelper(source, new Map());
}
/**
 * During a transaction no views are updated until the end of the transaction.
 * The transaction will be run synchronously nonetheless.
 *
 * @param action a function that updates some reactive state
 * @returns any value that was returned by the 'action' parameter.
 */
function transaction(action, thisArg) {
    if (thisArg === void 0) {
        thisArg = undefined;
    }
    startBatch();
    try {
        return action.apply(thisArg);
    }
    finally {
        endBatch();
    }
}
function getAdm(target) {
    return target[$mobx];
}
// Optimization: we don't need the intermediate objects and could have a completely custom administration for DynamicObjects,
// and skip either the internal values map, or the base object with its property descriptors!
var objectProxyTraps = {
    has: function has(target, name) {
        return getAdm(target).has_(name);
    },
    get: function get(target, name) {
        return getAdm(target).get_(name);
    },
    set: function set(target, name, value) {
        var _getAdm$set_;
        if (!isStringish(name)) {
            return false;
        }
        // null (intercepted) -> true (success)
        return (_getAdm$set_ = getAdm(target).set_(name, value, true)) != null ? _getAdm$set_ : true;
    },
    deleteProperty: function deleteProperty(target, name) {
        var _getAdm$delete_;
        if (!isStringish(name)) {
            return false;
        }
        // null (intercepted) -> true (success)
        return (_getAdm$delete_ = getAdm(target).delete_(name, true)) != null ? _getAdm$delete_ : true;
    },
    defineProperty: function defineProperty(target, name, descriptor) {
        var _getAdm$definePropert;
        // null (intercepted) -> true (success)
        return (_getAdm$definePropert = getAdm(target).defineProperty_(name, descriptor)) != null ? _getAdm$definePropert : true;
    },
    ownKeys: function ownKeys(target) {
        return getAdm(target).ownKeys_();
    },
    preventExtensions: function preventExtensions(target) {
        die(13);
    }
};
function asDynamicObservableObject(target, options) {
    var _target$$mobx, _target$$mobx$proxy_;
    assertProxies();
    target = asObservableObject(target, options);
    return (_target$$mobx$proxy_ = (_target$$mobx = target[$mobx]).proxy_) != null ? _target$$mobx$proxy_ : _target$$mobx.proxy_ = new Proxy(target, objectProxyTraps);
}
function hasInterceptors(interceptable) {
    return interceptable.interceptors_ !== undefined && interceptable.interceptors_.length > 0;
}
function registerInterceptor(interceptable, handler) {
    var interceptors = interceptable.interceptors_ || (interceptable.interceptors_ = []);
    interceptors.push(handler);
    return once(function () {
        var idx = interceptors.indexOf(handler);
        if (idx !== -1) {
            interceptors.splice(idx, 1);
        }
    });
}
function interceptChange(interceptable, change) {
    var prevU = untrackedStart();
    try {
        // Interceptor can modify the array, copy it to avoid concurrent modification, see #1950
        var interceptors = [].concat(interceptable.interceptors_ || []);
        for (var i = 0, l = interceptors.length; i < l; i++) {
            change = interceptors[i](change);
            if (change && !change.type) {
                die(14);
            }
            if (!change) {
                break;
            }
        }
        return change;
    }
    finally {
        untrackedEnd(prevU);
    }
}
function hasListeners(listenable) {
    return listenable.changeListeners_ !== undefined && listenable.changeListeners_.length > 0;
}
function registerListener(listenable, handler) {
    var listeners = listenable.changeListeners_ || (listenable.changeListeners_ = []);
    listeners.push(handler);
    return once(function () {
        var idx = listeners.indexOf(handler);
        if (idx !== -1) {
            listeners.splice(idx, 1);
        }
    });
}
function notifyListeners(listenable, change) {
    var prevU = untrackedStart();
    var listeners = listenable.changeListeners_;
    if (!listeners) {
        return;
    }
    listeners = listeners.slice();
    for (var i = 0, l = listeners.length; i < l; i++) {
        listeners[i](change);
    }
    untrackedEnd(prevU);
}
function makeObservable(target, annotations, options) {
    initObservable(function () {
        var _annotations;
        var adm = asObservableObject(target, options)[$mobx];
        if (NODE_ENV !== "production" && annotations && target[storedAnnotationsSymbol]) ;
        // Default to decorators
        (_annotations = annotations) != null ? _annotations : annotations = collectStoredAnnotations(target);
        // Annotate
        ownKeys(annotations).forEach(function (key) {
            return adm.make_(key, annotations[key]);
        });
    });
    return target;
}
var SPLICE = "splice";
var UPDATE = "update";
var MAX_SPLICE_SIZE = 10000; // See e.g. https://github.com/mobxjs/mobx/issues/859
var arrayTraps = {
    get: function get(target, name) {
        var adm = target[$mobx];
        if (name === $mobx) {
            return adm;
        }
        if (name === "length") {
            return adm.getArrayLength_();
        }
        if (typeof name === "string" && !isNaN(name)) {
            return adm.get_(parseInt(name));
        }
        if (hasProp(arrayExtensions, name)) {
            return arrayExtensions[name];
        }
        return target[name];
    },
    set: function set(target, name, value) {
        var adm = target[$mobx];
        if (name === "length") {
            adm.setArrayLength_(value);
        }
        if (typeof name === "symbol" || isNaN(name)) {
            target[name] = value;
        }
        else {
            // numeric string
            adm.set_(parseInt(name), value);
        }
        return true;
    },
    preventExtensions: function preventExtensions() {
        die(15);
    }
};
var ObservableArrayAdministration = /*#__PURE__*/ function () {
    function ObservableArrayAdministration(name, enhancer, owned_, legacyMode_) {
        if (name === void 0) {
            name = "ObservableArray";
        }
        this.owned_ = void 0;
        this.legacyMode_ = void 0;
        this.atom_ = void 0;
        this.values_ = [];
        // this is the prop that gets proxied, so can't replace it!
        this.interceptors_ = void 0;
        this.changeListeners_ = void 0;
        this.enhancer_ = void 0;
        this.dehancer = void 0;
        this.proxy_ = void 0;
        this.lastKnownLength_ = 0;
        this.owned_ = owned_;
        this.legacyMode_ = legacyMode_;
        this.atom_ = new Atom(name);
        this.enhancer_ = function (newV, oldV) {
            return enhancer(newV, oldV, "ObservableArray[..]");
        };
    }
    var _proto = ObservableArrayAdministration.prototype;
    _proto.dehanceValue_ = function dehanceValue_(value) {
        if (this.dehancer !== undefined) {
            return this.dehancer(value);
        }
        return value;
    };
    _proto.dehanceValues_ = function dehanceValues_(values) {
        if (this.dehancer !== undefined && values.length > 0) {
            return values.map(this.dehancer);
        }
        return values;
    };
    _proto.intercept_ = function intercept_(handler) {
        return registerInterceptor(this, handler);
    };
    _proto.observe_ = function observe_(listener, fireImmediately) {
        if (fireImmediately === void 0) {
            fireImmediately = false;
        }
        if (fireImmediately) {
            listener({
                observableKind: "array",
                object: this.proxy_,
                debugObjectName: this.atom_.name_,
                type: "splice",
                index: 0,
                added: this.values_.slice(),
                addedCount: this.values_.length,
                removed: [],
                removedCount: 0
            });
        }
        return registerListener(this, listener);
    };
    _proto.getArrayLength_ = function getArrayLength_() {
        this.atom_.reportObserved();
        return this.values_.length;
    };
    _proto.setArrayLength_ = function setArrayLength_(newLength) {
        if (typeof newLength !== "number" || isNaN(newLength) || newLength < 0) {
            die("Out of range: " + newLength);
        }
        var currentLength = this.values_.length;
        if (newLength === currentLength) {
            return;
        }
        else if (newLength > currentLength) {
            var newItems = new Array(newLength - currentLength);
            for (var i = 0; i < newLength - currentLength; i++) {
                newItems[i] = undefined;
            } // No Array.fill everywhere...
            this.spliceWithArray_(currentLength, 0, newItems);
        }
        else {
            this.spliceWithArray_(newLength, currentLength - newLength);
        }
    };
    _proto.updateArrayLength_ = function updateArrayLength_(oldLength, delta) {
        if (oldLength !== this.lastKnownLength_) {
            die(16);
        }
        this.lastKnownLength_ += delta;
        if (this.legacyMode_ && delta > 0) {
            reserveArrayBuffer(oldLength + delta + 1);
        }
    };
    _proto.spliceWithArray_ = function spliceWithArray_(index, deleteCount, newItems) {
        var _this = this;
        checkIfStateModificationsAreAllowed(this.atom_);
        var length = this.values_.length;
        if (index === undefined) {
            index = 0;
        }
        else if (index > length) {
            index = length;
        }
        else if (index < 0) {
            index = Math.max(0, length + index);
        }
        if (arguments.length === 1) {
            deleteCount = length - index;
        }
        else if (deleteCount === undefined || deleteCount === null) {
            deleteCount = 0;
        }
        else {
            deleteCount = Math.max(0, Math.min(deleteCount, length - index));
        }
        if (newItems === undefined) {
            newItems = EMPTY_ARRAY;
        }
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                object: this.proxy_,
                type: SPLICE,
                index: index,
                removedCount: deleteCount,
                added: newItems
            });
            if (!change) {
                return EMPTY_ARRAY;
            }
            deleteCount = change.removedCount;
            newItems = change.added;
        }
        newItems = newItems.length === 0 ? newItems : newItems.map(function (v) {
            return _this.enhancer_(v, undefined);
        });
        if (this.legacyMode_ || NODE_ENV !== "production") {
            var lengthDelta = newItems.length - deleteCount;
            this.updateArrayLength_(length, lengthDelta); // checks if internal array wasn't modified
        }
        var res = this.spliceItemsIntoValues_(index, deleteCount, newItems);
        if (deleteCount !== 0 || newItems.length !== 0) {
            this.notifyArraySplice_(index, newItems, res);
        }
        return this.dehanceValues_(res);
    };
    _proto.spliceItemsIntoValues_ = function spliceItemsIntoValues_(index, deleteCount, newItems) {
        if (newItems.length < MAX_SPLICE_SIZE) {
            var _this$values_;
            return (_this$values_ = this.values_).splice.apply(_this$values_, [index, deleteCount].concat(newItems));
        }
        else {
            // The items removed by the splice
            var res = this.values_.slice(index, index + deleteCount);
            // The items that that should remain at the end of the array
            var oldItems = this.values_.slice(index + deleteCount);
            // New length is the previous length + addition count - deletion count
            this.values_.length += newItems.length - deleteCount;
            for (var i = 0; i < newItems.length; i++) {
                this.values_[index + i] = newItems[i];
            }
            for (var _i = 0; _i < oldItems.length; _i++) {
                this.values_[index + newItems.length + _i] = oldItems[_i];
            }
            return res;
        }
    };
    _proto.notifyArrayChildUpdate_ = function notifyArrayChildUpdate_(index, newValue, oldValue) {
        var notifySpy = !this.owned_ && isSpyEnabled();
        var notify = hasListeners(this);
        var change = notify || notifySpy ? {
            observableKind: "array",
            object: this.proxy_,
            type: UPDATE,
            debugObjectName: this.atom_.name_,
            index: index,
            newValue: newValue,
            oldValue: oldValue
        } : null;
        this.atom_.reportChanged();
        if (notify) {
            notifyListeners(this, change);
        }
    };
    _proto.notifyArraySplice_ = function notifyArraySplice_(index, added, removed) {
        var notifySpy = !this.owned_ && isSpyEnabled();
        var notify = hasListeners(this);
        var change = notify || notifySpy ? {
            observableKind: "array",
            object: this.proxy_,
            debugObjectName: this.atom_.name_,
            type: SPLICE,
            index: index,
            removed: removed,
            added: added,
            removedCount: removed.length,
            addedCount: added.length
        } : null;
        this.atom_.reportChanged();
        // conform: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/observe
        if (notify) {
            notifyListeners(this, change);
        }
    };
    _proto.get_ = function get_(index) {
        if (this.legacyMode_ && index >= this.values_.length) {
            console.warn("[mobx] Out of bounds read: " + index);
            return undefined;
        }
        this.atom_.reportObserved();
        return this.dehanceValue_(this.values_[index]);
    };
    _proto.set_ = function set_(index, newValue) {
        var values = this.values_;
        if (this.legacyMode_ && index > values.length) {
            // out of bounds
            die(17, index, values.length);
        }
        if (index < values.length) {
            // update at index in range
            checkIfStateModificationsAreAllowed(this.atom_);
            var oldValue = values[index];
            if (hasInterceptors(this)) {
                var change = interceptChange(this, {
                    type: UPDATE,
                    object: this.proxy_,
                    // since "this" is the real array we need to pass its proxy
                    index: index,
                    newValue: newValue
                });
                if (!change) {
                    return;
                }
                newValue = change.newValue;
            }
            newValue = this.enhancer_(newValue, oldValue);
            var changed = newValue !== oldValue;
            if (changed) {
                values[index] = newValue;
                this.notifyArrayChildUpdate_(index, newValue, oldValue);
            }
        }
        else {
            // For out of bound index, we don't create an actual sparse array,
            // but rather fill the holes with undefined (same as setArrayLength_).
            // This could be considered a bug.
            var newItems = new Array(index + 1 - values.length);
            for (var i = 0; i < newItems.length - 1; i++) {
                newItems[i] = undefined;
            } // No Array.fill everywhere...
            newItems[newItems.length - 1] = newValue;
            this.spliceWithArray_(values.length, 0, newItems);
        }
    };
    return ObservableArrayAdministration;
}();
function createObservableArray(initialValues, enhancer, name, owned) {
    if (name === void 0) {
        name = "ObservableArray";
    }
    if (owned === void 0) {
        owned = false;
    }
    assertProxies();
    return initObservable(function () {
        var adm = new ObservableArrayAdministration(name, enhancer, owned, false);
        addHiddenFinalProp(adm.values_, $mobx, adm);
        var proxy = new Proxy(adm.values_, arrayTraps);
        adm.proxy_ = proxy;
        if (initialValues && initialValues.length) {
            adm.spliceWithArray_(0, 0, initialValues);
        }
        return proxy;
    });
}
// eslint-disable-next-line
var arrayExtensions = {
    clear: function clear() {
        return this.splice(0);
    },
    replace: function replace(newItems) {
        var adm = this[$mobx];
        return adm.spliceWithArray_(0, adm.values_.length, newItems);
    },
    // Used by JSON.stringify
    toJSON: function toJSON() {
        return this.slice();
    },
    /*
     * functions that do alter the internal structure of the array, (based on lib.es6.d.ts)
     * since these functions alter the inner structure of the array, the have side effects.
     * Because the have side effects, they should not be used in computed function,
     * and for that reason the do not call dependencyState.notifyObserved
     */
    splice: function splice(index, deleteCount) {
        for (var _len = arguments.length, newItems = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) {
            newItems[_key - 2] = arguments[_key];
        }
        var adm = this[$mobx];
        switch (arguments.length) {
            case 0:
                return [];
            case 1:
                return adm.spliceWithArray_(index);
            case 2:
                return adm.spliceWithArray_(index, deleteCount);
        }
        return adm.spliceWithArray_(index, deleteCount, newItems);
    },
    spliceWithArray: function spliceWithArray(index, deleteCount, newItems) {
        return this[$mobx].spliceWithArray_(index, deleteCount, newItems);
    },
    push: function push() {
        var adm = this[$mobx];
        for (var _len2 = arguments.length, items = new Array(_len2), _key2 = 0; _key2 < _len2; _key2++) {
            items[_key2] = arguments[_key2];
        }
        adm.spliceWithArray_(adm.values_.length, 0, items);
        return adm.values_.length;
    },
    pop: function pop() {
        return this.splice(Math.max(this[$mobx].values_.length - 1, 0), 1)[0];
    },
    shift: function shift() {
        return this.splice(0, 1)[0];
    },
    unshift: function unshift() {
        var adm = this[$mobx];
        for (var _len3 = arguments.length, items = new Array(_len3), _key3 = 0; _key3 < _len3; _key3++) {
            items[_key3] = arguments[_key3];
        }
        adm.spliceWithArray_(0, 0, items);
        return adm.values_.length;
    },
    reverse: function reverse() {
        // reverse by default mutates in place before returning the result
        // which makes it both a 'derivation' and a 'mutation'.
        if (globalState.trackingDerivation) {
            die(37, "reverse");
        }
        this.replace(this.slice().reverse());
        return this;
    },
    sort: function sort() {
        // sort by default mutates in place before returning the result
        // which goes against all good practices. Let's not change the array in place!
        if (globalState.trackingDerivation) {
            die(37, "sort");
        }
        var copy = this.slice();
        copy.sort.apply(copy, arguments);
        this.replace(copy);
        return this;
    },
    remove: function remove(value) {
        var adm = this[$mobx];
        var idx = adm.dehanceValues_(adm.values_).indexOf(value);
        if (idx > -1) {
            this.splice(idx, 1);
            return true;
        }
        return false;
    }
};
/**
 * Wrap function from prototype
 * Without this, everything works as well, but this works
 * faster as everything works on unproxied values
 */
addArrayExtension("at", simpleFunc);
addArrayExtension("concat", simpleFunc);
addArrayExtension("flat", simpleFunc);
addArrayExtension("includes", simpleFunc);
addArrayExtension("indexOf", simpleFunc);
addArrayExtension("join", simpleFunc);
addArrayExtension("lastIndexOf", simpleFunc);
addArrayExtension("slice", simpleFunc);
addArrayExtension("toString", simpleFunc);
addArrayExtension("toLocaleString", simpleFunc);
addArrayExtension("toSorted", simpleFunc);
addArrayExtension("toSpliced", simpleFunc);
addArrayExtension("with", simpleFunc);
// map
addArrayExtension("every", mapLikeFunc);
addArrayExtension("filter", mapLikeFunc);
addArrayExtension("find", mapLikeFunc);
addArrayExtension("findIndex", mapLikeFunc);
addArrayExtension("findLast", mapLikeFunc);
addArrayExtension("findLastIndex", mapLikeFunc);
addArrayExtension("flatMap", mapLikeFunc);
addArrayExtension("forEach", mapLikeFunc);
addArrayExtension("map", mapLikeFunc);
addArrayExtension("some", mapLikeFunc);
addArrayExtension("toReversed", mapLikeFunc);
// reduce
addArrayExtension("reduce", reduceLikeFunc);
addArrayExtension("reduceRight", reduceLikeFunc);
function addArrayExtension(funcName, funcFactory) {
    if (typeof Array.prototype[funcName] === "function") {
        arrayExtensions[funcName] = funcFactory(funcName);
    }
}
// Report and delegate to dehanced array
function simpleFunc(funcName) {
    return function () {
        var adm = this[$mobx];
        adm.atom_.reportObserved();
        var dehancedValues = adm.dehanceValues_(adm.values_);
        return dehancedValues[funcName].apply(dehancedValues, arguments);
    };
}
// Make sure callbacks receive correct array arg #2326
function mapLikeFunc(funcName) {
    return function (callback, thisArg) {
        var _this2 = this;
        var adm = this[$mobx];
        adm.atom_.reportObserved();
        var dehancedValues = adm.dehanceValues_(adm.values_);
        return dehancedValues[funcName](function (element, index) {
            return callback.call(thisArg, element, index, _this2);
        });
    };
}
// Make sure callbacks receive correct array arg #2326
function reduceLikeFunc(funcName) {
    return function () {
        var _this3 = this;
        var adm = this[$mobx];
        adm.atom_.reportObserved();
        var dehancedValues = adm.dehanceValues_(adm.values_);
        // #2432 - reduce behavior depends on arguments.length
        var callback = arguments[0];
        arguments[0] = function (accumulator, currentValue, index) {
            return callback(accumulator, currentValue, index, _this3);
        };
        return dehancedValues[funcName].apply(dehancedValues, arguments);
    };
}
var isObservableArrayAdministration = /*#__PURE__*/ createInstanceofPredicate("ObservableArrayAdministration", ObservableArrayAdministration);
function isObservableArray(thing) {
    return isObject(thing) && isObservableArrayAdministration(thing[$mobx]);
}
var ObservableMapMarker = {};
var ADD = "add";
var DELETE = "delete";
// just extend Map? See also https://gist.github.com/nestharus/13b4d74f2ef4a2f4357dbd3fc23c1e54
// But: https://github.com/mobxjs/mobx/issues/1556
var ObservableMap = /*#__PURE__*/ function () {
    function ObservableMap(initialData, enhancer_, name_) {
        var _this = this;
        if (enhancer_ === void 0) {
            enhancer_ = deepEnhancer;
        }
        if (name_ === void 0) {
            name_ = "ObservableMap";
        }
        this.enhancer_ = void 0;
        this.name_ = void 0;
        this[$mobx] = ObservableMapMarker;
        this.data_ = void 0;
        this.hasMap_ = void 0;
        // hasMap, not hashMap >-).
        this.keysAtom_ = void 0;
        this.interceptors_ = void 0;
        this.changeListeners_ = void 0;
        this.dehancer = void 0;
        this.enhancer_ = enhancer_;
        this.name_ = name_;
        if (!isFunction(Map)) {
            die(18);
        }
        initObservable(function () {
            _this.keysAtom_ = createAtom(NODE_ENV !== "production" ? _this.name_ + ".keys()" : "ObservableMap.keys()");
            _this.data_ = new Map();
            _this.hasMap_ = new Map();
            if (initialData) {
                _this.merge(initialData);
            }
        });
    }
    var _proto = ObservableMap.prototype;
    _proto.has_ = function has_(key) {
        return this.data_.has(key);
    };
    _proto.has = function has(key) {
        var _this2 = this;
        if (!globalState.trackingDerivation) {
            return this.has_(key);
        }
        var entry = this.hasMap_.get(key);
        if (!entry) {
            var newEntry = entry = new ObservableValue(this.has_(key), referenceEnhancer, "ObservableMap.key?", false);
            this.hasMap_.set(key, newEntry);
            onBecomeUnobserved(newEntry, function () {
                return _this2.hasMap_["delete"](key);
            });
        }
        return entry.get();
    };
    _proto.set = function set(key, value) {
        var hasKey = this.has_(key);
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                type: hasKey ? UPDATE : ADD,
                object: this,
                newValue: value,
                name: key
            });
            if (!change) {
                return this;
            }
            value = change.newValue;
        }
        if (hasKey) {
            this.updateValue_(key, value);
        }
        else {
            this.addValue_(key, value);
        }
        return this;
    };
    _proto["delete"] = function _delete(key) {
        var _this3 = this;
        checkIfStateModificationsAreAllowed(this.keysAtom_);
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                type: DELETE,
                object: this,
                name: key
            });
            if (!change) {
                return false;
            }
        }
        if (this.has_(key)) {
            var notifySpy = isSpyEnabled();
            var notify = hasListeners(this);
            var _change = notify || notifySpy ? {
                observableKind: "map",
                debugObjectName: this.name_,
                type: DELETE,
                object: this,
                oldValue: this.data_.get(key).value_,
                name: key
            } : null;
            transaction(function () {
                var _this3$hasMap_$get;
                _this3.keysAtom_.reportChanged();
                (_this3$hasMap_$get = _this3.hasMap_.get(key)) == null || _this3$hasMap_$get.setNewValue_(false);
                var observable = _this3.data_.get(key);
                observable.setNewValue_(undefined);
                _this3.data_["delete"](key);
            });
            if (notify) {
                notifyListeners(this, _change);
            }
            return true;
        }
        return false;
    };
    _proto.updateValue_ = function updateValue_(key, newValue) {
        var observable = this.data_.get(key);
        newValue = observable.prepareNewValue_(newValue);
        if (newValue !== globalState.UNCHANGED) {
            var notifySpy = isSpyEnabled();
            var notify = hasListeners(this);
            var change = notify || notifySpy ? {
                observableKind: "map",
                debugObjectName: this.name_,
                type: UPDATE,
                object: this,
                oldValue: observable.value_,
                name: key,
                newValue: newValue
            } : null;
            observable.setNewValue_(newValue);
            if (notify) {
                notifyListeners(this, change);
            }
        }
    };
    _proto.addValue_ = function addValue_(key, newValue) {
        var _this4 = this;
        checkIfStateModificationsAreAllowed(this.keysAtom_);
        transaction(function () {
            var _this4$hasMap_$get;
            var observable = new ObservableValue(newValue, _this4.enhancer_, "ObservableMap.key", false);
            _this4.data_.set(key, observable);
            newValue = observable.value_; // value might have been changed
            (_this4$hasMap_$get = _this4.hasMap_.get(key)) == null || _this4$hasMap_$get.setNewValue_(true);
            _this4.keysAtom_.reportChanged();
        });
        var notifySpy = isSpyEnabled();
        var notify = hasListeners(this);
        var change = notify || notifySpy ? {
            observableKind: "map",
            debugObjectName: this.name_,
            type: ADD,
            object: this,
            name: key,
            newValue: newValue
        } : null;
        if (notify) {
            notifyListeners(this, change);
        }
    };
    _proto.get = function get(key) {
        if (this.has(key)) {
            return this.dehanceValue_(this.data_.get(key).get());
        }
        return this.dehanceValue_(undefined);
    };
    _proto.dehanceValue_ = function dehanceValue_(value) {
        if (this.dehancer !== undefined) {
            return this.dehancer(value);
        }
        return value;
    };
    _proto.keys = function keys() {
        this.keysAtom_.reportObserved();
        return this.data_.keys();
    };
    _proto.values = function values() {
        var self = this;
        var keys = this.keys();
        return makeIterableForMap({
            next: function next() {
                var _keys$next = keys.next(), done = _keys$next.done, value = _keys$next.value;
                return {
                    done: done,
                    value: done ? undefined : self.get(value)
                };
            }
        });
    };
    _proto.entries = function entries() {
        var self = this;
        var keys = this.keys();
        return makeIterableForMap({
            next: function next() {
                var _keys$next2 = keys.next(), done = _keys$next2.done, value = _keys$next2.value;
                return {
                    done: done,
                    value: done ? undefined : [value, self.get(value)]
                };
            }
        });
    };
    _proto[Symbol.iterator] = function () {
        return this.entries();
    };
    _proto.forEach = function forEach(callback, thisArg) {
        for (var _iterator = _createForOfIteratorHelperLoose(this), _step; !(_step = _iterator()).done;) {
            var _step$value = _step.value, key = _step$value[0], value = _step$value[1];
            callback.call(thisArg, value, key, this);
        }
    };
    _proto.merge = function merge(other) {
        var _this5 = this;
        if (isObservableMap(other)) {
            other = new Map(other);
        }
        transaction(function () {
            if (isPlainObject(other)) {
                getPlainObjectKeys(other).forEach(function (key) {
                    return _this5.set(key, other[key]);
                });
            }
            else if (Array.isArray(other)) {
                other.forEach(function (_ref) {
                    var key = _ref[0], value = _ref[1];
                    return _this5.set(key, value);
                });
            }
            else if (isES6Map(other)) {
                if (!isPlainES6Map(other)) {
                    die(19, other);
                }
                other.forEach(function (value, key) {
                    return _this5.set(key, value);
                });
            }
            else if (other !== null && other !== undefined) {
                die(20, other);
            }
        });
        return this;
    };
    _proto.clear = function clear() {
        var _this6 = this;
        transaction(function () {
            untracked(function () {
                for (var _iterator2 = _createForOfIteratorHelperLoose(_this6.keys()), _step2; !(_step2 = _iterator2()).done;) {
                    var key = _step2.value;
                    _this6["delete"](key);
                }
            });
        });
    };
    _proto.replace = function replace(values) {
        var _this7 = this;
        // Implementation requirements:
        // - respect ordering of replacement map
        // - allow interceptors to run and potentially prevent individual operations
        // - don't recreate observables that already exist in original map (so we don't destroy existing subscriptions)
        // - don't _keysAtom.reportChanged if the keys of resulting map are indentical (order matters!)
        // - note that result map may differ from replacement map due to the interceptors
        transaction(function () {
            // Convert to map so we can do quick key lookups
            var replacementMap = convertToMap(values);
            var orderedData = new Map();
            // Used for optimization
            var keysReportChangedCalled = false;
            // Delete keys that don't exist in replacement map
            // if the key deletion is prevented by interceptor
            // add entry at the beginning of the result map
            for (var _iterator3 = _createForOfIteratorHelperLoose(_this7.data_.keys()), _step3; !(_step3 = _iterator3()).done;) {
                var key = _step3.value;
                // Concurrently iterating/deleting keys
                // iterator should handle this correctly
                if (!replacementMap.has(key)) {
                    var deleted = _this7["delete"](key);
                    // Was the key removed?
                    if (deleted) {
                        // _keysAtom.reportChanged() was already called
                        keysReportChangedCalled = true;
                    }
                    else {
                        // Delete prevented by interceptor
                        var value = _this7.data_.get(key);
                        orderedData.set(key, value);
                    }
                }
            }
            // Merge entries
            for (var _iterator4 = _createForOfIteratorHelperLoose(replacementMap.entries()), _step4; !(_step4 = _iterator4()).done;) {
                var _step4$value = _step4.value, _key = _step4$value[0], _value = _step4$value[1];
                // We will want to know whether a new key is added
                var keyExisted = _this7.data_.has(_key);
                // Add or update value
                _this7.set(_key, _value);
                // The addition could have been prevent by interceptor
                if (_this7.data_.has(_key)) {
                    // The update could have been prevented by interceptor
                    // and also we want to preserve existing values
                    // so use value from _data map (instead of replacement map)
                    var _value2 = _this7.data_.get(_key);
                    orderedData.set(_key, _value2);
                    // Was a new key added?
                    if (!keyExisted) {
                        // _keysAtom.reportChanged() was already called
                        keysReportChangedCalled = true;
                    }
                }
            }
            // Check for possible key order change
            if (!keysReportChangedCalled) {
                if (_this7.data_.size !== orderedData.size) {
                    // If size differs, keys are definitely modified
                    _this7.keysAtom_.reportChanged();
                }
                else {
                    var iter1 = _this7.data_.keys();
                    var iter2 = orderedData.keys();
                    var next1 = iter1.next();
                    var next2 = iter2.next();
                    while (!next1.done) {
                        if (next1.value !== next2.value) {
                            _this7.keysAtom_.reportChanged();
                            break;
                        }
                        next1 = iter1.next();
                        next2 = iter2.next();
                    }
                }
            }
            // Use correctly ordered map
            _this7.data_ = orderedData;
        });
        return this;
    };
    _proto.toString = function toString() {
        return "[object ObservableMap]";
    };
    _proto.toJSON = function toJSON() {
        return Array.from(this);
    };
    /**
     * Observes this object. Triggers for the events 'add', 'update' and 'delete'.
     * See: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/observe
     * for callback details
     */
    _proto.observe_ = function observe_(listener, fireImmediately) {
        return registerListener(this, listener);
    };
    _proto.intercept_ = function intercept_(handler) {
        return registerInterceptor(this, handler);
    };
    return _createClass(ObservableMap, [{
            key: "size",
            get: function get() {
                this.keysAtom_.reportObserved();
                return this.data_.size;
            }
        }, {
            key: Symbol.toStringTag,
            get: function get() {
                return "Map";
            }
        }]);
}();
// eslint-disable-next-line
var isObservableMap = /*#__PURE__*/ createInstanceofPredicate("ObservableMap", ObservableMap);
function makeIterableForMap(iterator) {
    iterator[Symbol.toStringTag] = "MapIterator";
    return makeIterable(iterator);
}
function convertToMap(dataStructure) {
    if (isES6Map(dataStructure) || isObservableMap(dataStructure)) {
        return dataStructure;
    }
    else if (Array.isArray(dataStructure)) {
        return new Map(dataStructure);
    }
    else if (isPlainObject(dataStructure)) {
        var map = new Map();
        for (var key in dataStructure) {
            map.set(key, dataStructure[key]);
        }
        return map;
    }
    else {
        return die(21, dataStructure);
    }
}
var ObservableSetMarker = {};
var ObservableSet = /*#__PURE__*/ function () {
    function ObservableSet(initialData, enhancer, name_) {
        var _this = this;
        if (enhancer === void 0) {
            enhancer = deepEnhancer;
        }
        if (name_ === void 0) {
            name_ = "ObservableSet";
        }
        this.name_ = void 0;
        this[$mobx] = ObservableSetMarker;
        this.data_ = new Set();
        this.atom_ = void 0;
        this.changeListeners_ = void 0;
        this.interceptors_ = void 0;
        this.dehancer = void 0;
        this.enhancer_ = void 0;
        this.name_ = name_;
        if (!isFunction(Set)) {
            die(22);
        }
        this.enhancer_ = function (newV, oldV) {
            return enhancer(newV, oldV, name_);
        };
        initObservable(function () {
            _this.atom_ = createAtom(_this.name_);
            if (initialData) {
                _this.replace(initialData);
            }
        });
    }
    var _proto = ObservableSet.prototype;
    _proto.dehanceValue_ = function dehanceValue_(value) {
        if (this.dehancer !== undefined) {
            return this.dehancer(value);
        }
        return value;
    };
    _proto.clear = function clear() {
        var _this2 = this;
        transaction(function () {
            untracked(function () {
                for (var _iterator = _createForOfIteratorHelperLoose(_this2.data_.values()), _step; !(_step = _iterator()).done;) {
                    var value = _step.value;
                    _this2["delete"](value);
                }
            });
        });
    };
    _proto.forEach = function forEach(callbackFn, thisArg) {
        for (var _iterator2 = _createForOfIteratorHelperLoose(this), _step2; !(_step2 = _iterator2()).done;) {
            var value = _step2.value;
            callbackFn.call(thisArg, value, value, this);
        }
    };
    _proto.add = function add(value) {
        var _this3 = this;
        checkIfStateModificationsAreAllowed(this.atom_);
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                type: ADD,
                object: this,
                newValue: value
            });
            if (!change) {
                return this;
            }
            // implemented reassignment same as it's done for ObservableMap
            value = change.newValue;
        }
        if (!this.has(value)) {
            transaction(function () {
                _this3.data_.add(_this3.enhancer_(value, undefined));
                _this3.atom_.reportChanged();
            });
            var notifySpy = NODE_ENV !== "production";
            var notify = hasListeners(this);
            var _change = notify || notifySpy ? {
                observableKind: "set",
                debugObjectName: this.name_,
                type: ADD,
                object: this,
                newValue: value
            } : null;
            if (notify) {
                notifyListeners(this, _change);
            }
        }
        return this;
    };
    _proto["delete"] = function _delete(value) {
        var _this4 = this;
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                type: DELETE,
                object: this,
                oldValue: value
            });
            if (!change) {
                return false;
            }
        }
        if (this.has(value)) {
            var notifySpy = NODE_ENV !== "production";
            var notify = hasListeners(this);
            var _change2 = notify || notifySpy ? {
                observableKind: "set",
                debugObjectName: this.name_,
                type: DELETE,
                object: this,
                oldValue: value
            } : null;
            transaction(function () {
                _this4.atom_.reportChanged();
                _this4.data_["delete"](value);
            });
            if (notify) {
                notifyListeners(this, _change2);
            }
            return true;
        }
        return false;
    };
    _proto.has = function has(value) {
        this.atom_.reportObserved();
        return this.data_.has(this.dehanceValue_(value));
    };
    _proto.entries = function entries() {
        var values = this.values();
        return makeIterableForSet({
            next: function next() {
                var _values$next = values.next(), value = _values$next.value, done = _values$next.done;
                return !done ? {
                    value: [value, value],
                    done: done
                } : {
                    value: undefined,
                    done: done
                };
            }
        });
    };
    _proto.keys = function keys() {
        return this.values();
    };
    _proto.values = function values() {
        this.atom_.reportObserved();
        var self = this;
        var values = this.data_.values();
        return makeIterableForSet({
            next: function next() {
                var _values$next2 = values.next(), value = _values$next2.value, done = _values$next2.done;
                return !done ? {
                    value: self.dehanceValue_(value),
                    done: done
                } : {
                    value: undefined,
                    done: done
                };
            }
        });
    };
    _proto.intersection = function intersection(otherSet) {
        if (isES6Set(otherSet) && !isObservableSet(otherSet)) {
            return otherSet.intersection(this);
        }
        else {
            var dehancedSet = new Set(this);
            return dehancedSet.intersection(otherSet);
        }
    };
    _proto.union = function union(otherSet) {
        if (isES6Set(otherSet) && !isObservableSet(otherSet)) {
            return otherSet.union(this);
        }
        else {
            var dehancedSet = new Set(this);
            return dehancedSet.union(otherSet);
        }
    };
    _proto.difference = function difference(otherSet) {
        return new Set(this).difference(otherSet);
    };
    _proto.symmetricDifference = function symmetricDifference(otherSet) {
        if (isES6Set(otherSet) && !isObservableSet(otherSet)) {
            return otherSet.symmetricDifference(this);
        }
        else {
            var dehancedSet = new Set(this);
            return dehancedSet.symmetricDifference(otherSet);
        }
    };
    _proto.isSubsetOf = function isSubsetOf(otherSet) {
        return new Set(this).isSubsetOf(otherSet);
    };
    _proto.isSupersetOf = function isSupersetOf(otherSet) {
        return new Set(this).isSupersetOf(otherSet);
    };
    _proto.isDisjointFrom = function isDisjointFrom(otherSet) {
        if (isES6Set(otherSet) && !isObservableSet(otherSet)) {
            return otherSet.isDisjointFrom(this);
        }
        else {
            var dehancedSet = new Set(this);
            return dehancedSet.isDisjointFrom(otherSet);
        }
    };
    _proto.replace = function replace(other) {
        var _this5 = this;
        if (isObservableSet(other)) {
            other = new Set(other);
        }
        transaction(function () {
            if (Array.isArray(other)) {
                _this5.clear();
                other.forEach(function (value) {
                    return _this5.add(value);
                });
            }
            else if (isES6Set(other)) {
                _this5.clear();
                other.forEach(function (value) {
                    return _this5.add(value);
                });
            }
            else if (other !== null && other !== undefined) {
                die("Cannot initialize set from " + other);
            }
        });
        return this;
    };
    _proto.observe_ = function observe_(listener, fireImmediately) {
        return registerListener(this, listener);
    };
    _proto.intercept_ = function intercept_(handler) {
        return registerInterceptor(this, handler);
    };
    _proto.toJSON = function toJSON() {
        return Array.from(this);
    };
    _proto.toString = function toString() {
        return "[object ObservableSet]";
    };
    _proto[Symbol.iterator] = function () {
        return this.values();
    };
    return _createClass(ObservableSet, [{
            key: "size",
            get: function get() {
                this.atom_.reportObserved();
                return this.data_.size;
            }
        }, {
            key: Symbol.toStringTag,
            get: function get() {
                return "Set";
            }
        }]);
}();
// eslint-disable-next-line
var isObservableSet = /*#__PURE__*/ createInstanceofPredicate("ObservableSet", ObservableSet);
function makeIterableForSet(iterator) {
    iterator[Symbol.toStringTag] = "SetIterator";
    return makeIterable(iterator);
}
var descriptorCache = /*#__PURE__*/ Object.create(null);
var REMOVE = "remove";
var ObservableObjectAdministration = /*#__PURE__*/ function () {
    function ObservableObjectAdministration(target_, values_, name_, 
    // Used anytime annotation is not explicitely provided
    defaultAnnotation_) {
        if (values_ === void 0) {
            values_ = new Map();
        }
        if (defaultAnnotation_ === void 0) {
            defaultAnnotation_ = autoAnnotation;
        }
        this.target_ = void 0;
        this.values_ = void 0;
        this.name_ = void 0;
        this.defaultAnnotation_ = void 0;
        this.keysAtom_ = void 0;
        this.changeListeners_ = void 0;
        this.interceptors_ = void 0;
        this.proxy_ = void 0;
        this.isPlainObject_ = void 0;
        this.appliedAnnotations_ = void 0;
        this.pendingKeys_ = void 0;
        this.target_ = target_;
        this.values_ = values_;
        this.name_ = name_;
        this.defaultAnnotation_ = defaultAnnotation_;
        this.keysAtom_ = new Atom("ObservableObject.keys");
        // Optimization: we use this frequently
        this.isPlainObject_ = isPlainObject(this.target_);
    }
    var _proto = ObservableObjectAdministration.prototype;
    _proto.getObservablePropValue_ = function getObservablePropValue_(key) {
        return this.values_.get(key).get();
    };
    _proto.setObservablePropValue_ = function setObservablePropValue_(key, newValue) {
        var observable = this.values_.get(key);
        if (observable instanceof ComputedValue) {
            observable.set(newValue);
            return true;
        }
        // intercept
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                type: UPDATE,
                object: this.proxy_ || this.target_,
                name: key,
                newValue: newValue
            });
            if (!change) {
                return null;
            }
            newValue = change.newValue;
        }
        newValue = observable.prepareNewValue_(newValue);
        // notify spy & observers
        if (newValue !== globalState.UNCHANGED) {
            var notify = hasListeners(this);
            var notifySpy = NODE_ENV !== "production";
            var _change = notify || notifySpy ? {
                type: UPDATE,
                observableKind: "object",
                debugObjectName: this.name_,
                object: this.proxy_ || this.target_,
                oldValue: observable.value_,
                name: key,
                newValue: newValue
            } : null;
            observable.setNewValue_(newValue);
            if (notify) {
                notifyListeners(this, _change);
            }
        }
        return true;
    };
    _proto.get_ = function get_(key) {
        if (globalState.trackingDerivation && !hasProp(this.target_, key)) {
            // Key doesn't exist yet, subscribe for it in case it's added later
            this.has_(key);
        }
        return this.target_[key];
    };
    _proto.set_ = function set_(key, value, proxyTrap) {
        if (proxyTrap === void 0) {
            proxyTrap = false;
        }
        // Don't use .has(key) - we care about own
        if (hasProp(this.target_, key)) {
            // Existing prop
            if (this.values_.has(key)) {
                // Observable (can be intercepted)
                return this.setObservablePropValue_(key, value);
            }
            else if (proxyTrap) {
                // Non-observable - proxy
                return Reflect.set(this.target_, key, value);
            }
            else {
                // Non-observable
                this.target_[key] = value;
                return true;
            }
        }
        else {
            // New prop
            return this.extend_(key, {
                value: value,
                enumerable: true,
                writable: true,
                configurable: true
            }, this.defaultAnnotation_, proxyTrap);
        }
    };
    _proto.has_ = function has_(key) {
        if (!globalState.trackingDerivation) {
            // Skip key subscription outside derivation
            return key in this.target_;
        }
        this.pendingKeys_ || (this.pendingKeys_ = new Map());
        var entry = this.pendingKeys_.get(key);
        if (!entry) {
            entry = new ObservableValue(key in this.target_, referenceEnhancer, "ObservableObject.key?", false);
            this.pendingKeys_.set(key, entry);
        }
        return entry.get();
    };
    _proto.make_ = function make_(key, annotation) {
        if (annotation === true) {
            annotation = this.defaultAnnotation_;
        }
        if (annotation === false) {
            return;
        }
        if (!(key in this.target_)) {
            var _this$target_$storedA;
            // Throw on missing key, except for decorators:
            // Decorator annotations are collected from whole prototype chain.
            // When called from super() some props may not exist yet.
            // However we don't have to worry about missing prop,
            // because the decorator must have been applied to something.
            if ((_this$target_$storedA = this.target_[storedAnnotationsSymbol]) != null && _this$target_$storedA[key]) {
                return; // will be annotated by subclass constructor
            }
            else {
                die(1, annotation.annotationType_, this.name_ + "." + key.toString());
            }
        }
        var source = this.target_;
        while (source && source !== objectPrototype) {
            var descriptor = getDescriptor(source, key);
            if (descriptor) {
                var outcome = annotation.make_(this, key, descriptor, source);
                if (outcome === 0 /* MakeResult.Cancel */) {
                    return;
                }
                if (outcome === 1 /* MakeResult.Break */) {
                    break;
                }
            }
            source = Object.getPrototypeOf(source);
        }
        recordAnnotationApplied(this, annotation, key);
    };
    _proto.extend_ = function extend_(key, descriptor, annotation, proxyTrap) {
        if (proxyTrap === void 0) {
            proxyTrap = false;
        }
        if (annotation === true) {
            annotation = this.defaultAnnotation_;
        }
        if (annotation === false) {
            return this.defineProperty_(key, descriptor, proxyTrap);
        }
        var outcome = annotation.extend_(this, key, descriptor, proxyTrap);
        if (outcome) {
            recordAnnotationApplied(this, annotation, key);
        }
        return outcome;
    };
    _proto.defineProperty_ = function defineProperty_(key, descriptor, proxyTrap) {
        if (proxyTrap === void 0) {
            proxyTrap = false;
        }
        checkIfStateModificationsAreAllowed(this.keysAtom_);
        try {
            startBatch();
            // Delete
            var deleteOutcome = this.delete_(key);
            if (!deleteOutcome) {
                // Failure or intercepted
                return deleteOutcome;
            }
            // ADD interceptor
            if (hasInterceptors(this)) {
                var change = interceptChange(this, {
                    object: this.proxy_ || this.target_,
                    name: key,
                    type: ADD,
                    newValue: descriptor.value
                });
                if (!change) {
                    return null;
                }
                var newValue = change.newValue;
                if (descriptor.value !== newValue) {
                    descriptor = _extends({}, descriptor, {
                        value: newValue
                    });
                }
            }
            // Define
            if (proxyTrap) {
                if (!Reflect.defineProperty(this.target_, key, descriptor)) {
                    return false;
                }
            }
            else {
                defineProperty(this.target_, key, descriptor);
            }
            // Notify
            this.notifyPropertyAddition_(key, descriptor.value);
        }
        finally {
            endBatch();
        }
        return true;
    };
    _proto.defineObservableProperty_ = function defineObservableProperty_(key, value, enhancer, proxyTrap) {
        if (proxyTrap === void 0) {
            proxyTrap = false;
        }
        checkIfStateModificationsAreAllowed(this.keysAtom_);
        try {
            startBatch();
            // Delete
            var deleteOutcome = this.delete_(key);
            if (!deleteOutcome) {
                // Failure or intercepted
                return deleteOutcome;
            }
            // ADD interceptor
            if (hasInterceptors(this)) {
                var change = interceptChange(this, {
                    object: this.proxy_ || this.target_,
                    name: key,
                    type: ADD,
                    newValue: value
                });
                if (!change) {
                    return null;
                }
                value = change.newValue;
            }
            var cachedDescriptor = getCachedObservablePropDescriptor(key);
            var descriptor = {
                configurable: globalState.safeDescriptors ? this.isPlainObject_ : true,
                enumerable: true,
                get: cachedDescriptor.get,
                set: cachedDescriptor.set
            };
            // Define
            if (proxyTrap) {
                if (!Reflect.defineProperty(this.target_, key, descriptor)) {
                    return false;
                }
            }
            else {
                defineProperty(this.target_, key, descriptor);
            }
            var observable = new ObservableValue(value, enhancer, NODE_ENV !== "production" ? this.name_ + "." + key.toString() : "ObservableObject.key", false);
            this.values_.set(key, observable);
            // Notify (value possibly changed by ObservableValue)
            this.notifyPropertyAddition_(key, observable.value_);
        }
        finally {
            endBatch();
        }
        return true;
    };
    _proto.defineComputedProperty_ = function defineComputedProperty_(key, options, proxyTrap) {
        if (proxyTrap === void 0) {
            proxyTrap = false;
        }
        checkIfStateModificationsAreAllowed(this.keysAtom_);
        try {
            startBatch();
            // Delete
            var deleteOutcome = this.delete_(key);
            if (!deleteOutcome) {
                // Failure or intercepted
                return deleteOutcome;
            }
            // ADD interceptor
            if (hasInterceptors(this)) {
                var change = interceptChange(this, {
                    object: this.proxy_ || this.target_,
                    name: key,
                    type: ADD,
                    newValue: undefined
                });
                if (!change) {
                    return null;
                }
            }
            options.name || (options.name = NODE_ENV !== "production" ? this.name_ + "." + key.toString() : "ObservableObject.key");
            options.context = this.proxy_ || this.target_;
            var cachedDescriptor = getCachedObservablePropDescriptor(key);
            var descriptor = {
                configurable: globalState.safeDescriptors ? this.isPlainObject_ : true,
                enumerable: false,
                get: cachedDescriptor.get,
                set: cachedDescriptor.set
            };
            // Define
            if (proxyTrap) {
                if (!Reflect.defineProperty(this.target_, key, descriptor)) {
                    return false;
                }
            }
            else {
                defineProperty(this.target_, key, descriptor);
            }
            this.values_.set(key, new ComputedValue(options));
            // Notify
            this.notifyPropertyAddition_(key, undefined);
        }
        finally {
            endBatch();
        }
        return true;
    };
    _proto.delete_ = function delete_(key, proxyTrap) {
        if (proxyTrap === void 0) {
            proxyTrap = false;
        }
        checkIfStateModificationsAreAllowed(this.keysAtom_);
        // No such prop
        if (!hasProp(this.target_, key)) {
            return true;
        }
        // Intercept
        if (hasInterceptors(this)) {
            var change = interceptChange(this, {
                object: this.proxy_ || this.target_,
                name: key,
                type: REMOVE
            });
            // Cancelled
            if (!change) {
                return null;
            }
        }
        // Delete
        try {
            var _this$pendingKeys_;
            startBatch();
            var notify = hasListeners(this);
            var notifySpy = NODE_ENV !== "production" && isSpyEnabled();
            var observable = this.values_.get(key);
            // Value needed for spies/listeners
            var value = undefined;
            // Optimization: don't pull the value unless we will need it
            if (!observable && (notify || notifySpy)) {
                var _getDescriptor;
                value = (_getDescriptor = getDescriptor(this.target_, key)) == null ? void 0 : _getDescriptor.value;
            }
            // delete prop (do first, may fail)
            if (proxyTrap) {
                if (!Reflect.deleteProperty(this.target_, key)) {
                    return false;
                }
            }
            else {
                delete this.target_[key];
            }
            // Allow re-annotating this field
            if (NODE_ENV !== "production") ;
            // Clear observable
            if (observable) {
                this.values_["delete"](key);
                // for computed, value is undefined
                if (observable instanceof ObservableValue) {
                    value = observable.value_;
                }
                // Notify: autorun(() => obj[key]), see #1796
                propagateChanged(observable);
            }
            // Notify "keys/entries/values" observers
            this.keysAtom_.reportChanged();
            // Notify "has" observers
            // "in" as it may still exist in proto
            (_this$pendingKeys_ = this.pendingKeys_) == null || (_this$pendingKeys_ = _this$pendingKeys_.get(key)) == null || _this$pendingKeys_.set(key in this.target_);
            // Notify spies/listeners
            if (notify || notifySpy) {
                var _change2 = {
                    type: REMOVE,
                    observableKind: "object",
                    object: this.proxy_ || this.target_,
                    debugObjectName: this.name_,
                    oldValue: value,
                    name: key
                };
                if (NODE_ENV !== "production" && notifySpy) ;
                if (notify) {
                    notifyListeners(this, _change2);
                }
                if (NODE_ENV !== "production" && notifySpy) ;
            }
        }
        finally {
            endBatch();
        }
        return true;
    };
    _proto.observe_ = function observe_(callback, fireImmediately) {
        return registerListener(this, callback);
    };
    _proto.intercept_ = function intercept_(handler) {
        return registerInterceptor(this, handler);
    };
    _proto.notifyPropertyAddition_ = function notifyPropertyAddition_(key, value) {
        var _this$pendingKeys_2;
        var notify = hasListeners(this);
        var notifySpy = NODE_ENV !== "production";
        if (notify || notifySpy) {
            var change = notify || notifySpy ? {
                type: ADD,
                observableKind: "object",
                debugObjectName: this.name_,
                object: this.proxy_ || this.target_,
                name: key,
                newValue: value
            } : null;
            if (notify) {
                notifyListeners(this, change);
            }
        }
        (_this$pendingKeys_2 = this.pendingKeys_) == null || (_this$pendingKeys_2 = _this$pendingKeys_2.get(key)) == null || _this$pendingKeys_2.set(true);
        // Notify "keys/entries/values" observers
        this.keysAtom_.reportChanged();
    };
    _proto.ownKeys_ = function ownKeys_() {
        this.keysAtom_.reportObserved();
        return ownKeys(this.target_);
    };
    _proto.keys_ = function keys_() {
        // Returns enumerable && own, but unfortunately keysAtom will report on ANY key change.
        // There is no way to distinguish between Object.keys(object) and Reflect.ownKeys(object) - both are handled by ownKeys trap.
        // We can either over-report in Object.keys(object) or under-report in Reflect.ownKeys(object)
        // We choose to over-report in Object.keys(object), because:
        // - typically it's used with simple data objects
        // - when symbolic/non-enumerable keys are relevant Reflect.ownKeys works as expected
        this.keysAtom_.reportObserved();
        return Object.keys(this.target_);
    };
    return ObservableObjectAdministration;
}();
function asObservableObject(target, options) {
    var _options$name;
    if (hasProp(target, $mobx)) {
        return target;
    }
    var name = (_options$name = options == null ? void 0 : options.name) != null ? _options$name : "ObservableObject";
    var adm = new ObservableObjectAdministration(target, new Map(), String(name), getAnnotationFromOptions(options));
    addHiddenProp(target, $mobx, adm);
    return target;
}
var isObservableObjectAdministration = /*#__PURE__*/ createInstanceofPredicate("ObservableObjectAdministration", ObservableObjectAdministration);
function getCachedObservablePropDescriptor(key) {
    return descriptorCache[key] || (descriptorCache[key] = {
        get: function get() {
            return this[$mobx].getObservablePropValue_(key);
        },
        set: function set(value) {
            return this[$mobx].setObservablePropValue_(key, value);
        }
    });
}
function isObservableObject$1(thing) {
    if (isObject(thing)) {
        return isObservableObjectAdministration(thing[$mobx]);
    }
    return false;
}
function recordAnnotationApplied(adm, annotation, key) {
    var _adm$target_$storedAn;
    // Remove applied decorator annotation so we don't try to apply it again in subclass constructor
    (_adm$target_$storedAn = adm.target_[storedAnnotationsSymbol]) == null || delete _adm$target_$storedAn[key];
}
// Bug in safari 9.* (or iOS 9 safari mobile). See #364
var ENTRY_0 = /*#__PURE__*/ createArrayEntryDescriptor(0);
var safariPrototypeSetterInheritanceBug = /*#__PURE__*/ function () {
    var v = false;
    var p = {};
    Object.defineProperty(p, "0", {
        set: function set() {
            v = true;
        }
    });
    /*#__PURE__*/ Object.create(p)["0"] = 1;
    return v === false;
}();
/**
 * This array buffer contains two lists of properties, so that all arrays
 * can recycle their property definitions, which significantly improves performance of creating
 * properties on the fly.
 */
var OBSERVABLE_ARRAY_BUFFER_SIZE = 0;
// Typescript workaround to make sure ObservableArray extends Array
var StubArray = function StubArray() { };
function inherit(ctor, proto) {
    if (Object.setPrototypeOf) {
        Object.setPrototypeOf(ctor.prototype, proto);
    }
    else if (ctor.prototype.__proto__ !== undefined) {
        ctor.prototype.__proto__ = proto;
    }
    else {
        ctor.prototype = proto;
    }
}
inherit(StubArray, Array.prototype);
// Weex proto freeze protection was here,
// but it is unclear why the hack is need as MobX never changed the prototype
// anyway, so removed it in V6
var LegacyObservableArray = /*#__PURE__*/ function (_StubArray) {
    function LegacyObservableArray(initialValues, enhancer, name, owned) {
        var _this;
        if (name === void 0) {
            name = "ObservableArray";
        }
        if (owned === void 0) {
            owned = false;
        }
        _this = _StubArray.call(this) || this;
        initObservable(function () {
            var adm = new ObservableArrayAdministration(name, enhancer, owned, true);
            adm.proxy_ = _this;
            addHiddenFinalProp(_this, $mobx, adm);
            if (initialValues && initialValues.length) {
                // @ts-ignore
                _this.spliceWithArray(0, 0, initialValues);
            }
            if (safariPrototypeSetterInheritanceBug) {
                // Seems that Safari won't use numeric prototype setter until any * numeric property is
                // defined on the instance. After that it works fine, even if this property is deleted.
                Object.defineProperty(_this, "0", ENTRY_0);
            }
        });
        return _this;
    }
    _inheritsLoose(LegacyObservableArray, _StubArray);
    var _proto = LegacyObservableArray.prototype;
    _proto.concat = function concat() {
        this[$mobx].atom_.reportObserved();
        for (var _len = arguments.length, arrays = new Array(_len), _key = 0; _key < _len; _key++) {
            arrays[_key] = arguments[_key];
        }
        return Array.prototype.concat.apply(this.slice(), 
        //@ts-ignore
        arrays.map(function (a) {
            return isObservableArray(a) ? a.slice() : a;
        }));
    };
    _proto[Symbol.iterator] = function () {
        var self = this;
        var nextIndex = 0;
        return makeIterable({
            next: function next() {
                return nextIndex < self.length ? {
                    value: self[nextIndex++],
                    done: false
                } : {
                    done: true,
                    value: undefined
                };
            }
        });
    };
    return _createClass(LegacyObservableArray, [{
            key: "length",
            get: function get() {
                return this[$mobx].getArrayLength_();
            },
            set: function set(newLength) {
                this[$mobx].setArrayLength_(newLength);
            }
        }, {
            key: Symbol.toStringTag,
            get: function get() {
                return "Array";
            }
        }]);
}(StubArray);
Object.entries(arrayExtensions).forEach(function (_ref) {
    var prop = _ref[0], fn = _ref[1];
    if (prop !== "concat") {
        addHiddenProp(LegacyObservableArray.prototype, prop, fn);
    }
});
function createArrayEntryDescriptor(index) {
    return {
        enumerable: false,
        configurable: true,
        get: function get() {
            return this[$mobx].get_(index);
        },
        set: function set(value) {
            this[$mobx].set_(index, value);
        }
    };
}
function createArrayBufferItem(index) {
    defineProperty(LegacyObservableArray.prototype, "" + index, createArrayEntryDescriptor(index));
}
function reserveArrayBuffer(max) {
    if (max > OBSERVABLE_ARRAY_BUFFER_SIZE) {
        for (var index = OBSERVABLE_ARRAY_BUFFER_SIZE; index < max + 100; index++) {
            createArrayBufferItem(index);
        }
        OBSERVABLE_ARRAY_BUFFER_SIZE = max;
    }
}
reserveArrayBuffer(1000);
function createLegacyArray(initialValues, enhancer, name) {
    return new LegacyObservableArray(initialValues, enhancer, name);
}
function getAtom(thing, property) {
    if (typeof thing === "object" && thing !== null) {
        if (isObservableArray(thing)) {
            if (property !== undefined) {
                die(23);
            }
            return thing[$mobx].atom_;
        }
        if (isObservableSet(thing)) {
            return thing.atom_;
        }
        if (isObservableMap(thing)) {
            if (property === undefined) {
                return thing.keysAtom_;
            }
            var observable = thing.data_.get(property) || thing.hasMap_.get(property);
            if (!observable) {
                die(25, property, getDebugName(thing));
            }
            return observable;
        }
        if (isObservableObject$1(thing)) {
            if (!property) {
                return die(26);
            }
            var _observable = thing[$mobx].values_.get(property);
            if (!_observable) {
                die(27, property, getDebugName(thing));
            }
            return _observable;
        }
        if (isAtom(thing) || isComputedValue(thing) || isReaction(thing)) {
            return thing;
        }
    }
    else if (isFunction(thing)) {
        if (isReaction(thing[$mobx])) {
            // disposer function
            return thing[$mobx];
        }
    }
    die(28);
}
function getAdministration(thing, property) {
    if (!thing) {
        die(29);
    }
    if (property !== undefined) {
        return getAdministration(getAtom(thing, property));
    }
    if (isAtom(thing) || isComputedValue(thing) || isReaction(thing)) {
        return thing;
    }
    if (isObservableMap(thing) || isObservableSet(thing)) {
        return thing;
    }
    if (thing[$mobx]) {
        return thing[$mobx];
    }
    die(24, thing);
}
function getDebugName(thing, property) {
    var named;
    if (property !== undefined) {
        named = getAtom(thing, property);
    }
    else if (isAction(thing)) {
        return thing.name;
    }
    else if (isObservableObject$1(thing) || isObservableMap(thing) || isObservableSet(thing)) {
        named = getAdministration(thing);
    }
    else {
        // valid for arrays as well
        named = getAtom(thing);
    }
    return named.name_;
}
/**
 * Helper function for initializing observable structures, it applies:
 * 1. allowStateChanges so we don't violate enforceActions.
 * 2. untracked so we don't accidentaly subscribe to anything observable accessed during init in case the observable is created inside derivation.
 * 3. batch to avoid state version updates
 */
function initObservable(cb) {
    var derivation = untrackedStart();
    var allowStateChanges = allowStateChangesStart(true);
    startBatch();
    try {
        return cb();
    }
    finally {
        endBatch();
        allowStateChangesEnd(allowStateChanges);
        untrackedEnd(derivation);
    }
}
var toString = objectPrototype.toString;
function deepEqual(a, b, depth) {
    if (depth === void 0) {
        depth = -1;
    }
    return eq(a, b, depth);
}
// Copied from https://github.com/jashkenas/underscore/blob/5c237a7c682fb68fd5378203f0bf22dce1624854/underscore.js#L1186-L1289
// Modified: "Deep compare objects" part to iterate over keys in forward order instead of reverse order.
//
// Internal recursive comparison function for `isEqual`.
function eq(a, b, depth, aStack, bStack) {
    // Identical objects are equal. `0 === -0`, but they aren't identical.
    // See the [Harmony `egal` proposal](http://wiki.ecmascript.org/doku.php?id=harmony:egal).
    if (a === b) {
        return a !== 0 || 1 / a === 1 / b;
    }
    // `null` or `undefined` only equal to itself (strict comparison).
    if (a == null || b == null) {
        return false;
    }
    // `NaN`s are equivalent, but non-reflexive.
    if (a !== a) {
        return b !== b;
    }
    // Exhaust primitive checks
    var type = typeof a;
    if (type !== "function" && type !== "object" && typeof b != "object") {
        return false;
    }
    // Compare `[[Class]]` names.
    var className = toString.call(a);
    if (className !== toString.call(b)) {
        return false;
    }
    switch (className) {
        // Strings, numbers, regular expressions, dates, and booleans are compared by value.
        case "[object RegExp]":
        // RegExps are coerced to strings for comparison (Note: '' + /a/i === '/a/i')
        case "[object String]":
            // Primitives and their corresponding object wrappers are equivalent; thus, `"5"` is
            // equivalent to `new String("5")`.
            return "" + a === "" + b;
        case "[object Number]":
            // `NaN`s are equivalent, but non-reflexive.
            // Object(NaN) is equivalent to NaN.
            if (+a !== +a) {
                return +b !== +b;
            }
            // An `egal` comparison is performed for other numeric values.
            return +a === 0 ? 1 / +a === 1 / b : +a === +b;
        case "[object Date]":
        case "[object Boolean]":
            // Coerce dates and booleans to numeric primitive values. Dates are compared by their
            // millisecond representations. Note that invalid dates with millisecond representations
            // of `NaN` are not equivalent.
            return +a === +b;
        case "[object Symbol]":
            return typeof Symbol !== "undefined" && Symbol.valueOf.call(a) === Symbol.valueOf.call(b);
        case "[object Map]":
        case "[object Set]":
            // Maps and Sets are unwrapped to arrays of entry-pairs, adding an incidental level.
            // Hide this extra level by increasing the depth.
            if (depth >= 0) {
                depth++;
            }
            break;
    }
    // Unwrap any wrapped objects.
    a = unwrap(a);
    b = unwrap(b);
    var areArrays = className === "[object Array]";
    if (!areArrays) {
        if (typeof a != "object" || typeof b != "object") {
            return false;
        }
        // Objects with different constructors are not equivalent, but `Object`s or `Array`s
        // from different frames are.
        var aCtor = a.constructor, bCtor = b.constructor;
        if (aCtor !== bCtor && !(isFunction(aCtor) && aCtor instanceof aCtor && isFunction(bCtor) && bCtor instanceof bCtor) && "constructor" in a && "constructor" in b) {
            return false;
        }
    }
    if (depth === 0) {
        return false;
    }
    else if (depth < 0) {
        depth = -1;
    }
    // Assume equality for cyclic structures. The algorithm for detecting cyclic
    // structures is adapted from ES 5.1 section 15.12.3, abstract operation `JO`.
    // Initializing stack of traversed objects.
    // It's done here since we only need them for objects and arrays comparison.
    aStack = aStack || [];
    bStack = bStack || [];
    var length = aStack.length;
    while (length--) {
        // Linear search. Performance is inversely proportional to the number of
        // unique nested structures.
        if (aStack[length] === a) {
            return bStack[length] === b;
        }
    }
    // Add the first object to the stack of traversed objects.
    aStack.push(a);
    bStack.push(b);
    // Recursively compare objects and arrays.
    if (areArrays) {
        // Compare array lengths to determine if a deep comparison is necessary.
        length = a.length;
        if (length !== b.length) {
            return false;
        }
        // Deep compare the contents, ignoring non-numeric properties.
        while (length--) {
            if (!eq(a[length], b[length], depth - 1, aStack, bStack)) {
                return false;
            }
        }
    }
    else {
        // Deep compare objects.
        var keys = Object.keys(a);
        var _length = keys.length;
        // Ensure that both objects contain the same number of properties before comparing deep equality.
        if (Object.keys(b).length !== _length) {
            return false;
        }
        for (var i = 0; i < _length; i++) {
            // Deep compare each member
            var key = keys[i];
            if (!(hasProp(b, key) && eq(a[key], b[key], depth - 1, aStack, bStack))) {
                return false;
            }
        }
    }
    // Remove the first object from the stack of traversed objects.
    aStack.pop();
    bStack.pop();
    return true;
}
function unwrap(a) {
    if (isObservableArray(a)) {
        return a.slice();
    }
    if (isES6Map(a) || isObservableMap(a)) {
        return Array.from(a.entries());
    }
    if (isES6Set(a) || isObservableSet(a)) {
        return Array.from(a.entries());
    }
    return a;
}
var _getGlobal$Iterator;
// safely get iterator prototype if available
var maybeIteratorPrototype = ((_getGlobal$Iterator = /*#__PURE__*/ getGlobal().Iterator) == null ? void 0 : _getGlobal$Iterator.prototype) || {};
function makeIterable(iterator) {
    iterator[Symbol.iterator] = getSelf;
    return Object.assign(Object.create(maybeIteratorPrototype), iterator);
}
function getSelf() {
    return this;
}
/**
 * (c) Michel Weststrate 2015 - 2020
 * MIT Licensed
 *
 * Welcome to the mobx sources! To get a global overview of how MobX internally works,
 * this is a good place to start:
 * https://medium.com/@mweststrate/becoming-fully-reactive-an-in-depth-explanation-of-mobservable-55995262a254#.xvbh6qd74
 *
 * Source folders:
 * ===============
 *
 * - api/     Most of the public static methods exposed by the module can be found here.
 * - core/    Implementation of the MobX algorithm; atoms, derivations, reactions, dependency trees, optimizations. Cool stuff can be found here.
 * - types/   All the magic that is need to have observable objects, arrays and values is in this folder. Including the modifiers like `asFlat`.
 * - utils/   Utility stuff.
 *
 */
["Symbol", "Map", "Set"].forEach(function (m) {
    var g = getGlobal();
    if (typeof g[m] === "undefined") {
        die("MobX requires global '" + m + "' to be available or polyfilled");
    }
});
if (typeof __MOBX_DEVTOOLS_GLOBAL_HOOK__ === "object") {
    // See: https://github.com/andykog/mobx-devtools/
    __MOBX_DEVTOOLS_GLOBAL_HOOK__.injectMobx({
        spy: spy,
        extras: {
            getDebugName: getDebugName
        },
        $mobx: $mobx
    });
}

/**
 * MVVM 核心类
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
class MVVM {
    config;
    _trackedModel;
    _disposers = new Set();
    _batchQueue = new Map();
    _batchTimeout = null;
    _contextSubscriptions = new Map();
    _propertySubscriptions = new Map();
    _arrayElementObservers = new Map();
    _valueCache = new WeakMap();
    /**
     * 记录订阅与上下文/属性索引的映射关系。
     * @param key 订阅键。
     * @param disposer 订阅释放函数。
     * @param context 可选上下文。
     */
    _trackSubscription(key, disposer, context) {
        if (!context) {
            return;
        }
        if (!this._propertySubscriptions.has(key)) {
            this._propertySubscriptions.set(key, new Map());
        }
        const contextMap = this._propertySubscriptions.get(key);
        if (!contextMap.has(context)) {
            contextMap.set(context, new Set());
        }
        contextMap.get(context).add(disposer);
        if (!this._contextSubscriptions.has(context)) {
            this._contextSubscriptions.set(context, new Map());
        }
        const propertyMap = this._contextSubscriptions.get(context);
        if (!propertyMap.has(key)) {
            propertyMap.set(key, new Set());
        }
        propertyMap.get(key).add(disposer);
    }
    /**
     * 释放单个订阅并清理对应索引。
     * @param disposer 订阅释放函数。
     * @param key 订阅键。
     * @param context 可选上下文。
     */
    _disposeSubscription(disposer, key, context) {
        if (!this._disposers.has(disposer)) {
            return;
        }
        this._disposers.delete(disposer);
        disposer();
        if (!key || !context) {
            return;
        }
        const contextMap = this._propertySubscriptions.get(key);
        if (contextMap?.has(context)) {
            const disposers = contextMap.get(context);
            disposers.delete(disposer);
            if (disposers.size === 0) {
                contextMap.delete(context);
            }
            if (contextMap.size === 0) {
                this._propertySubscriptions.delete(key);
            }
        }
        const propertyMap = this._contextSubscriptions.get(context);
        if (propertyMap?.has(key)) {
            const disposers = propertyMap.get(key);
            disposers.delete(disposer);
            if (disposers.size === 0) {
                propertyMap.delete(key);
            }
            if (propertyMap.size === 0) {
                this._contextSubscriptions.delete(context);
            }
        }
    }
    /**
     * 创建一个 MVVM 实例
     * @param model 数据模型
     * @param config 配置选项
     */
    constructor(model, config = {}) {
        this.config = config;
        // 应用默认配置
        this.config = {
            shallow: false,
            batchUpdates: true,
            observeArrayElements: false,
            optimizePropertyTracking: true,
            enableIntelliSense: true,
            debugMode: false,
            debugDepth: 3,
            rawValueCaching: true,
            ...config
        };
        // 创建追踪模型
        this._trackedModel = this._createTrackedModel(model);
        // 自动观察数组元素
        this._autoObserveArrayElements();
        // 开发环境集成
        if (this.config.debugMode) {
            this.integrateDevTools();
        }
    }
    /**
     * 获取追踪模型实例
     */
    get trackedModel() {
        return this._trackedModel;
    }
    /**
     * 创建追踪模型
     * @private
     * @param model 原始模型
     * @returns 追踪模型
     */
    _createTrackedModel(model) {
        // 如果没有启用属性追踪优化，返回完整模型
        if (!this.config.optimizePropertyTracking) {
            return this._makeObservable(model);
        }
        // 使用 pickProperties 选择属性
        if (this.config.pickProperties) {
            const picked = this.config.pickProperties(model);
            return this._makeObservable(picked);
        }
        // 使用 filterProperty 过滤属性
        if (this.config.filterProperty) {
            const filtered = {};
            for (const key in model) {
                if (this.config.filterProperty(key, model[key])) {
                    filtered[key] = model[key];
                }
            }
            return this._makeObservable(filtered);
        }
        // 默认返回完整模型
        return this._makeObservable(model);
    }
    /**
     * 使模型对象可观察
     * @private
     * @template T 对象类型
     * @param obj 要观察的对象
     * @returns 可观察对象
     */
    _makeObservable(obj) {
        if (this.config.shallow) {
            return observable(obj, undefined, { deep: false });
        }
        return observable(obj);
    }
    /**
     * 自动观察数组元素
     * @private
     */
    _autoObserveArrayElements() {
        if (!this.config.observeArrayElements)
            return;
        // 遍历追踪模型的所有属性
        for (const key in this._trackedModel) {
            const value = this._trackedModel[key];
            // 如果是数组，观察其元素
            if (Array.isArray(value) && isObservable(value)) {
                this._observeArrayElements(key, value);
            }
        }
    }
    /**
     * 观察数组元素
     * @private
     * @param arrayKey 数组属性名
     * @param array 数组实例
     */
    _observeArrayElements(arrayKey, array) {
        const disposers = new Set();
        // 观察整个数组的变化（添加/删除元素）
        disposers.add(observe(array, (change) => {
            if (change.type === 'splice') {
                // 新元素添加时观察它们
                change.added.forEach((item, index) => {
                    const itemIndex = change.index + index;
                    this._observeArrayElement(arrayKey, itemIndex, item);
                });
                // 移除元素时清理观察器
                change.removed.forEach((_, index) => {
                    const itemIndex = change.index + index;
                    this._cleanupArrayElementObserver(arrayKey, itemIndex);
                });
            }
        }));
        // 观察现有元素
        array.forEach((item, index) => {
            this._observeArrayElement(arrayKey, index, item);
        });
        this._arrayElementObservers.set(arrayKey, disposers);
    }
    /**
     * 观察单个数组元素
     * @private
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param item 元素值
    */
    _observeArrayElement(arrayKey, index, item) {
        if (!isObservable(item) && typeof item === 'object' && item !== null) {
            // 如果元素不是可观察的，但它是对象，则使其可观察
            this._trackedModel[arrayKey][index] = observable(item);
        }
    }
    /**
     * 清理数组元素的观察器
     * @private
     * @param arrayKey
     * @param index
     */
    _cleanupArrayElementObserver(arrayKey, index) {
        const key = `${arrayKey}[${index}]`;
        const elementDisposers = this._arrayElementObservers.get(key);
        if (elementDisposers) {
            elementDisposers.forEach(disposer => disposer());
            this._arrayElementObservers.delete(key);
        }
    }
    /**
     * 更新模型数据（只允许更新被追踪的属性）
     * @param updates 要更新的属性（只包含被追踪的属性）
    */
    updateModel(updates) {
        // 开发环境类型检查
        if (this.config.enableUpdateTypeCheck) {
            this._checkUpdateProperties(updates);
        }
        if (this.config.batchUpdates) {
            this._batchUpdate(() => {
                Object.assign(this._trackedModel, updates);
            }, 'updateModel');
        }
        else {
            runInAction(() => {
                Object.assign(this._trackedModel, updates);
            });
        }
    }
    /**
     * 更新单个模型属性（高效方式）
     * @template K 属性类型
     * @param property 要更新的属性名
     * @param value 新的属性值
     */
    updateProperty(property, value) {
        // 开发环境类型检查
        if (this.config.enableUpdateTypeCheck) {
            this._checkSingleProperty(property, value);
        }
        if (this.config.batchUpdates) {
            this._batchUpdate(() => {
                this._trackedModel[property] = value;
            }, `updateProperty-${String(property)}`);
        }
        else {
            runInAction(() => {
                this._trackedModel[property] = value;
            });
        }
    }
    /**
     * 检查单个更新属性是否有效
     * @private
     * @template K 属性类型
     * @param property 属性名
     * @param value 属性值
     */
    _checkSingleProperty(property, value) {
        const trackedKeys = Object.keys(this._trackedModel);
        // 检查属性是否被追踪
        if (!trackedKeys.includes(property)) {
            FLLogger.warn(`[MVVM] Attempting to update non-tracked property "${String(property)}". This property is not being tracked and will be ignored.`);
        }
        // 检查属性类型是否匹配
        const trackedValue = this._trackedModel[property];
        if (trackedValue !== undefined && value !== undefined) {
            const trackedType = typeof trackedValue;
            const updateType = typeof value;
            if (trackedType !== updateType) {
                FLLogger.warn(`[MVVM] Type mismatch for property "${String(property)}". Tracked type: ${trackedType}, Update type: ${updateType}.`);
            }
        }
    }
    /**
     * 检查更新属性是否有效
     * @private
     * @param updates 要更新的属性
     */
    _checkUpdateProperties(updates) {
        const trackedKeys = Object.keys(this._trackedModel);
        for (const key in updates) {
            if (updates.hasOwnProperty(key)) {
                // 检查属性是否被追踪
                if (!trackedKeys.includes(key)) {
                    FLLogger.warn(`[MVVM] Attempting to update non-tracked property "${key}". This property is not being tracked and will be ignored.`);
                }
                // 检查属性类型是否匹配
                const trackedValue = this._trackedModel[key];
                const updateValue = updates[key];
                if (trackedValue !== undefined && updateValue !== undefined) {
                    const trackedType = typeof trackedValue;
                    const updateType = typeof updateValue;
                    if (trackedType !== updateType) {
                        FLLogger.warn(`[MVVM] Type mismatch for property "${key}". Tracked type: ${trackedType}, Update type: ${updateType}.`);
                    }
                }
            }
        }
    }
    /**
     * 批量更新处理
     * @private
     * @param updateFn 更新函数
     * @param key 更新键值
     */
    _batchUpdate(updateFn, key) {
        this._batchQueue.set(key, updateFn);
        if (!this._batchTimeout) {
            this._batchTimeout = setTimeout(() => {
                runInAction(() => {
                    this._batchQueue.forEach(fn => fn());
                    this._batchQueue.clear();
                });
                this._batchTimeout = null;
            }, 0);
        }
    }
    /**
     * 将响应式值转换为原始值（深度转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值
     */
    toRaw(value) {
        if (!this.config.rawValueCaching || typeof value !== 'object' || value === null) {
            return toJS(value);
        }
        if (this._valueCache.has(value)) {
            return this._valueCache.get(value);
        }
        const rawValue = toJS(value);
        this._valueCache.set(value, rawValue);
        return rawValue;
    }
    /**
     * 将响应式值转换为原始值（浅转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值（仅转换第一层）
     */
    toRawShallow(value) {
        if (value === null || typeof value !== 'object') {
            return value;
        }
        if (Array.isArray(value)) {
            return [...value];
        }
        const result = {};
        for (const key in value) {
            if (Object.prototype.hasOwnProperty.call(value, key)) {
                result[key] = value[key];
            }
        }
        return result;
    }
    /**
     * 获取属性的原始值（深度转换）
     * @template K 属性类型
     * @param property 属性名
     * @returns 属性的原始值
     */
    getRawValue(property) {
        return this.toRaw(this._trackedModel[property]);
    }
    /**
     * 获取属性的原始值（浅转换）
     * @template K 属性类型
     * @param property 属性名
     * @returns 属性的原始值（仅转换第一层）
     */
    getRawValueShallow(property) {
        return this.toRawShallow(this._trackedModel[property]);
    }
    /**
     * 获取整个模型的原始值（深度转换）
     * @returns 模型的原始值
     */
    getRawModel() {
        return this.toRaw(this._trackedModel);
    }
    /**
     * 获取整个模型的原始值（浅转换）
     * @returns 模型的原始值（仅转换第一层）
     */
    getRawModelShallow() {
        return this.toRawShallow(this._trackedModel);
    }
    /**
     * 订阅模型数据属性变化
     * @param property 要订阅的属性
     * @param callback 变化回调
     * @param context 上下文对象（用于分组订阅）
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribe(property, callback, context, options = {}) {
        const { fireImmediately = true, throttle, compare } = options;
        // 智能提示检查
        if (this.config.enableIntelliSense) {
            this._intelliSenseCheck(property);
        }
        const disposer = reaction(() => this._trackedModel[property], (newValue, oldValue) => callback(newValue, oldValue), {
            fireImmediately,
            delay: throttle,
            equals: compare
        });
        this._disposers.add(disposer);
        // 存储上下文关联
        const key = String(property);
        this._trackSubscription(key, disposer, context);
        return () => {
            this._disposeSubscription(disposer, key, context);
        };
    }
    /**
     * 智能提示检查（开发环境）
     * @private
     * @param property 属性名
     */
    _intelliSenseCheck(property) {
        // 检查属性是否在追踪模型中
        if (!this._trackedModel.hasOwnProperty(property)) {
            FLLogger.warn(`[MVVM IntelliSense] Property "${String(property)}" is not being tracked.`);
            return;
        }
        const value = this._trackedModel[property];
        // 检查属性是否可订阅
        if (typeof value === 'function') {
            FLLogger.warn(`[MVVM IntelliSense] Property "${String(property)}" is a function and may not be subscribable.`);
        }
    }
    /**
     * 订阅数组元素变化
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param callback 变化回调
     * @param context 上下文对象（用于分组订阅）
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeArrayElement(arrayKey, index, callback, context, options = {}) {
        const { fireImmediately = true, throttle, compare } = options;
        const array = this._trackedModel[arrayKey];
        if (!Array.isArray(array)) {
            throw new FlFrameworkException(`Property ${String(arrayKey)} is not an array`);
        }
        const disposer = reaction(() => array[index], (newValue, oldValue) => callback(newValue, oldValue), {
            fireImmediately,
            delay: throttle,
            equals: compare
        });
        this._disposers.add(disposer);
        // 存储上下文关联
        const key = `${String(arrayKey)}[${index}]`;
        this._trackSubscription(key, disposer, context);
        return () => {
            this._disposeSubscription(disposer, key, context);
        };
    }
    /**
     * 订阅计算属性
     * @param computedFn 计算函数
     * @param callback 变化回调
     * @param context 上下文对象（用于分组订阅）
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeComputed(computedFn, callback, context, options = {}) {
        const { fireImmediately = true, throttle, compare } = options;
        const disposer = reaction(computedFn, (newValue, oldValue) => callback(newValue, oldValue), {
            fireImmediately,
            delay: throttle,
            equals: compare
        });
        this._disposers.add(disposer);
        // 存储上下文关联
        const key = computedFn.toString();
        this._trackSubscription(key, disposer, context);
        return () => {
            this._disposeSubscription(disposer, key, context);
        };
    }
    /**
     * 取消特定上下文的所有订阅
     * @param context 上下文对象
     */
    unSubscribeByContext(context) {
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context);
            propertyMap.forEach((disposers, propertyKey) => {
                // 实际取消订阅
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer(); // 调用 disposer 取消订阅
                    }
                });
                // 清理属性映射
                if (this._propertySubscriptions.has(propertyKey)) {
                    const contextMap = this._propertySubscriptions.get(propertyKey);
                    contextMap.delete(context);
                    if (contextMap.size === 0) {
                        this._propertySubscriptions.delete(propertyKey);
                    }
                }
            });
            this._contextSubscriptions.delete(context);
        }
    }
    /**
     * 取消特定属性的所有订阅
     * @template K 属性类型
     * @param property 属性名
     */
    unSubscribeByProperty(property) {
        const key = String(property);
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key);
            contextMap.forEach((disposers, context) => {
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer();
                    }
                });
                // 清理上下文映射
                if (this._contextSubscriptions.has(context)) {
                    const propertyMap = this._contextSubscriptions.get(context);
                    propertyMap.delete(key);
                    if (propertyMap.size === 0) {
                        this._contextSubscriptions.delete(context);
                    }
                }
            });
            this._propertySubscriptions.delete(key);
        }
    }
    /**
     * 取消特定上下文和属性的订阅
     * @param context 上下文对象
     * @param property 属性名
     */
    unSubscribeByContextAndProperty(context, property) {
        const key = String(property);
        // 从属性映射中移除
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key);
            if (contextMap.has(context)) {
                const disposers = contextMap.get(context);
                // 实际取消订阅
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer(); // 调用 disposer 取消订阅
                    }
                });
                contextMap.delete(context);
                if (contextMap.size === 0) {
                    this._propertySubscriptions.delete(key);
                }
            }
        }
        // 从上下文映射中移除
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context);
            if (propertyMap.has(key)) {
                propertyMap.delete(key);
                if (propertyMap.size === 0) {
                    this._contextSubscriptions.delete(context);
                }
            }
        }
    }
    /**
     * 取消所有订阅
     */
    unSubscribeAll() {
        // 清理所有订阅
        this._disposers.forEach(disposer => disposer());
        this._disposers.clear();
        // 清理数组元素观察器
        this._arrayElementObservers.forEach(disposers => {
            disposers.forEach(disposer => disposer());
        });
        this._arrayElementObservers.clear();
        // 清理批量更新定时器
        if (this._batchTimeout) {
            clearTimeout(this._batchTimeout);
            this._batchTimeout = null;
        }
        this._batchQueue.clear();
        // 清理订阅映射
        this._contextSubscriptions.clear();
        this._propertySubscriptions.clear();
        // 清理值缓存
        this._valueCache = new WeakMap();
    }
    /**
     * 销毁 MVVM 实例，清理所有资源
     */
    destroy() {
        this.unSubscribeAll();
    }
    /**
     * 调试日志方法
     * @private
     * @param value 要记录的值
     * @param depth 递归深度
     * @returns 调试友好的值
     */
    _debugLog(value, depth = 0) {
        if (!this.config.debugMode)
            return value;
        const maxDepth = this.config.debugDepth || 3;
        if (depth > maxDepth)
            return '[Max Depth]';
        // 基本类型直接返回
        if (value === null || typeof value !== 'object') {
            return value;
        }
        // 处理数组
        if (Array.isArray(value)) {
            return value.map(item => this._debugLog(item, depth + 1));
        }
        // 处理对象
        const result = {};
        for (const key in value) {
            if (Object.prototype.hasOwnProperty.call(value, key)) {
                result[key] = this._debugLog(value[key], depth + 1);
            }
        }
        return result;
    }
    /**
     * 输出模型状态到控制台
     */
    logModel() {
        FLLogger.info('Tracked Model:', this._debugLog(this._trackedModel));
    }
    /**
     * 集成浏览器开发者工具
     */
    integrateDevTools() {
        if (typeof window === 'undefined')
            return;
        // 在全局对象中暴露 MVVM 实例
        window.__MVVM_DEBUG__ = this;
        FLLogger.info('MVVM DevTools integrated. Access via window.__MVVM_DEBUG__');
    }
}
// export function createMVVM<M extends object, C extends MVVMConfig<M>>(
//     model: M,
//     config?: C
// ): MVVMInstance<M, TrackedProperties<M, C>> {
//     return new MVVM(model, config) as any;
// }
/**
 * 创建优化的 MVVM 实例
 * @template M 模型类型
 * @template T 被追踪的属性集合
 * @param model 数据模型
 * @param config 配置选项
 * @returns MVVM 实例
 */
function createMVVM(model, config = {}) {
    return new MVVM(model, config);
}
/**
 * 类型守卫：检查是否为 MVVM 实例
 * @param obj 任意对象
 * @returns 是否为 MVVM 实例
 */
function isMVVM(obj) {
    return obj instanceof MVVM;
}
/**
 * 类型守卫：检查是否为可观察对象
 * @param obj 任意对象
 * @returns 是否为可观察对象
 */
function isObservableObject(obj) {
    return isObservable(obj);
}
/**
 * 创建高性能的可观察数组
 * @template T 数组元素类型
 * @param initial 初始数组
 * @returns 可观察数组
 */
function observableArray(initial = []) {
    return initial;
}
/**
 * 创建高性能的可观察 Map
 * @template K 键类型
 * @template V 值类型
 * @param initial 初始 Map
 * @returns 可观察 Map
 */
function observableMap(initial) {
    return new ObservableMap(initial);
}
/**
 * 创建高性能的可观察 Set
 * @template T 集合元素类型
 * @param initial 初始 Set
 * @returns 可观察 Set
 */
function observableSet(initial) {
    return new ObservableSet(initial);
}

/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-28 15:55:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/
class MVVMDataBase {
    _mvvm;
    // protected abstract pickProperties(model: MVVMDataBase): Partial<MVVMDataBase>;
    constructor() {
        this._mvvm = createMVVM(this, {
            optimizePropertyTracking: true,
            pickProperties: this.pickProperties,
        });
    }
    /**
    * 订阅属性变化
    * @param property 属性名
    * @param callback 回调函数
    * @param context 上下文
    * @param options 选项
    * @returns 取消订阅函数
   */
    subscribe(property, callback, context, options) {
        return this._mvvm.subscribe(property, callback, context, options);
    }
    /**
     * 取消特定上下文的所有订阅
     * @param context 上下文对象
    */
    unSubscribeByContext(context) {
        this._mvvm.unSubscribeByContext(context);
    }
    /**
    * 取消特定上下文和属性的订阅
    * @param context 上下文对象
    * @param property 属性名
    */
    unSubscribeByContextAndProperty(property, context) {
        this._mvvm.unSubscribeByContextAndProperty(context, property);
    }
    /**
     * 更新模型
     * @param updates 模型更新对象
    */
    updateModel(updates) {
        this._mvvm.updateModel(updates);
    }
    /**
    * 更新单个模型属性（高效方式）
    * @template K 属性类型
    * @param property 要更新的属性名
    * @param value 新的属性值
    */
    updateProperty(property, value) {
        this._mvvm.updateProperty(property, value);
    }
    /**
     * 将响应式值转换为原始值（深度转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值
     */
    toRaw(value) {
        return this._mvvm.toRaw(value);
    }
}
class testData extends MVVMDataBase {
    pickProperties(model) {
        return {
            age: model.age,
            name: model.name,
            list: model.list,
        };
    }
    /** 姓名 */
    name = 'test';
    age = 18;
    list = observableArray(['1', '2', '3']);
    obj = {
        name: 'test',
        age: '18'
    };
    constructor() {
        super();
        this._mvvm.subscribe('age', (obj, obj2) => {
            FLLogger.info(obj);
        });
        this._mvvm.subscribe("name", (obj, obj2) => {
            FLLogger.info(obj);
        });
        this.subscribe("obj", (obj, obj2) => {
            this.toRaw(obj);
        });
        this._mvvm.updateModel({ name: "123" });
        this.updateProperty("age", 1);
        this.unSubscribeByContextAndProperty("age", this);
    }
}

var index$1 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    MVVM: MVVM,
    MVVMDataBase: MVVMDataBase,
    ObservableMap: ObservableMap,
    ObservableSet: ObservableSet,
    action: action,
    autorun: autorun,
    computed: computed,
    createMVVM: createMVVM,
    isAction: isAction,
    isComputed: isComputed,
    isMVVM: isMVVM,
    isObservable: isObservable,
    isObservableObject: isObservableObject,
    makeObservable: makeObservable,
    observable: observable,
    observableArray: observableArray,
    observableMap: observableMap,
    observableSet: observableSet,
    observe: observe,
    reaction: reaction,
    runInAction: runInAction,
    testData: testData,
    toJS: toJS
});

/*
 * @Author: Feeling
 * @Date: 2025-03-20 15:50:33
 * @LastEditTime: 2026-03-27 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\task-base.ts
 * @Description: 任务基类。
 */
let TaskBase$1 = class TaskBase {
    /**
     * 默认优先级。
     */
    defaultPriority = 0;
    /**
     * 任务优先级。
     */
    _priority;
    /**
     * 唯一序列号。
     */
    _serialId;
    _status;
    _userData;
    constructor() {
        this._priority = this.defaultPriority;
        this._serialId = 0;
        this._status = 0 /* TaskStatus.Free */;
        this._userData = null;
    }
    /**
     * 获取任务序列号。
     */
    get serialId() {
        return this._serialId;
    }
    /**
     * 获取任务状态。
     */
    get status() {
        return this._status;
    }
    /**
     * 获取任务优先级。
     */
    get priority() {
        return this._priority;
    }
    /**
     * 获取任务用户数据。
     */
    get userData() {
        return this._userData;
    }
    /**
     * 获取任务用户数据并转换为指定类型。
     * @returns 用户数据。
     */
    getUserData() {
        return this._userData;
    }
    /**
     * 初始化任务。
     * @param serialId 任务序列号。
     * @param priority 任务优先级。
     */
    init(serialId, priority) {
        this._serialId = serialId;
        this._priority = priority ?? this.defaultPriority;
    }
    clear() {
        this._userData = null;
        this._status = 0 /* TaskStatus.Free */;
        this._priority = this.defaultPriority;
        this._serialId = 0;
    }
    /**
     * 任务创建时调用。
     */
    onCreated() {
        this._status = 1 /* TaskStatus.Waiting */;
    }
    /**
     * 任务开始时调用。
     */
    onStarted() {
        this._status = 2 /* TaskStatus.Running */;
    }
    /**
     * 任务更新时调用。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    onUpdate(elapseSeconds, realElapseSeconds) {
    }
    /**
     * 任务完成时调用。
     * @param reason 完成原因。
     */
    onCompleted(reason) {
        this._status = 3 /* TaskStatus.Completed */;
    }
    /**
     * 任务失败时调用。
     * @param reason 失败原因。
     */
    onFailure(reason) {
        this._status = 4 /* TaskStatus.Failed */;
    }
    /**
     * 任务取消时调用。
     * @param reason 取消原因。
     */
    onCancel(reason) {
        this._status = 5 /* TaskStatus.Canceled */;
    }
};

/*
 * @Author: Feeling
 * @Date: 2025-03-20 16:16:57
 * @LastEditTime: 2026-03-27 20:35:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\task-manager.ts
 * @Description: 任务管理模块实现。
 */
/**
 * 任务管理模块。
 * 负责创建、轮询、取消和销毁运行中的任务实例。
 */
class TaskManager extends FLFrameworkModule {
    _taskList;
    _serial;
    constructor() {
        super();
        this._taskList = new FLFrameworkLinkedList();
        this._serial = 0;
    }
    /**
     * 获取当前正在管理的任务数量。
     * @returns 当前任务数量。
     */
    get count() {
        return this._taskList.count;
    }
    /**
     * 更新任务管理器。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSec 真实流逝时间，单位秒。
     */
    update(elapseSeconds, realElapseSec) {
        let updateError = null;
        let current = this._taskList.first;
        while (current) {
            const next = current.next;
            const task = current.value;
            let forceRemove = false;
            try {
                if (task.status === 0 /* TaskStatus.Free */) {
                    throw new FlFrameworkException("Task status is invalid.");
                }
                if (task.status === 1 /* TaskStatus.Waiting */) {
                    task.onStarted();
                }
                if (task.status === 2 /* TaskStatus.Running */) {
                    task.onUpdate(elapseSeconds, realElapseSec);
                }
            }
            catch (error) {
                updateError ??= error;
                forceRemove = true;
                if (task.status === 1 /* TaskStatus.Waiting */ || task.status === 2 /* TaskStatus.Running */) {
                    try {
                        const errorMessage = error instanceof Error ? error.message : String(error);
                        task.onFailure(errorMessage);
                    }
                    catch (taskFailureError) {
                        updateError ??= taskFailureError;
                    }
                }
            }
            if (forceRemove || (task.status !== 1 /* TaskStatus.Waiting */ && task.status !== 2 /* TaskStatus.Running */)) {
                this._taskList.remove(current);
                try {
                    ReferencePool.release(task);
                }
                catch (error) {
                    updateError ??= error;
                }
            }
            current = next;
        }
        if (updateError != null) {
            throw updateError;
        }
    }
    /**
     * 销毁任务模块并释放所有任务。
     */
    destroy() {
        let destroyError = null;
        try {
            this.cancelAllTasks();
        }
        catch (error) {
            destroyError = error;
        }
        for (const task of this._taskList) {
            try {
                ReferencePool.release(task);
            }
            catch (error) {
                destroyError ??= error;
            }
        }
        this._taskList.clear();
        if (destroyError != null) {
            throw destroyError;
        }
    }
    /**
     * 创建任务。
     * @param taskType 任务类型构造函数。
     * @param priority 任务优先级。
     * @returns 创建后的任务实例。
     */
    createTask(taskType, priority) {
        const task = ReferencePool.acquire(taskType);
        try {
            task.init(++this._serial, priority);
            task.onCreated();
        }
        catch (error) {
            ReferencePool.release(task);
            throw error;
        }
        let current = this._taskList.first;
        while (current) {
            if (task.priority > current.value.priority) {
                break;
            }
            current = current.next;
        }
        if (current) {
            this._taskList.addBefore(current, task);
        }
        else {
            this._taskList.addLast(task);
        }
        return task;
    }
    /**
     * 取消指定任务。
     * @param task 任务实例或任务序列号。
     * @param reason 取消原因，可选。
     * @returns 是否成功发起取消。
     */
    cancelTask(task, reason) {
        let serialId = 0;
        if (typeof task === "number") {
            serialId = task;
        }
        else {
            serialId = task.serialId;
        }
        for (const task of this._taskList) {
            if (task.serialId !== serialId) {
                continue;
            }
            if (task.status != 1 /* TaskStatus.Waiting */ && task.status != 2 /* TaskStatus.Running */) {
                return false;
            }
            task.onCancel(reason);
            return true;
        }
        return false;
    }
    /**
     * 取消所有当前任务。
     * @param reason 取消原因，可选。
     */
    cancelAllTasks(reason) {
        let cancelError = null;
        for (const task of this._taskList) {
            if (task.status != 1 /* TaskStatus.Waiting */ && task.status != 2 /* TaskStatus.Running */) {
                continue;
            }
            try {
                task.onCancel(reason);
            }
            catch (error) {
                cancelError ??= error;
            }
        }
        if (cancelError != null) {
            throw cancelError;
        }
    }
    /**
     * 取消所有当前任务。
     * @param reason 取消原因，可选。
     * @deprecated 请尽快使用 `cancelAllTasks`，此方法仅用于兼容旧拼写。
     */
    cancleAllTasks(reason) {
        this.cancelAllTasks(reason);
    }
    /**
     * 初始化任务模块内部状态。
     */
    init() {
        if (this._taskList.count > 0) {
            throw new FlFrameworkException("Task manager must be empty before init.");
        }
        this._taskList.clear();
        this._serial = 0;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-20 09:44:58
 * @LastEditTime: 2025-03-20 22:28:38
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-info.ts
 * @Description:
 */
class TaskInfo {
    _serialId;
    _Ppriority;
    _status;
    _description;
    /**
     *
     * @param serialId 序列化id，待用
     * @param priority 优先级
     * @param status 任务状态
     * @param description 描述
     */
    constructor(serialId, priority, status, description) {
        this._serialId = serialId;
        this._Ppriority = priority;
        this._status = status;
        this._description = description;
    }
    /**
     * 序列化id
     */
    get serialId() {
        return this._serialId;
    }
    /**
     * 优先级
     */
    get priority() {
        return this._Ppriority;
    }
    /**
     * 状态
     */
    get status() {
        return this._status;
    }
    /**
     * 描述
     */
    get description() {
        return this._description;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-20 10:06:57
 * @LastEditTime: 2025-03-20 15:35:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-pool.ts
 * @Description: 任务池。
 */
class TaskPool {
    _freeAgentStack;
    _workingAgentList;
    _waitingTaskList;
    _paused;
    constructor() {
        this._freeAgentStack = new Stack();
        this._workingAgentList = new FLFrameworkLinkedList();
        this._waitingTaskList = new FLFrameworkLinkedList();
        this._paused = false;
    }
    get paused() {
        return this._paused;
    }
    set paused(value) {
        this._paused = value;
    }
    /**
     * 获取空闲代理数量。
     */
    get freeAgentCount() {
        return this._freeAgentStack.size;
    }
    /**
     * 获取正在处理的代理数量。
     */
    get workingAgentCount() {
        return this._workingAgentList.count;
    }
    /**
     * 获取代理总数量。
     */
    get totalAgentCount() {
        return this.freeAgentCount + this.workingAgentCount;
    }
    /**
     * 获取等待处理的任务数量。
     */
    get waitingTaskCount() {
        return this._waitingTaskList.count;
    }
    /**
     * 任务池轮询。
     * @param elapseSeconds  逻辑流逝时间，以秒为单位
     * @param realElapseSeconds  真实流逝时间，以秒为单位
     */
    update(elapseSeconds, realElapseSeconds) {
        if (this._paused) {
            return;
        }
        this.processRunningTasks(elapseSeconds, realElapseSeconds);
        this.processWaitingTasks(elapseSeconds, realElapseSeconds);
    }
    shutdown() {
        this._paused = true;
        for (const task of this._waitingTaskList) {
            ReferencePool.release(task);
        }
        this._waitingTaskList.clear();
        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            if (task) {
                workingAgent.reset();
                ReferencePool.release(task);
            }
            workingAgent.shutdown();
        }
        this._workingAgentList.clear();
        while (this._freeAgentStack.size > 0) {
            const freeAgent = this._freeAgentStack.pop();
            freeAgent?.shutdown();
        }
        this._freeAgentStack.clear();
    }
    /**
     * 添加任务代理。
     * @param agent  任务代理
     */
    addAgent(agent) {
        if (!agent) {
            throw new FlFrameworkException("Task agent is invalid.");
        }
        agent.init();
        this._freeAgentStack.push(agent);
    }
    /**
     * 添加任务。
     * @param task  任务
     */
    addTask(task) {
        let current = this._waitingTaskList.last;
        while (current) {
            if (task.priority < current.value.priority) {
                break;
            }
            current = current.prev;
        }
        if (current) {
            this._waitingTaskList.addAfter(current, task);
        }
        else {
            this._waitingTaskList.addLast(task);
        }
    }
    /**
     * 移除任务。
     * @param serialId 要移除任务的序列编号。
     * @returns 是否移除任务成功。
     */
    removeTask(serialId) {
        for (const task of this._waitingTaskList) {
            if (task.serialId === serialId) {
                this._waitingTaskList.remove(task);
                ReferencePool.release(task);
                return true;
            }
        }
        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            if (task.serialId === serialId) {
                workingAgent.reset();
                this._freeAgentStack.push(workingAgent);
                this._workingAgentList.remove(workingAgent);
                ReferencePool.release(task);
                return true;
            }
        }
        return false;
    }
    removeAllTasks() {
        for (const task of this._waitingTaskList) {
            ReferencePool.release(task);
        }
        this._waitingTaskList.clear();
        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            workingAgent.reset();
            this._freeAgentStack.push(workingAgent);
            ReferencePool.release(task);
        }
        this._workingAgentList.clear();
    }
    /**
     * 获取所有任务信息列表。
     *
     * @param results 传递复用list以减少GC
     */
    getAllTaskInfoList(results) {
        results = results || new Array();
        for (const workingAgent of this._workingAgentList) {
            const task = workingAgent.task;
            const taskInfo = new TaskInfo(task.serialId, task.priority, task.isDone ? 3 /* TaskInfoStatus.Complete */ : 1 /* TaskInfoStatus.Doing */, task.description);
            results.push(taskInfo);
        }
        for (const task of this._waitingTaskList) {
            results.push(new TaskInfo(task.serialId, task.priority, 0 /* TaskInfoStatus.Todo */, task.description));
        }
        return results;
    }
    processRunningTasks(elapseSeconds, realElapseSeconds) {
        let current = this._workingAgentList.first;
        while (current) {
            const task = current.value.task;
            if (!task.isDone) {
                current.value.update(elapseSeconds, realElapseSeconds);
                current = current.next;
                continue;
            }
            const next = current.next;
            current.value.reset();
            this._freeAgentStack.push(current.value);
            this._workingAgentList.remove(current);
            ReferencePool.release(task);
            current = next;
        }
    }
    processWaitingTasks(elapseSeconds, realElapseSeconds) {
        let current = this._waitingTaskList.first;
        while (current && this.freeAgentCount > 0) {
            const agent = this._freeAgentStack.pop();
            const agentNode = this._workingAgentList.addLast(agent);
            const task = current.value;
            const next = current.next;
            const status = agent.start(task);
            if (status === 0 /* StartTaskStatus.Done */ || status === 2 /* StartTaskStatus.HasToWait */ || status === 3 /* StartTaskStatus.UnknownError */) {
                agent.reset();
                this._workingAgentList.remove(agentNode);
                this._freeAgentStack.push(agent);
            }
            if (status === 0 /* StartTaskStatus.Done */ || status === 1 /* StartTaskStatus.CanResume */ || status === 3 /* StartTaskStatus.UnknownError */) {
                this._waitingTaskList.remove(current);
            }
            if (status === 0 /* StartTaskStatus.Done */ || status === 3 /* StartTaskStatus.UnknownError */) {
                ReferencePool.release(task);
            }
            current = next;
        }
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-20 09:52:01
 * @LastEditTime: 2025-03-20 09:59:20
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-base.ts
 * @Description:
 */
class TaskBase {
    /**任务默认优先级。 */
    defaultPriority = 0;
    _priority;
    _serialId;
    _isDone;
    constructor() {
        this._serialId = 0;
        this._priority = this.defaultPriority;
        this._isDone = false;
    }
    /**
     * 任务是否完成。
     */
    get isDone() {
        return this._isDone;
    }
    set isDone(value) {
        this._isDone = value;
    }
    /**
     * 获取任务的优先级。
     */
    get priority() {
        return this._priority;
    }
    /**
     * 获取任务的序列号。
     */
    get serialId() {
        return this._serialId;
    }
    /**
     * 初始化任务。
     * @param serialId 任务的序列号。
     * @param priority 任务的优先级。
     */
    init(serialId, priority) {
        this._serialId = serialId;
        this._priority = priority;
    }
    /**
     * 清理任务。
     */
    clear() {
        this._priority = this.defaultPriority;
        this._serialId = 0;
        this._isDone = false;
    }
}

/*
 * @Author: Feeling
 * @Date: 2026-04-07
 * @LastEditTime: 2026-04-07
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\task\task-infra.ts
 * @Description: 任务基础设施公开导出聚合，供 taskInfra 命名空间使用。
 */

var taskInfra = /*#__PURE__*/Object.freeze({
    __proto__: null,
    AgentTaskBase: TaskBase,
    FLAsyncTask: FLAsyncTask,
    FLAsyncTaskBase: FLAsyncTaskBase,
    FLAsyncTaskChain: FLAsyncTaskChain,
    FLAsyncTaskData: FLAsyncTaskData,
    get FLAsyncTaskExecuteMode () { return FLAsyncTaskExecuteMode; },
    FLAsyncTaskQueue: FLAsyncTaskQueue,
    TaskInfo: TaskInfo,
    TaskPool: TaskPool
});

/*
 * @Author: Feeling
 * @Date: 2025-03-20 22:52:14
 * @LastEditTime: 2026-03-26 12:25:00
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\task\index.ts
 * @Description:
 */

var index = /*#__PURE__*/Object.freeze({
    __proto__: null,
    AgentTaskBase: TaskBase,
    FLAsyncTask: FLAsyncTask,
    FLAsyncTaskBase: FLAsyncTaskBase,
    FLAsyncTaskChain: FLAsyncTaskChain,
    FLAsyncTaskData: FLAsyncTaskData,
    get FLAsyncTaskExecuteMode () { return FLAsyncTaskExecuteMode; },
    FLAsyncTaskQueue: FLAsyncTaskQueue,
    TaskBase: TaskBase$1,
    TaskInfo: TaskInfo,
    TaskManager: TaskManager,
    TaskPool: TaskPool
});

/**
 * Shared logical address resolver.
 */
class LogicalAssetAddressResolver {
    _defaultPackageName;
    constructor(options) {
        this._defaultPackageName = options?.defaultPackageName || "resources";
    }
    /**
     * Resolve the caller-provided logical address.
     * @param request Resolution request.
     * @returns Normalized address result.
     */
    resolve(request) {
        const packageName = normalizePackageName(request.bundleName, this._defaultPackageName);
        const sourceAssetName = request.assetName || packageName;
        const assetPath = normalizeAssetPath(sourceAssetName);
        return {
            packageName,
            assetPath,
            logicalAddress: createLogicalAddress(packageName, assetPath),
            cacheKey: createAssetCacheKey(packageName, assetPath),
            sourceBundleName: request.bundleName,
            sourceAssetName: request.assetName,
            operation: request.operation
        };
    }
}
/**
 * Normalize a logical package name.
 * @param bundleName Original package name.
 * @param defaultPackageName Default package name.
 * @returns Normalized package name.
 */
function normalizePackageName(bundleName, defaultPackageName = "resources") {
    const name = (bundleName || "").trim();
    return name || defaultPackageName;
}
/**
 * Normalize an asset path.
 * @param assetName Original asset name or path.
 * @returns Normalized asset path.
 */
function normalizeAssetPath(assetName) {
    const path = (assetName || "").trim();
    if (!path) {
        throw new FlFrameworkException("Asset path is invalid.");
    }
    return path.replace(/\\/g, "/");
}
/**
 * Build a unified logical address.
 * @param packageName Logical package name.
 * @param assetPath Logical asset path.
 * @returns Logical address string.
 */
function createLogicalAddress(packageName, assetPath) {
    return `${normalizePackageName(packageName)}/${normalizeAssetPath(assetPath)}`;
}
/**
 * Build a unified cache key.
 * @param packageName Logical package name.
 * @param assetPath Logical asset path.
 * @returns Cache key string.
 */
function createAssetCacheKey(packageName, assetPath) {
    return `${normalizePackageName(packageName)}_${normalizeAssetPath(assetPath)}`;
}

/**
 * Unity 默认资源地址解析器。
 */
class DefaultUnityAssetAddressResolver {
    _logicalAddressResolver = new LogicalAssetAddressResolver();
    resolve(request) {
        const resolved = this._logicalAddressResolver.resolve(request);
        return {
            ...resolved,
            addressKey: resolved.logicalAddress
        };
    }
}
/**
 * Unity 可配置资源桥接适配器。
 * 用于把部分桥接钩子补齐为完整 `UnityAssetBridge`。
 */
class ConfigurableUnityAssetBridge {
    _hooks;
    _missingBridgeMessageFactory;
    constructor(_hooks = {}, _missingBridgeMessageFactory) {
        this._hooks = _hooks;
        this._missingBridgeMessageFactory = _missingBridgeMessageFactory;
    }
    loadAsset(address, assetType) {
        if (this._hooks.loadAsset) {
            return this._hooks.loadAsset(address, assetType);
        }
        return Promise.reject(this.createMissingBridgeError({
            operation: "asset",
            address
        }));
    }
    loadPrefab(address) {
        if (this._hooks.loadPrefab) {
            return this._hooks.loadPrefab(address);
        }
        return Promise.reject(this.createMissingBridgeError({
            operation: "prefab",
            address
        }));
    }
    loadBundle(address) {
        if (this._hooks.loadBundle) {
            return this._hooks.loadBundle(address);
        }
        return Promise.reject(this.createMissingBridgeError({
            operation: "bundle",
            address
        }));
    }
    loadRemote(url, ext) {
        if (this._hooks.loadRemote) {
            return this._hooks.loadRemote(url, ext);
        }
        return Promise.reject(this.createMissingBridgeError({
            operation: "remote",
            url
        }));
    }
    createMissingBridgeError(context) {
        const message = this._missingBridgeMessageFactory?.(context);
        if (message instanceof Error) {
            return message;
        }
        if (typeof message === "string" && message.length > 0) {
            return new Error(message);
        }
        if (context.operation === "remote") {
            return new Error(`UnityAssetHelper 缺少 remote 桥接实现: ${context.url}.`);
        }
        return new Error(`UnityAssetHelper 缺少 ${context.operation} 桥接实现: ${context.address?.addressKey}.`);
    }
}
class UnityAssetHelper {
    _updateEventHandler = new FCEventHandler();
    _loadCompleteEventHandler = new FCEventHandler();
    _errorEventHandler = new FCEventHandler();
    _bridge;
    _addressResolver;
    constructor(options) {
        const directBridge = options;
        if (this.isBridge(directBridge)) {
            this._bridge = directBridge;
            this._addressResolver = new DefaultUnityAssetAddressResolver();
            return;
        }
        const helperOptions = options;
        this._bridge = this.resolveBridge(helperOptions);
        this._addressResolver = helperOptions?.addressResolver ?? new DefaultUnityAssetAddressResolver();
    }
    LoadAssetAgentHelperUpdate = {
        add: (handler) => this._updateEventHandler.subscribe(handler),
        remove: (handler) => this._updateEventHandler.unsubscribe(handler)
    };
    LoadAssetAgentHelperLoadComplete = {
        add: (handler) => this._loadCompleteEventHandler.subscribe(handler),
        remove: (handler) => this._loadCompleteEventHandler.unsubscribe(handler)
    };
    LoadAssetAgentHelperError = {
        add: (handler) => this._errorEventHandler.subscribe(handler),
        remove: (handler) => this._errorEventHandler.unsubscribe(handler)
    };
    loadAsset(bundleName, assetName, assetType, loadAssetCallback) {
        void this.loadAssetAsync(bundleName, assetName, assetType)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error) => loadAssetCallback?.(FLAssetHandle.create(null, 0, error)));
    }
    async loadAssetAsync(bundleName, assetName, assetType) {
        return this.wrapAssetLoad(FLLoadAssetProgressType.LoadAsset, async () => {
            const address = this.resolveAddress(bundleName, assetName, "asset");
            return this._bridge.loadAsset(address, assetType);
        });
    }
    loadPrefab(bundleName, assetName, loadAssetCallback) {
        void this.loadPrefabAsync(bundleName, assetName)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error) => loadAssetCallback?.(FLAssetHandle.create(null, 0, error)));
    }
    async loadPrefabAsync(bundleName, assetName) {
        return this.wrapAssetLoad(FLLoadAssetProgressType.LoadAsset, async () => {
            const address = this.resolveAddress(bundleName, assetName, "prefab");
            return this._bridge.loadPrefab(address);
        });
    }
    loadRemote(url, loadAssetCallback, ext) {
        const startTime = Date.now();
        void this.loadRemoteAsync(url, ext)
            .then((remoteAsset) => loadAssetCallback?.(FLAssetHandle.create(remoteAsset, Date.now() - startTime, null)))
            .catch((error) => loadAssetCallback?.(FLAssetHandle.create(null, Date.now() - startTime, error)));
    }
    async loadRemoteAsync(url, ext) {
        const startTime = Date.now();
        this.emitUpdate(FLLoadAssetProgressType.LoadAsset, 0);
        try {
            const remoteAsset = await this._bridge.loadRemote(url, ext);
            this.emitUpdate(FLLoadAssetProgressType.LoadAsset, 1);
            this.emitLoadComplete(remoteAsset);
            return remoteAsset;
        }
        catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }
    loadBundle(bundleName, loadAssetCallback) {
        const startTime = Date.now();
        void this.loadBundleAsync(bundleName)
            .then((bundle) => loadAssetCallback?.(FLAssetHandle.create(bundle, Date.now() - startTime, null)))
            .catch((error) => loadAssetCallback?.(FLAssetHandle.create(null, Date.now() - startTime, error)));
    }
    async loadBundleAsync(bundleName) {
        const startTime = Date.now();
        this.emitUpdate(FLLoadAssetProgressType.LoadBundle, 0);
        try {
            const address = this.resolveAddress(bundleName, bundleName, "bundle");
            const bundle = await this._bridge.loadBundle(address);
            this.emitUpdate(FLLoadAssetProgressType.LoadBundle, 1);
            this.emitLoadComplete(bundle);
            return bundle;
        }
        catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }
    resolveAddress(bundleName, assetName, operation) {
        return this._addressResolver.resolve({
            bundleName,
            assetName,
            operation
        });
    }
    resolveBridge(options) {
        const bridge = options?.bridge;
        if (this.isBridge(bridge)) {
            return bridge;
        }
        return new ConfigurableUnityAssetBridge(bridge, options?.missingBridgeMessageFactory);
    }
    async wrapAssetLoad(progressType, runner) {
        const startTime = Date.now();
        this.emitUpdate(progressType, 0);
        try {
            const loadedAsset = await runner();
            const duration = Date.now() - startTime;
            this.emitUpdate(progressType, 1);
            this.emitLoadComplete(loadedAsset);
            return FLAssetHandle.create(loadedAsset, duration, null);
        }
        catch (error) {
            this.emitError(this.mapStatus(error), this.formatError(error));
            throw this.withDuration(error, startTime);
        }
    }
    emitUpdate(type, progress) {
        const eventArgs = LoadAssetAgentHelperUpdateEventArgs.create(type, progress);
        this._updateEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    emitLoadComplete(loadedAsset) {
        const eventArgs = LoadAssetAgentHelperLoadCompleteEventArgs.create(loadedAsset);
        this._loadCompleteEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    emitError(status, errorMessage) {
        const eventArgs = LoadAssetAgentHelperErrorEventArgs.create(status, errorMessage);
        this._errorEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    mapStatus(error) {
        const message = this.formatError(error).toLowerCase();
        if (message.includes("not found") || message.includes("does not exist")) {
            return 1 /* fl.asset.FLLoadAssetStatus.NotExist */;
        }
        return 5 /* fl.asset.FLLoadAssetStatus.AssetError */;
    }
    formatError(error) {
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }
    withDuration(error, startTime) {
        return new Error(`${this.formatError(error)} (after ${Date.now() - startTime} ms)`);
    }
    isBridge(value) {
        const candidate = value;
        return typeof candidate?.loadAsset === "function"
            && typeof candidate.loadPrefab === "function"
            && typeof candidate.loadBundle === "function"
            && typeof candidate.loadRemote === "function";
    }
}

/**
 * Unity 资源释放后端。
 * 用于把框架 ownership 生命周期映射到 Unity 宿主实现。
 */
class UnityAssetReleaseBackend {
    _bridge;
    /**
     * 创建 Unity 资源释放后端。
     * @param options 释放桥接配置。
     */
    constructor(options) {
        if (this.isBridge(options)) {
            this._bridge = options;
            return;
        }
        this._bridge = options?.bridge ?? {};
    }
    /**
     * 触发 Unity 侧资源 retain。
     * @param asset 原生资源对象。
     */
    retainAsset(asset) {
        this._bridge.retainAsset?.(asset);
    }
    /**
     * 触发 Unity 侧资源 release。
     * @param asset 原生资源对象。
     */
    releaseAsset(asset) {
        this._bridge.releaseAsset?.(asset);
    }
    /**
     * 触发 Unity 侧 bundle retain。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    retainBundle(bundleName, bundle) {
        this._bridge.retainBundle?.(bundleName, bundle);
    }
    /**
     * 触发 Unity 侧 bundle release。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    releaseBundle(bundleName, bundle) {
        this._bridge.releaseBundle?.(bundleName, bundle);
    }
    isBridge(value) {
        const candidate = value;
        return typeof candidate?.retainAsset === "function"
            && typeof candidate.releaseAsset === "function"
            && typeof candidate.retainBundle === "function"
            && typeof candidate.releaseBundle === "function";
    }
}

class UnityEntityGroupHelper {
    hostRoot;
    constructor(hostRoot) {
        this.hostRoot = hostRoot;
    }
}

/**
 * Unity UI 分组帮助器。
 * 默认只缓存深度值；如果项目传入 `setDepth`，则会在深度变化时同步通知宿主层。
 */
class UnityUIGroupHelper {
    _setDepthHandler;
    _depth = 0;
    /**
     * 宿主侧 UI 分组根对象。
     */
    hostRoot;
    /**
     * 创建 Unity UI 分组帮助器。
     * @param options 宿主根对象或构造参数。
     */
    constructor(options) {
        if (this.isOptions(options)) {
            this.hostRoot = options.hostRoot;
            this._setDepthHandler = options.setDepth;
            return;
        }
        this.hostRoot = options;
    }
    /**
     * 设置分组深度。
     * @param depth 分组深度。
     */
    setDepth(depth) {
        this._depth = depth;
        this._setDepthHandler?.(depth, this.hostRoot);
    }
    /**
     * 当前缓存的分组深度。
     */
    get depth() {
        return this._depth;
    }
    /**
     * 判断入参是否为构造参数对象。
     * @param value 待判断参数。
     * @returns 是否为配置对象。
     */
    isOptions(value) {
        return typeof value === "object"
            && value != null
            && ("hostRoot" in value || "setDepth" in value);
    }
}

/**
 * Unity 运行时框架驱动器。
 * 用于把 `bootstrap / update / shutdown` 封装成统一生命周期入口，
 * 方便 Puerts、MonoBehaviour 代理或其它宿主桥接层直接复用。
 */
class UnityFrameworkDriver {
    _context = null;
    /**
     * 当前驱动器持有的框架上下文。
     */
    get context() {
        return this._context;
    }
    /**
     * 是否已经完成 bootstrap。
     */
    get hasBootstrapped() {
        return this._context != null;
    }
    /**
     * 启动 Unity 版本框架。
     * @param options Unity bootstrap 参数。
     * @returns 启动后的框架上下文。
     */
    bootstrap(options) {
        this._context = bootstrapUnityFramework(options);
        return this._context;
    }
    /**
     * 驱动框架更新。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒；未传时默认等于 `elapseSeconds`。
     */
    update(elapseSeconds, realElapseSeconds = elapseSeconds) {
        FLFrameworkLaunch.update(elapseSeconds, realElapseSeconds);
    }
    /**
     * 关闭框架并清空驱动器上下文。
     */
    shutdown() {
        try {
            FLFrameworkLaunch.shutdown();
        }
        finally {
            this._context = null;
        }
    }
}
/**
 * 绑定 Unity 适配层辅助器到框架模块。
 * 该接口只负责宿主桥接装配，不负责 UI 分组、实体分组或网络通道创建。
 * @param options Unity 宿主桥接参数。
 */
function bindUnityFrameworkAdapters(options) {
    const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
    const uiModule = FLFrameworkLaunch.getModule(UIModule);
    const entityModule = FLFrameworkLaunch.getModule(EntityModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(FLObjectPoolModule);
    const localizationModule = FLFrameworkLaunch.getModule(LocalizationModule);
    assetModule.addLoadAssetAgentHelper(options.assetHelper);
    if (options.assetReleaseBackend !== undefined) {
        assetModule.setReleaseBackend(options.assetReleaseBackend);
    }
    else if (options.assetReleaseBackendOptions) {
        assetModule.setReleaseBackend(new UnityAssetReleaseBackend(options.assetReleaseBackendOptions));
    }
    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(options.uiCtrlHelper);
    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(options.entityHelper);
    if (options.localizationHelper) {
        localizationModule.setLocalizationHelper(options.localizationHelper);
    }
}
/**
 * 使用 Unity 适配层一键完成框架装配。
 * 在 `bindUnityFrameworkAdapters()` 的基础上，补齐默认 UI 分组、实体分组与可选网络通道创建。
 * @param options Unity bootstrap 参数。
 * @returns 启动后的框架上下文。
 */
function bootstrapUnityFramework(options) {
    validateUnityFrameworkAdapterOptions(options);
    const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(FLObjectPoolModule);
    const uiModule = FLFrameworkLaunch.getModule(UIModule);
    const entityModule = FLFrameworkLaunch.getModule(EntityModule);
    const networkModule = FLFrameworkLaunch.getModule(NetworkModule);
    const uiGroupName = options.uiGroupName ?? "UI";
    const popupGroupName = options.popupGroupName ?? "Popup";
    const entityGroupName = options.entityGroupName ?? "Entity";
    const hasBootstrappedState = uiModule.uiGroupCount > 0
        || entityModule.entityGroupCount > 0
        || networkModule.channelCount > 0
        || assetModule.hasLoadAssetAgentHelper();
    if (hasBootstrappedState) {
        throw new FlFrameworkException("Unity framework has already been bootstrapped. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.");
    }
    if (uiGroupName === popupGroupName) {
        throw new FlFrameworkException("Unity UI group name and popup group name must be different.");
    }
    const uiGroupHelper = options.uiGroupHelper ?? new UnityUIGroupHelper(options.uiGroupOptions);
    const popupGroupHelper = options.popupGroupHelper ?? new UnityUIGroupHelper(options.popupGroupOptions);
    const entityGroupHelper = options.entityGroupHelper ?? new UnityEntityGroupHelper(options.entityGroupRoot);
    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;
    if (options.networkChannelHelper && networkModule.hasNetChannel(networkChannelId)) {
        throw new FlFrameworkException(`Unity network channel ${networkChannelId} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    bindUnityFrameworkAdapters(options);
    if (!uiModule.addUIGroup(uiGroupName, uiGroupHelper, 0)) {
        throw new FlFrameworkException(`Unity UI group ${uiGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    if (!uiModule.addUIGroup(popupGroupName, popupGroupHelper, 100)) {
        throw new FlFrameworkException(`Unity UI group ${popupGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    if (!entityModule.addEntityGroup(entityGroupName, options.entityInstanceAutoReleaseInterval ?? 60, options.entityInstanceCapacity ?? 64, options.entityInstanceExpireTime ?? 120, options.entityInstancePriority ?? 0, entityGroupHelper)) {
        throw new FlFrameworkException(`Unity entity group ${entityGroupName} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    if (options.networkChannelHelper) {
        networkModule.createNetChannel(networkChannelId, options.networkChannelHelper, networkRpcTimeout);
    }
    return {
        assetModule,
        objectPoolModule,
        uiModule,
        entityModule,
        networkModule
    };
}
function validateUnityFrameworkAdapterOptions(options) {
    if (!options.assetHelper) {
        throw new FlFrameworkException("Unity assetHelper is invalid.");
    }
    if (!options.uiCtrlHelper) {
        throw new FlFrameworkException("Unity uiCtrlHelper is invalid.");
    }
    if (!options.entityHelper) {
        throw new FlFrameworkException("Unity entityHelper is invalid.");
    }
}

class UnityEntity {
    _handle;
    _entityId = 0;
    _bundleName = "";
    _entityAssetName = "";
    _entityGroup = null;
    constructor(_handle) {
        this._handle = _handle;
    }
    get id() {
        return this._entityId;
    }
    get bundleName() {
        return this._bundleName;
    }
    get entityAssetName() {
        return this._entityAssetName;
    }
    get handle() {
        return this._handle;
    }
    get entityGroup() {
        return this._entityGroup;
    }
    onInit(entityId, entityAssetName, entityGroup, isNewInstance, userData) {
        this._entityId = entityId;
        this._entityAssetName = entityAssetName;
        this._entityGroup = entityGroup;
        this._bundleName = userData?.bundleName ?? "";
        this._handle.setActive?.(true);
    }
    onRecycle() {
        this._handle.removeFromParent?.();
        this._handle.setActive?.(false);
    }
    onShow(userData) {
        this._handle.setActive?.(true);
    }
    onHide(isShutdown, userData) {
        this._handle.setActive?.(false);
        if (isShutdown) {
            this._handle.removeFromParent?.();
        }
    }
    onAttached(childEntity, userData) {
        childEntity.handle.setParent?.(this._handle);
    }
    onDetached(childEntity, userData) {
        childEntity.handle.removeFromParent?.();
    }
    onAttachTo(parentEntity, userData) {
        this._handle.setParent?.(parentEntity.handle);
    }
    onDetachFrom(parentEntity, userData) {
        this._handle.removeFromParent?.();
    }
    onUpdate(elapseSeconds, realElapseSeconds) {
    }
}

class UnityEntityHelper {
    _registry;
    _instantiate;
    constructor(_registry, _instantiate) {
        this._registry = _registry;
        this._instantiate = _instantiate;
    }
    instantiateEntity(entityAsset) {
        return this._instantiate(entityAsset);
    }
    createEntity(entityInstance, entityGroup, userData, context) {
        const handle = entityInstance;
        const assetName = context?.entityAssetName
            ?? userData?.entityAssetName
            ?? "";
        const config = this._registry[assetName];
        const entity = config?.entityFactory?.(handle, entityGroup, userData);
        handle.setParent?.(entityGroup.helper.hostRoot ?? null);
        return entity ?? new UnityEntity(handle);
    }
    releaseEntity(entityAsset, entityInstance) {
        entityInstance.removeFromParent?.();
        entityInstance.setActive?.(false);
    }
    getConfigByAssetName(assetName) {
        const config = this._registry[assetName];
        if (!config) {
            throw new FlFrameworkException(`Missing Unity entity config for ${assetName}.`);
        }
        return config;
    }
}

function createUnityNetworkChannel(channelId, helper, rpcTimeout = 10000) {
    const networkModule = FLFrameworkLaunch.getModule(NetworkModule);
    return networkModule.createNetChannel(channelId, helper, rpcTimeout);
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
/**
 * 将标准数据包序列化为底层可发送的二进制数据。
 * @param packet 标准数据包。
 * @returns 序列化后的二进制数据。
 */
function packetToJsonArrayBuffer(packet) {
    const raw = JSON.stringify({
        cmd: packet.cmd,
        type: packet.type,
        seq: packet.seq,
        rpcCallId: packet.rpcCallId,
        errorCode: packet.errorCode ?? 0,
        errorMessage: packet.errorMessage ?? null,
        payload: Array.from(packet.payload)
    });
    return textEncoder.encode(raw).buffer;
}
/**
 * JSON 数据包编解码公共基类。
 */
class JsonNetworkCodecBase {
    _unsupportedPayloadMessage;
    constructor(_unsupportedPayloadMessage) {
        this._unsupportedPayloadMessage = _unsupportedPayloadMessage;
    }
    /**
     * 将框架请求对象编码为标准数据包。
     * @param request 框架请求对象。
     * @returns 标准数据包。
     */
    encode(request) {
        return this.createPacket({
            cmd: Number(request.messageId),
            type: request.getMessageType(),
            seq: request.getSequence(),
            rpcCallId: request.getRpcCallId(),
            payload: textEncoder.encode(JSON.stringify(request.message ?? {}))
        });
    }
    /**
     * 将底层原始数据解码为标准数据包。
     * @param data 底层原始数据。
     * @returns 标准数据包。
     */
    decode(data) {
        const raw = JSON.parse(textDecoder.decode(this.toUint8Array(data)));
        const sequence = resolveNetMessageSequence(raw.seq, raw.rpcCallId);
        return this.createPacket({
            cmd: raw.cmd,
            type: resolveNetMessageType(raw.type),
            seq: sequence,
            rpcCallId: sequence,
            errorCode: raw.errorCode ?? 0,
            errorMessage: typeof raw.errorMessage === "string" ? raw.errorMessage : null,
            payload: Uint8Array.from(raw.payload ?? [])
        });
    }
    /**
     * 将标准数据包中的消息体解析为响应对象。
     * @param packet 标准数据包。
     * @returns 解析后的响应对象。
     */
    parseBody(packet) {
        const json = textDecoder.decode(packet.payload);
        if (!json) {
            return {
                errorCode: packet.errorCode ?? 0,
                errorMessage: packet.errorMessage ?? null
            };
        }
        const body = JSON.parse(json);
        const responseBody = body;
        if (typeof responseBody.errorCode !== "number") {
            responseBody.errorCode = packet.errorCode ?? 0;
        }
        if (responseBody.errorMessage == null && typeof packet.errorMessage === "string") {
            responseBody.errorMessage = packet.errorMessage;
        }
        return responseBody;
    }
    /**
     * 将标准数据包序列化为底层可发送的二进制数据。
     * @param packet 标准数据包。
     * @returns 序列化后的二进制数据。
     */
    packetToArrayBuffer(packet) {
        return packetToJsonArrayBuffer(packet);
    }
    /**
     * 将支持的底层负载类型统一转换为 `Uint8Array`。
     * @param data 底层原始数据。
     * @returns 标准二进制负载。
     */
    toUint8Array(data) {
        if (data instanceof Uint8Array) {
            return data;
        }
        if (ArrayBuffer.isView(data)) {
            return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        }
        if (data instanceof ArrayBuffer) {
            return new Uint8Array(data);
        }
        if (typeof data === "string") {
            return textEncoder.encode(data);
        }
        throw new FlFrameworkException(this._unsupportedPayloadMessage);
    }
}

class UnityNetworkChannelHelper extends BaseNetworkChannelHelper {
    codec;
    constructor(codec = new UnityJsonNetworkCodec()) {
        super();
        this.codec = codec;
    }
    get binaryType() {
        return "arraybuffer";
    }
    init(channel) {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new UnityMessageReceiveHeaderHandler(this.codec));
        this._channel.registerReceiveBodyHandler(new UnityMessageReceiveBodyHandler(this.codec));
        this._channel.registerSendHandler(new UnityMessageSendHandler(this.codec));
    }
    prepareConnect() {
    }
}
class UnityJsonNetworkCodec extends JsonNetworkCodecBase {
    constructor() {
        super("Unsupported Unity network payload type.");
    }
    createPacket(packet) {
        return { ...packet };
    }
}
class UnityMessageReceiveHeaderHandler {
    codec;
    msgHeaderLength = 0;
    id = 0;
    msgLength = 0;
    isCompressed = false;
    sequence = 0;
    rpcCallId = 0;
    messageType = NetMessageType.Unknown;
    errorCode = 0;
    errorMessage = null;
    bodyData = null;
    constructor(codec) {
        this.codec = codec;
    }
    handler(data) {
        const packet = this.codec.decode(data);
        this.id = packet.cmd;
        this.sequence = packet.seq;
        this.rpcCallId = packet.rpcCallId;
        this.messageType = packet.type;
        this.errorCode = packet.errorCode ?? 0;
        this.errorMessage = packet.errorMessage ?? null;
        this.msgLength = packet.payload.byteLength;
        this.bodyData = packet;
        return true;
    }
}
class UnityMessageReceiveBodyHandler {
    codec;
    constructor(codec) {
        this.codec = codec;
    }
    handler(source, messageObject) {
        const packet = source;
        messageObject.messageData = this.codec.parseBody(packet);
        return true;
    }
}
class UnityMessageSendHandler {
    codec;
    _id = 0;
    _msgLength = 0;
    constructor(codec) {
        this.codec = codec;
    }
    get msgHeaderLength() {
        return 0;
    }
    get id() {
        return this._id;
    }
    get msgLength() {
        return this._msgLength;
    }
    get isCompressed() {
        return false;
    }
    get limitCompressLength() {
        return 0;
    }
    handler(sendStream, request) {
        const packet = this.codec.encode(request);
        this._id = packet.cmd;
        this._msgLength = packet.payload.byteLength;
        sendStream.setNetData(packetToJsonArrayBuffer(packet));
        return true;
    }
}

class UnityUICtrl {
    _handle;
    _uiid = 0;
    _assetName = "";
    _group = null;
    _pauseCoveredUICtrl = false;
    _depthInGroup = 0;
    constructor(_handle) {
        this._handle = _handle;
    }
    get UIID() {
        return this._uiid;
    }
    get uiCtrlAssetName() {
        return this._assetName;
    }
    get uiHandler() {
        return this._handle;
    }
    get uiGroup() {
        return this._group;
    }
    get depthInGroup() {
        return this._depthInGroup;
    }
    get pauseCoverdUICtrl() {
        return this._pauseCoveredUICtrl;
    }
    onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData) {
        this._uiid = UIID;
        this._assetName = uiCtrlAssetName;
        this._group = uiGroup;
        this._pauseCoveredUICtrl = pauseCoverdUiCtrl;
        this._handle.setActive?.(true);
    }
    onShow(userData) {
        this._handle.setActive?.(true);
    }
    onRecycle() {
        this._handle.removeFromParent?.();
        this._handle.setActive?.(false);
    }
    onClose(isShutdown, userData) {
        this._handle.setActive?.(false);
        if (isShutdown) {
            this._handle.removeFromParent?.();
        }
    }
    onPause() {
    }
    onResume() {
    }
    onCover() {
    }
    onUncover() {
    }
    onActive(userData) {
        this._handle.setActive?.(true);
    }
    onUpdate(elapseSeconds, realElapseSec) {
    }
    onDepthChanged(uiGroupDepth, depthInGroup) {
        this._depthInGroup = depthInGroup;
        this._handle.setDepth?.(uiGroupDepth + depthInGroup);
    }
}

class UnityUICtrlHelper {
    _registry;
    _instantiate;
    constructor(_registry, _instantiate) {
        this._registry = _registry;
        this._instantiate = _instantiate;
    }
    instantiateUICtrl(uiCtrlAsset) {
        return this._instantiate(uiCtrlAsset);
    }
    createUICtrl(uiCtrlInstance, uiGroup, userData, context) {
        const handle = uiCtrlInstance;
        const resolvedUIID = context?.UIID || this.findUIIDByAssetPath(context?.prefabPath || this.resolveAssetName(userData));
        const config = resolvedUIID ? this._registry[resolvedUIID] : undefined;
        const ctrl = config?.ctrlFactory?.(handle, uiGroup, userData);
        handle.setParent?.(uiGroup.groupHelper.hostRoot ?? null);
        return ctrl ?? new UnityUICtrl(handle);
    }
    releaseUICtrl(uiCtrlAsset, uiCtrlInstance) {
        uiCtrlInstance.removeFromParent?.();
        uiCtrlInstance.setActive?.(false);
    }
    getUICtrlShowConfig(UIID) {
        const config = this._registry[UIID];
        if (!config) {
            throw new FlFrameworkException(`Missing Unity UI config mapping for UIID ${UIID}.`);
        }
        return {
            bundleName: config.bundleName,
            prefabPath: config.prefabPath
        };
    }
    findUIIDByAssetPath(assetPath) {
        for (const [key, config] of Object.entries(this._registry)) {
            if (config.prefabPath === assetPath) {
                return Number(key);
            }
        }
        return 0;
    }
    resolveAssetName(userData) {
        return userData?.prefabPath
            ?? userData?.uiCtrlAssetName
            ?? "";
    }
}

/**
 * Unity 适配器命名空间。
 * 供项目侧通过 `import { unityAdapter } from "fl-framework"` 统一访问 Unity 宿主桥接能力。
 */
const unityAdapter = {
    bindUnityFrameworkAdapters,
    bootstrapUnityFramework,
    UnityFrameworkDriver,
    createUnityNetworkChannel,
    LogicalAssetAddressResolver,
    DefaultUnityAssetAddressResolver,
    ConfigurableUnityAssetBridge,
    UnityAssetHelper,
    UnityAssetReleaseBackend,
    UnityUICtrl,
    UnityUICtrlHelper,
    UnityUIGroupHelper,
    UnityEntity,
    UnityEntityHelper,
    UnityEntityGroupHelper,
    UnityNetworkChannelHelper,
    UnityJsonNetworkCodec
};

export { ConfigurableUnityAssetBridge, DefaultUnityAssetAddressResolver, index$f as Entity, FCEventHandler, FLAsyncTask, FLAsyncTaskBase, FLAsyncTaskChain, FLAsyncTaskData, FLAsyncTaskExecuteMode, FLAsyncTaskQueue, FLFrameworkLaunch, FLFrameworkLinkedList, FLFrameworkModule, FLLogger, FLSingleton, IVariable, Identifiable, LinkedList, LinkedListNode, LogicalAssetAddressResolver, Queue, ReferenceCollection, ReferencePool, ReferencePoolInfo, Stack, TypeNamePair, UUIDGenerator, UnityAssetHelper, UnityAssetReleaseBackend, UnityEntity, UnityEntityGroupHelper, UnityEntityHelper, UnityFrameworkDriver, UnityJsonNetworkCodec, UnityNetworkChannelHelper, UnityUICtrl, UnityUICtrlHelper, UnityUIGroupHelper, Variable, index$j as asset, bindUnityFrameworkAdapters, bootstrapUnityFramework, createAssetCacheKey, createLogicalAddress, createUnityNetworkChannel, index$l as event, index$m as fsm, index$2 as helper, index$d as http, index$3 as localization, index$1 as mvvm, index$7 as net, normalizeAssetPath, normalizePackageName, index$i as objectPool, index$e as procedure, index as task, taskInfra, testAsyncTask, index$h as ui, unityAdapter };
