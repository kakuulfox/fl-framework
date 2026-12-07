class FCEventHandler {
    handlers = new Set();
    subscribe(handler) {
        this.handlers.add(handler);
        return () => this.unsubscribe(handler);
    }
    unsubscribe(handler) {
        this.handlers.delete(handler);
    }
    clear() {
        this.handlers.clear();
    }
    fire(sender, args) {
        if (this.handlers.size === 0) {
            return;
        }
        if (this.handlers.size === 1) {
            const single = this.handlers.values().next().value;
            single?.(sender, args);
            return;
        }
        const snapshot = Array.from(this.handlers);
        for (let i = 0; i < snapshot.length; i++) {
            snapshot[i](sender, args);
        }
    }
    get isEmpty() {
        return this.handlers.size === 0;
    }
    get length() {
        return this.handlers.size;
    }
}

/**
 * 唯一类型标识基类（替代 C# `Type` 哈希标识）。
 */
class Identifiable {
    static _typeSymbolsCache = null;
    static get _typeSymbols() {
        return (Identifiable._typeSymbolsCache ??= new WeakMap());
    }
    /** 获取当前构造函数对应的唯一类型 `symbol`。 */
    static get typeId() {
        const map = Identifiable._typeSymbols;
        let sym = map.get(this);
        if (!sym) {
            sym = Symbol(this.name);
            map.set(this, sym);
        }
        return sym;
    }
    /** 实例访问所属类的唯一类型 `symbol`。 */
    get typeId() {
        return this.constructor.typeId;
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

const POOLED_MARK = Symbol("fl.reference.pooled");
function markReferencePooledState(reference, isPooled, fallbackSet) {
    const markable = reference;
    if (POOLED_MARK in markable) {
        markable[POOLED_MARK] = isPooled;
        return fallbackSet;
    }
    if (Object.isExtensible(reference)) {
        Object.defineProperty(reference, POOLED_MARK, {
            value: isPooled,
            writable: true,
            enumerable: false,
            configurable: true
        });
        return fallbackSet;
    }
    if (isPooled) {
        const set = fallbackSet ?? new Set();
        set.add(reference);
        return set;
    }
    fallbackSet?.delete(reference);
    return fallbackSet;
}
function isReferencePooled(reference, fallbackSet) {
    if (!reference) {
        return false;
    }
    const markable = reference;
    if (markable[POOLED_MARK] === true) {
        return true;
    }
    return fallbackSet !== null && fallbackSet.has(reference);
}
class ReferenceCollection {
    _freeStack;
    _nonExtensiblePooledSet;
    _referenceType;
    _usingReferenceCount;
    _acquireReferenceCount;
    _releaseReferenceCount;
    _addReferenceCount;
    _removeReferenceCount;
    constructor(referenceType) {
        this._freeStack = [];
        this._nonExtensiblePooledSet = null;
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
        return this._freeStack.length;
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
        if (this._freeStack.length > 0) {
            const reference = this._freeStack.pop();
            this._nonExtensiblePooledSet = markReferencePooledState(reference, false, this._nonExtensiblePooledSet);
            reference.reuse?.();
            return reference;
        }
        this._addReferenceCount++;
        const created = new type();
        this._nonExtensiblePooledSet = markReferencePooledState(created, false, this._nonExtensiblePooledSet);
        return created;
    }
    release(reference, enableStrictCheck) {
        if (isReferencePooled(reference, this._nonExtensiblePooledSet)) {
            if (enableStrictCheck) {
                throw new FlFrameworkException("The reference has been repeat released.");
            }
            return;
        }
        let releaseError = null;
        if (reference) {
            try {
                reference.clear();
            }
            catch (error) {
                releaseError = error;
            }
        }
        this._releaseReferenceCount++;
        this._usingReferenceCount--;
        if (releaseError != null) {
            throw releaseError;
        }
        if (reference) {
            this._freeStack.push(reference);
            this._nonExtensiblePooledSet = markReferencePooledState(reference, true, this._nonExtensiblePooledSet);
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
        while (count-- > 0) {
            const instance = new type();
            this._freeStack.push(instance);
            this._nonExtensiblePooledSet = markReferencePooledState(instance, true, this._nonExtensiblePooledSet);
        }
    }
    remove(count) {
        if (count > this._freeStack.length) {
            count = this._freeStack.length;
        }
        this._removeReferenceCount += count;
        while (count-- > 0) {
            const removed = this._freeStack.pop();
            if (removed) {
                this._nonExtensiblePooledSet = markReferencePooledState(removed, false, this._nonExtensiblePooledSet);
            }
        }
    }
    removeAll() {
        const len = this._freeStack.length;
        this._removeReferenceCount += len;
        for (let i = 0; i < len; i++) {
            const item = this._freeStack[i];
            if (item) {
                this._nonExtensiblePooledSet = markReferencePooledState(item, false, this._nonExtensiblePooledSet);
            }
        }
        this._freeStack.length = 0;
        this._nonExtensiblePooledSet?.clear();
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

class ReferencePool {
    static _referenceMapCache = null;
    /** 开启严格检测，重复回收引用将会抛出异常 */
    static _enableStrictCheck = false;
    static get _referenceMap() {
        return (this._referenceMapCache ??= new Map());
    }
    static get enableStrictCheck() {
        return this._enableStrictCheck;
    }
    static set enableStrictCheck(value) {
        this._enableStrictCheck = value;
    }
    /** 获取引用池的数量 */
    static get size() {
        return this._referenceMap.size;
    }
    /** 获取所有引用池的信息 */
    static getAllReferencePoolInfos(results) {
        let index = 0;
        results = results || [];
        results.length = 0;
        this._referenceMap.forEach((value, key) => {
            results[index++] = new ReferencePoolInfo(key, value.size, value.usingReferenceCount, value.acquireReferenceCount, value.releaseReferenceCount, value.addReferenceCount, value.removeReferenceCount);
        });
        return results;
    }
    /** 清空所有引用池 */
    static clearAll() {
        this._referenceMap.forEach((value) => {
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
     * @param type 引用类型
     * @param count 添加数量
     */
    static add(type, count) {
        this.internalCheckReferenceType(type);
        this.getReferenceCollection(type).add(count, type);
    }
    /**
     * 移除引用。
     * @param type 引用类型
     * @param count 移除数量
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
        if (typeof type !== "function") {
            throw new FlFrameworkException("ReferenceType is not a valid constructor function.");
        }
    }
    /**
     * 获取引用池集合。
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
        return referenceCollection;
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
            return this.insertNodeBefore(this._head, value);
        }
        else {
            return this._addValueBefore(this._head, value);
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
        node.prev = null;
        node.next = null;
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
            newNode.prev = null;
            newNode.next = null;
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
            newNode.prev = null;
            newNode.next = null;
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
        if (!node || node.list !== this) {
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
        this._cachedNodes = [];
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
        return this._cachedNodes.length;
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
            const next = current.next;
            this.releaseNode(current);
            current = next;
        }
        this._linkedList.clear();
    }
    clearCacheNodes() {
        this._cachedNodes.length = 0;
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
            const removed = this._linkedList.remove(node);
            if (removed) {
                this.releaseNode(node);
            }
            return removed;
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
    }
    removeLast() {
        const node = this._linkedList.last;
        if (node) {
            this._linkedList.remove(node);
            this.releaseNode(node);
        }
    }
    getEnumerator() {
        return this._linkedList[Symbol.iterator]();
    }
    acquireNode(value) {
        if (this._cachedNodes.length > 0) {
            const cachedNode = this._cachedNodes.pop();
            cachedNode.value = value;
            cachedNode.list = null;
            cachedNode.next = null;
            cachedNode.prev = null;
            return cachedNode;
        }
        return new LinkedListNode(value);
    }
    releaseNode(node) {
        node.value = null;
        node.list = null;
        node.next = null;
        node.prev = null;
        this._cachedNodes.push(node);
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

const LOG_LEVEL_PRIORITY = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
    silent: 4
};
class ConsoleFLLogger {
    emit(method, message, optionalParams) {
        const logger = globalThis.console;
        if (!logger) {
            return;
        }
        const fn = logger[method] ?? (method === "group" ? logger.info ?? logger.log : logger.log);
        if (!fn) {
            return;
        }
        const prefix = `[${new Date().toISOString()}]`;
        if (optionalParams.length === 0) {
            if (typeof message === "string") {
                fn.call(logger, `${prefix} ${message}`);
            }
            else if (message === undefined) {
                fn.call(logger, prefix);
            }
            else {
                fn.call(logger, prefix, message);
            }
            return;
        }
        if (typeof message === "string") {
            fn.call(logger, `${prefix} ${message}`, ...optionalParams);
        }
        else if (message === undefined) {
            fn.call(logger, prefix, ...optionalParams);
        }
        else {
            fn.call(logger, prefix, message, ...optionalParams);
        }
    }
    debug(message, ...optionalParams) {
        this.emit("debug", message, optionalParams);
    }
    info(message, ...optionalParams) {
        this.emit("info", message, optionalParams);
    }
    warn(message, ...optionalParams) {
        this.emit("warn", message, optionalParams);
    }
    error(message, ...optionalParams) {
        this.emit("error", message, optionalParams);
    }
    group(label, ...optionalParams) {
        this.emit("group", label, optionalParams);
    }
    groupEnd() {
        const logger = globalThis.console;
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
    static _loggerInstance = null;
    static _logSinksCache = null;
    static _logSequence = 0;
    static _minLevel = "debug";
    static _minLevelPriority = 0;
    static get _logger() {
        return (this._loggerInstance ??= new ConsoleFLLogger());
    }
    static set _logger(value) {
        this._loggerInstance = value;
    }
    static get _logSinks() {
        return (this._logSinksCache ??= new Set());
    }
    /**
     * 获取当前最低输出日志级别。
     */
    static get minLevel() {
        return this._minLevel;
    }
    /**
     * 设置最低输出日志级别（低于该级别的日志在进入格式化与控制台前直接短路，零分配）。
     * @param level 最低输出级别，默认 `"debug"`。
     */
    static setMinLevel(level) {
        if (!(level in LOG_LEVEL_PRIORITY)) {
            return;
        }
        this._minLevel = level;
        this._minLevelPriority = LOG_LEVEL_PRIORITY[level];
    }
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
     * 注册日志旁路接收器。
     * @param sink 日志接收器。
     * @returns 是否新增成功；重复注册返回 false。
     */
    static addLogSink(sink) {
        if (!sink || this._logSinks.has(sink)) {
            return false;
        }
        this._logSinks.add(sink);
        return true;
    }
    /**
     * 注销日志旁路接收器。
     * @param sink 日志接收器。
     * @returns 是否移除成功。
     */
    static removeLogSink(sink) {
        return this._logSinks.delete(sink);
    }
    /**
     * 清空所有日志旁路接收器。
     */
    static clearLogSinks() {
        this._logSinks.clear();
    }
    /**
     * 获取当前日志旁路接收器数量。
     */
    static getLogSinkCount() {
        return this._logSinks.size;
    }
    /**
     * 输出调试日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static debug(message, ...optionalParams) {
        if (this._minLevelPriority > 0) {
            return;
        }
        this._logger.debug(message, ...optionalParams);
        if (this._logSinksCache !== null && this._logSinksCache.size > 0) {
            this.notifyLogSinks("debug", message, optionalParams);
        }
    }
    /**
     * 输出信息日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static info(message, ...optionalParams) {
        if (this._minLevelPriority > 1) {
            return;
        }
        this._logger.info(message, ...optionalParams);
        if (this._logSinksCache !== null && this._logSinksCache.size > 0) {
            this.notifyLogSinks("info", message, optionalParams);
        }
    }
    /**
     * 输出警告日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static warn(message, ...optionalParams) {
        if (this._minLevelPriority > 2) {
            return;
        }
        this._logger.warn(message, ...optionalParams);
        if (this._logSinksCache !== null && this._logSinksCache.size > 0) {
            this.notifyLogSinks("warn", message, optionalParams);
        }
    }
    /**
     * 输出错误日志。
     * @param message 日志主消息。
     * @param optionalParams 附加参数。
     */
    static error(message, ...optionalParams) {
        if (this._minLevelPriority > 3) {
            return;
        }
        this._logger.error(message, ...optionalParams);
        if (this._logSinksCache !== null && this._logSinksCache.size > 0) {
            this.notifyLogSinks("error", message, optionalParams);
        }
    }
    /**
     * 开始一个日志分组。
     * @param label 分组标题。
     * @param optionalParams 附加参数。
     */
    static group(label, ...optionalParams) {
        if (this._minLevelPriority > 1) {
            return;
        }
        this._logger.group(label, ...optionalParams);
        if (this._logSinksCache !== null && this._logSinksCache.size > 0) {
            this.notifyLogSinks("group", label, optionalParams);
        }
    }
    /**
     * 结束当前日志分组。
     */
    static groupEnd() {
        if (this._minLevelPriority > 1) {
            return;
        }
        this._logger.groupEnd();
        if (this._logSinksCache !== null && this._logSinksCache.size > 0) {
            this.notifyLogSinks("groupEnd", undefined, []);
        }
    }
    static notifyLogSinks(level, message, optionalParams) {
        if (this._logSinks.size === 0) {
            return;
        }
        const entry = {
            level,
            message,
            optionalParams: [...optionalParams],
            sequence: ++this._logSequence,
            text: this.formatLogEntryText(level, message, optionalParams),
            timestamp: Date.now()
        };
        for (const sink of this._logSinks) {
            try {
                sink.log(entry);
            }
            catch (error) {
                const logger = console;
                logger?.warn?.("[framework] log sink failed", error);
            }
        }
    }
    static formatLogEntryText(level, message, optionalParams) {
        const parts = [
            level === "groupEnd" ? "groupEnd" : this.formatLogValue(message),
            ...optionalParams.map((item) => this.formatLogValue(item))
        ].filter((item) => item.length > 0);
        return parts.join(" ");
    }
    static formatLogValue(value) {
        if (value == null) {
            return "";
        }
        if (typeof value === "string") {
            return value;
        }
        if (value instanceof Error) {
            return value.stack || value.message;
        }
        if (typeof value === "object") {
            try {
                return JSON.stringify(value);
            }
            catch {
                return String(value);
            }
        }
        return String(value);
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
 * @LastEditTime: 2026-12-07 10:42:00
 * @LastEditors: Antigravity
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
     * 当前模块是否需要参与 `FLFrameworkLaunch.update` 每帧轮询。
     * 默认返回 `true`；纯事件驱动或按需查询模块可重写为 `false` 以免除每帧空遍历开销。
     */
    get needsUpdate() {
        return true;
    }
    /**
     * 可选模块诊断标识，供运行时诊断采集器按标识做无静态耦合查找。
     */
    get diagnosticModuleId() {
        return null;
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

class FLSingleton {
    static _instance = undefined;
    static _instanceMapCache = null;
    static get _instanceMap() {
        return (this._instanceMapCache ??= new Map());
    }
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
    /**
     * 清空全部已缓存的单例实例（在框架 `shutdown()` 时自动调用以保证状态隔离）。
     */
    static clearAll() {
        this._instanceMapCache?.clear();
        this._instance = undefined;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-04-22 11:47:57
 * @LastEditTime: 2026-12-07 10:42:00
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\base\fl-framework-launch.ts
 * @Description:
 */
class FLFrameworkLaunch {
    static _frameworkModuleListCache = null;
    static _updatableModuleListCache = null;
    static _moduleByTypeCache = null;
    static _moduleByDiagnosticIdCache = null;
    static _isUpdating = false;
    static _sessionVersion = 0;
    static get _frameworkModuleList() {
        return (this._frameworkModuleListCache ??= new FLFrameworkLinkedList());
    }
    static get _updatableModuleList() {
        return (this._updatableModuleListCache ??= new FLFrameworkLinkedList());
    }
    static get _moduleByTypeMap() {
        return (this._moduleByTypeCache ??= new Map());
    }
    static get _moduleByDiagnosticIdMap() {
        return (this._moduleByDiagnosticIdCache ??= new Map());
    }
    /**
     * 当前是否正处于 `FLFrameworkLaunch.update` 统一帧轮询过程中。
     */
    static get isUpdating() {
        return this._isUpdating;
    }
    /**
     * 当前模块会话代数。每次 `shutdown()` 清空模块实例后自增 1，供外部缓存判断会话是否已重建。
     */
    static get sessionVersion() {
        return this._sessionVersion;
    }
    /**
     * 轮询所有需每帧更新的框架模块（`needsUpdate === false` 的模块不进入轮询链）。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒。
     */
    static update(elapseSeconds, realElapseSeconds) {
        if (this._updatableModuleListCache === null) {
            return;
        }
        let updateError = null;
        this._isUpdating = true;
        try {
            for (let current = this._updatableModuleListCache.first; current != null; current = current.next) {
                try {
                    current.value.update(elapseSeconds, realElapseSeconds);
                }
                catch (error) {
                    updateError ??= error;
                }
            }
        }
        finally {
            this._isUpdating = false;
        }
        if (updateError != null) {
            throw updateError;
        }
    }
    /**
     * 向所有实现了 `onLowMemory` 的已创建模块广播低内存回收通知（按逆序从上层业务向下层基础池依次释放）。
     * @param level 低内存级别，默认 `"warning"`。
     * @returns 本次响应的模块与错误统计。
     */
    static notifyLowMemory(level = "warning") {
        const handledModules = [];
        let errorCount = 0;
        if (this._frameworkModuleListCache !== null) {
            for (let current = this._frameworkModuleListCache.last; current != null; current = current.prev) {
                const mod = current.value;
                if (typeof mod.onLowMemory !== "function") {
                    continue;
                }
                try {
                    mod.onLowMemory(level);
                    handledModules.push(mod.constructor.name);
                }
                catch (error) {
                    errorCount++;
                    FLLogger.error(`[framework] module ${mod.constructor.name} onLowMemory(${level}) failed`, error);
                }
            }
        }
        return {
            level,
            handledModules,
            errorCount
        };
    }
    /**
     * 关闭框架并销毁全部已创建模块。
     */
    static shutdown() {
        FLLogger.info("[framework] shutdown begin");
        let shutdownError = null;
        for (let current = this._frameworkModuleList.last; current != null; current = current.prev) {
            try {
                FLLogger.info(`[framework] destroy module ${current.value.constructor.name}`);
                current.value.destroy();
            }
            catch (error) {
                FLLogger.error(`[framework] destroy module ${current.value.constructor.name} failed`, error);
                shutdownError ??= error;
            }
        }
        this._frameworkModuleList.clear();
        this._updatableModuleListCache?.clear();
        this._moduleByTypeCache?.clear();
        this._moduleByDiagnosticIdCache?.clear();
        ReferencePool.clearAll();
        FLSingleton.clearAll();
        this._sessionVersion++;
        if (shutdownError != null) {
            throw shutdownError;
        }
        FLLogger.info("[framework] shutdown complete");
    }
    /**
     * 获取指定类型的框架模块。
     * 若尚未创建，则会自动创建并初始化。
     * @param type 模块构造函数。
     * @returns 对应模块实例。
     */
    static getModule(type) {
        const module = this.tryGetModule(type);
        if (module) {
            return module;
        }
        return this.createModule(type);
    }
    /**
     * 尝试获取指定类型模块，不存在时不会创建新模块。
     * 诊断面板和调试工具应优先使用该接口，避免“探测状态”改变运行时状态。
     * @param type 模块构造函数。
     * @returns 已创建模块实例，不存在时返回 `null`。
     */
    static tryGetModule(type) {
        if (this._moduleByTypeCache !== null) {
            const cached = this._moduleByTypeCache.get(type);
            if (cached !== undefined) {
                return cached;
            }
        }
        if (this._frameworkModuleListCache === null) {
            return null;
        }
        for (let current = this._frameworkModuleListCache.first; current != null; current = current.next) {
            if (current.value instanceof type) {
                this._moduleByTypeMap.set(type, current.value);
                return current.value;
            }
        }
        return null;
    }
    /**
     * 按诊断标识尝试获取已创建模块，不引入具体模块构造函数的静态引用，便于打包摇树优化。
     * @param diagnosticId 模块诊断标识。
     * @returns 已创建模块实例，不存在时返回 `null`。
     */
    static tryGetModuleByDiagnosticId(diagnosticId) {
        if (this._moduleByDiagnosticIdCache !== null) {
            const cached = this._moduleByDiagnosticIdCache.get(diagnosticId);
            if (cached !== undefined) {
                return cached;
            }
        }
        if (this._frameworkModuleListCache === null) {
            return null;
        }
        for (let current = this._frameworkModuleListCache.first; current != null; current = current.next) {
            if (current.value.diagnosticModuleId === diagnosticId) {
                this._moduleByDiagnosticIdMap.set(diagnosticId, current.value);
                return current.value;
            }
        }
        return null;
    }
    /**
     * 检查指定类型模块是否已经创建，不存在时不会创建新模块。
     * @param type 模块构造函数。
     * @returns 模块已创建时返回 `true`。
     */
    static hasModule(type) {
        return this.tryGetModule(type) != null;
    }
    /**
     * 导出当前框架模块链诊断快照。
     * @returns 当前框架模块链的只读诊断数据。
     */
    static dumpModuleDiagnosticsSnapshot() {
        const modules = [];
        let order = 0;
        let updatableCount = 0;
        for (const module of this._frameworkModuleList) {
            const updatable = module.needsUpdate;
            if (updatable) {
                updatableCount++;
            }
            modules.push({
                name: module.constructor.name,
                order,
                priority: module.priority,
                updatable
            });
            order++;
        }
        return {
            moduleCount: modules.length,
            updatableModuleCount: updatableCount,
            sessionVersion: this._sessionVersion,
            modules
        };
    }
    static insertSortedByPriority(list, module) {
        let current = list.first;
        while (current) {
            if (module.priority > current.value.priority) {
                break;
            }
            current = current.next;
        }
        if (current) {
            list.addBefore(current, module);
        }
        else {
            list.addLast(module);
        }
    }
    /**
     * 创建并初始化指定类型的框架模块。
     * 初始化失败时会回滚已插入的模块节点，避免残留半初始化状态。
     * @param type 模块构造函数。
     * @returns 已成功初始化的模块实例。
     */
    static createModule(type) {
        FLLogger.info(`[framework] create module ${type.name}`);
        const module = new type();
        if (!module) {
            throw new FlFrameworkException(`cannot create module ${type}`);
        }
        if (!(module instanceof FLFrameworkModule)) {
            throw new FlFrameworkException(`${type} is not a subclass of FLFrameworkModule`);
        }
        this.insertSortedByPriority(this._frameworkModuleList, module);
        const updatable = module.needsUpdate;
        if (updatable) {
            this.insertSortedByPriority(this._updatableModuleList, module);
        }
        try {
            module.init();
            this._moduleByTypeMap.set(type, module);
            const diagId = module.diagnosticModuleId;
            if (diagId) {
                this._moduleByDiagnosticIdMap.set(diagId, module);
            }
            FLLogger.info(`[framework] module ${type.name} initialized`);
            return module;
        }
        catch (error) {
            const rollbackCollector = new FLErrorCollector();
            this._frameworkModuleList.remove(module);
            if (updatable) {
                this._updatableModuleListCache?.remove(module);
            }
            rollbackCollector.capture(error);
            FLLogger.error(`[framework] module ${type.name} init failed`, error);
            rollbackCollector.run(() => module.destroy());
            rollbackCollector.throwIfAny();
            throw error;
        }
    }
}

const runtimeProfilerTraceSinks = new Set();
let defaultProfilerBootstrapResolver = null;
/**
 * 注册默认 Runtime Profiler 启动解析器（由 `fl-framework/profiler` 或全量入口按需安装）。
 * @param resolver 解析器函数，传 `null` 可清除。
 */
function setDefaultRuntimeProfilerBootstrapResolver(resolver) {
    defaultProfilerBootstrapResolver = resolver;
}
/**
 * 获取当前已注册的默认 Runtime Profiler 启动解析器。
 * @returns 解析器或 `null`。
 */
function getDefaultRuntimeProfilerBootstrapResolver() {
    return defaultProfilerBootstrapResolver;
}
/**
 * 在引擎 bootstrap 阶段解析可选的 Runtime Profiler 实例。
 * - 若显式传入 `null` 或 `false`，强制跳过创建（零开销）；
 * - 若传入函数或实例，直接使用；
 * - 若未传入，则尝试调用已安装的默认解析器（未加载 `fl-framework/profiler` 时返回 `null`）。
 * @param explicit 显式传入的实例、工厂或开关。
 * @returns 解析出的 Profiler 实例或 `null`。
 */
function resolveBootstrappedRuntimeProfiler(explicit) {
    if (explicit === null || explicit === false) {
        return null;
    }
    if (typeof explicit === "function") {
        return explicit() ?? null;
    }
    if (explicit && typeof explicit === "object") {
        return explicit;
    }
    return defaultProfilerBootstrapResolver?.() ?? null;
}
function hasRuntimeProfilerTraceSinks() {
    return runtimeProfilerTraceSinks.size > 0;
}
function addRuntimeProfilerTraceSink(sink) {
    if (!sink) {
        return;
    }
    runtimeProfilerTraceSinks.add(sink);
}
function removeRuntimeProfilerTraceSink(sink) {
    runtimeProfilerTraceSinks.delete(sink);
}
function recordRuntimeProfilerTimelineEvent(input) {
    for (const sink of runtimeProfilerTraceSinks) {
        safeDispatch(() => sink.recordTimelineEvent(input));
    }
}
function upsertRuntimeProfilerResourceAttribution(input) {
    for (const sink of runtimeProfilerTraceSinks) {
        safeDispatch(() => sink.upsertResourceAttribution(input));
    }
}
function removeRuntimeProfilerResourceAttribution(id) {
    if (!id) {
        return;
    }
    for (const sink of runtimeProfilerTraceSinks) {
        if (typeof sink.removeResourceAttribution !== "function") {
            continue;
        }
        safeDispatch(() => sink.removeResourceAttribution(id));
    }
}
function safeDispatch(callback) {
    try {
        callback();
    }
    catch {
        // Profiler 采集绝不能影响游戏逻辑或运行时流程。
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
/*#__PURE__*/ (function (FLAsyncTaskExecuteMode) {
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
        const cancelListeners = new Set();
        const token = {
            isCancelled: false,
            _dependencies: dependencies,
            cancel: () => {
                if (token.isCancelled) {
                    return;
                }
                if (this.openLog) {
                    FLLogger.info(`[CANCEL] Queue: ${this._name}`);
                }
                // 标记当前令牌为已取消。
                token.isCancelled = true;
                this._isCancelled = true;
                // 通知所有取消监听器（立即唤醒延时等待）。
                for (const listener of Array.from(cancelListeners)) {
                    try {
                        listener();
                    }
                    catch {
                        // Ignore cancellation listener errors
                    }
                }
                cancelListeners.clear();
                // 取消所有依赖令牌。
                dependencies.forEach(depToken => {
                    if (!depToken.isCancelled) {
                        depToken.cancel();
                    }
                });
            },
            onCancel: (listener) => {
                if (token.isCancelled) {
                    listener();
                    return () => { };
                }
                cancelListeners.add(listener);
                return () => {
                    cancelListeners.delete(listener);
                };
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
        }
        // 使用轻量配置模板承载调用方后续修改，每次实际执行/重试时从对象池独立获取并释放。
        const configTemplate = new taskClass();
        configTemplate.name = taskName || taskClass.name;
        configTemplate.weight = weight;
        configTemplate.config = config;
        const runner = async (taskData, progress) => {
            const attemptInstance = ReferencePool.acquire(taskClass);
            attemptInstance.name = configTemplate.name;
            attemptInstance.weight = configTemplate.weight;
            attemptInstance.config = configTemplate.config;
            try {
                return await attemptInstance.internalExecuteWithCompletion(taskData, progress);
            }
            finally {
                ReferencePool.release(attemptInstance);
            }
        };
        const taskData = FLAsyncTaskData.create(configTemplate.name, runner, weight);
        taskData.delay = delay;
        taskData.priority = priority;
        this._taskList.push(taskData);
        this._taskWeights.push(weight);
        this._totalWeight += weight;
        return configTemplate;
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
                        let timeoutTimer = null;
                        const timeoutPromise = new Promise((_, reject) => {
                            timeoutTimer = setTimeout(() => {
                                reject(new Error(`Task ${task.name} timed out after ${task.timeout} seconds`));
                            }, task.timeout * 1000);
                        });
                        const success = await Promise.race([taskPromise, timeoutPromise]).finally(() => {
                            if (timeoutTimer !== null) {
                                clearTimeout(timeoutTimer);
                            }
                        });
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
                // 不是最后一次尝试时，按配置延迟后重试（支持取消唤醒）。
                if (attempts < maxAttempts) {
                    if (this.openLog) {
                        FLLogger.info(`${attemptPrefix}Retrying in ${task.retryDelay}s...`);
                    }
                    await this._waitDelayOrCancel(task.retryDelay, cancellationToken);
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
        if (this._isCancelled || this._cancellationToken?.isCancelled) {
            this._isCancelled = false;
            return false;
        }
        this._isRunning = true;
        this._isCancelled = false;
        if (!this._cancellationToken) {
            this.createCancellationToken();
        }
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
                            await this._waitDelayOrCancel(task.delay, this._cancellationToken);
                            if (this._isCancelled || this._cancellationToken?.isCancelled)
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
                FLLogger.groupEnd();
                FLLogger.info(`[FINISH] ${FLAsyncTaskExecuteMode[this._executeMode]} Queue: ${this._name} - Status: ${status}, Total Cost: ${Date.now() - totalTime}ms`);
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
        if (this._isCancelled || this._cancellationToken?.isCancelled) {
            this._isCancelled = false;
            return false;
        }
        this._isRunning = true;
        this._isCancelled = false;
        if (!this._cancellationToken) {
            this.createCancellationToken();
        }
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
                                await this._waitDelayOrCancel(task.delay, this._cancellationToken);
                                if (this._isCancelled || this._cancellationToken?.isCancelled)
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
                FLLogger.groupEnd();
                FLLogger.info(`[FINISH] ${FLAsyncTaskExecuteMode[this._executeMode]} Queue: ${this._name} - Status: ${status}, Total Cost: ${Date.now() - totalTime}ms`);
            }
            this._isRunning = false;
            this._isCancelled = false;
        }
    }
    _waitDelayOrCancel(delaySeconds, token) {
        if (delaySeconds <= 0 || this._isCancelled || token?.isCancelled) {
            return Promise.resolve();
        }
        return new Promise((resolve) => {
            let unsubscribeCancel = null;
            const finish = () => {
                if (unsubscribeCancel) {
                    unsubscribeCancel();
                    unsubscribeCancel = null;
                }
                resolve();
            };
            const timer = setTimeout(finish, delaySeconds * 1000);
            if (token?.onCancel) {
                unsubscribeCancel = token.onCancel(() => {
                    clearTimeout(timer);
                    finish();
                });
            }
        });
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

class FLAsyncTask {
    _task = null;
    _isFinished = false;
    _finishCallback = null;
    _rejectCallback = null;
    _timeout = 0;
    _timeoutTimer = null;
    clear() {
        this._task = null;
        this._isFinished = false;
        this._finishCallback = null;
        this._rejectCallback = null;
        this._timeout = 0;
        this._clearTimer();
    }
    get task() {
        return this._task;
    }
    static create(finishStatus, timeout) {
        const task = ReferencePool.acquire((FLAsyncTask));
        task._isFinished = finishStatus;
        task._timeout = timeout ?? 0;
        if (finishStatus) {
            task._task = Promise.resolve(null);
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
            this._finishCallback?.(data);
        }
        else {
            this._isFinished = true;
            const rejectFn = this._rejectCallback;
            this._finishCallback = null;
            this._rejectCallback = null;
            this._clearTimer();
            rejectFn?.(reason ?? new Error("Async task failed."));
        }
    }
    _reset() {
        this._isFinished = false;
        this._task = new Promise((resolve, reject) => {
            this._finishCallback = (data) => {
                this._isFinished = true;
                this._finishCallback = null;
                this._rejectCallback = null;
                this._clearTimer();
                resolve(data);
            };
            this._rejectCallback = (reason) => {
                reject(reason);
            };
            if (this._timeout > 0 && typeof globalThis.setTimeout === "function") {
                this._clearTimer();
                this._timeoutTimer = globalThis.setTimeout(() => {
                    this._timeoutTimer = null;
                    this.finish(false, undefined, new Error("Async task timeout."));
                }, this._timeout);
            }
        });
    }
    _clearTimer() {
        if (this._timeoutTimer !== null && typeof globalThis.clearTimeout === "function") {
            globalThis.clearTimeout(this._timeoutTimer);
        }
        this._timeoutTimer = null;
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
        return new Promise((resolve, reject) => {
            this._completionResolver = resolve;
            Promise.resolve()
                .then(() => this.execute(taskData, progress))
                .then((originalResult) => {
                if (!this._isCompleted) {
                    this._isCompleted = true;
                    this._isSuccess = originalResult;
                    resolve(originalResult);
                }
            })
                .catch((error) => {
                if (!this._isCompleted) {
                    this._isCompleted = true;
                    this._isSuccess = false;
                    reject(error);
                }
            });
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

class Variable extends IVariable {
    _value;
    constructor() {
        super();
        this._value = null;
    }
    get type() {
        if (this._value === null || this._value === undefined) {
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
        if (this._value === null || this._value === undefined) {
            throw new FlFrameworkException("Value is invalid.");
        }
        return this._value.toString();
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:07:16
 * @LastEditTime: 2026-12-04 00:00:00
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\util\queue.ts
 * @Description: 环形缓冲区队列（非破坏式遍历，O(1) 入队/出队）
 */
const INITIAL_CAPACITY = 16;
const MAX_RETAINED_CLEAR_CAPACITY = 64;
function nextPowerOfTwo(n) {
    let cap = INITIAL_CAPACITY;
    while (cap < n) {
        cap <<= 1;
    }
    return cap;
}
class Queue {
    _buffer;
    _head = 0;
    _tail = 0;
    _size = 0;
    _mask;
    constructor(...initialItems) {
        const cap = initialItems.length > INITIAL_CAPACITY ? nextPowerOfTwo(initialItems.length) : INITIAL_CAPACITY;
        this._buffer = new Array(cap);
        this._mask = cap - 1;
        for (let i = 0; i < initialItems.length; i++) {
            this._buffer[i] = initialItems[i];
        }
        this._size = initialItems.length;
        this._tail = initialItems.length & this._mask;
    }
    /**
     * 入队操作（均摊时间复杂度 O(1)）
     * @param item 要入队的元素
     */
    enqueue(item) {
        if (this._size === this._buffer.length) {
            this.grow(this._buffer.length << 1);
        }
        this._buffer[this._tail] = item;
        this._tail = (this._tail + 1) & this._mask;
        this._size++;
    }
    /**
     * 出队操作（严格时间复杂度 O(1)）
     * @returns 队首元素，队列为空时返回 `undefined`
     */
    dequeue() {
        if (this._size === 0) {
            return undefined;
        }
        const head = this._head;
        const item = this._buffer[head];
        this._buffer[head] = undefined;
        this._head = (head + 1) & this._mask;
        this._size--;
        return item;
    }
    /**
     * 查看队首元素（严格时间复杂度 O(1)）
     * @returns 队首元素，队列为空时返回 `undefined`
     */
    peek() {
        return this._size === 0 ? undefined : this._buffer[this._head];
    }
    /**
     * 检查队列是否包含指定元素（非破坏式环形扫描）
     */
    contains(item) {
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            if (buf[(head + i) & mask] === item) {
                return true;
            }
        }
        return false;
    }
    isEmpty() {
        return this._size === 0;
    }
    get size() {
        return this._size;
    }
    clear() {
        if (this._size > 0) {
            if (this._buffer.length > MAX_RETAINED_CLEAR_CAPACITY) {
                this._buffer = new Array(INITIAL_CAPACITY);
                this._mask = INITIAL_CAPACITY - 1;
            }
            else {
                const buf = this._buffer;
                const mask = this._mask;
                const head = this._head;
                const size = this._size;
                for (let i = 0; i < size; i++) {
                    buf[(head + i) & mask] = undefined;
                }
            }
            this._head = 0;
            this._tail = 0;
            this._size = 0;
        }
    }
    /**
     * 非破坏式迭代器接口，支持安全的 `for...of`（中途 `break` 或抛异常不会丢失队列元素）
     */
    [Symbol.iterator]() {
        const snapshot = this.toArray();
        let index = 0;
        return {
            next: () => {
                if (index < snapshot.length) {
                    return { value: snapshot[index++], done: false };
                }
                return { value: undefined, done: true };
            }
        };
    }
    print() {
        FLLogger.info(this.toArray().toString());
    }
    /**
     * 遍历队列中的所有元素（非破坏式环形读取，零临时队列分配）
     * @param callback 对每个元素执行的回调函数
     */
    forEach(callback) {
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            callback(buf[(head + i) & mask], i);
        }
    }
    /**
     * 将队列转换为数组（不改变队列结构）
     * @returns 队列元素组成的数组
     */
    toArray() {
        const size = this._size;
        const result = new Array(size);
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        for (let i = 0; i < size; i++) {
            result[i] = buf[(head + i) & mask];
        }
        return result;
    }
    /**
     * 映射队列中的元素到新数组（非破坏式，零临时队列分配）
     * @param callback 映射函数
     * @returns 映射后的新数组
     */
    map(callback) {
        const size = this._size;
        const result = new Array(size);
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        for (let i = 0; i < size; i++) {
            result[i] = callback(buf[(head + i) & mask], i);
        }
        return result;
    }
    /**
     * 过滤队列中的元素（非破坏式，零临时队列分配）
     * @param predicate 过滤条件函数
     * @returns 过滤后的新队列
     */
    filter(predicate) {
        const result = new Queue();
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            const item = buf[(head + i) & mask];
            if (predicate(item, i)) {
                result.enqueue(item);
            }
        }
        return result;
    }
    /**
     * 批量入队操作
     * @param items 要入队的元素数组
     */
    batchEnqueue(items) {
        const needed = this._size + items.length;
        if (needed > this._buffer.length) {
            this.grow(nextPowerOfTwo(needed));
        }
        const buf = this._buffer;
        const mask = this._mask;
        let tail = this._tail;
        for (let i = 0; i < items.length; i++) {
            buf[tail] = items[i];
            tail = (tail + 1) & mask;
        }
        this._tail = tail;
        this._size = needed;
    }
    /**
     * 批量出队操作
     * @param count 要出队的元素数量
     * @returns 出队的元素数组
     */
    batchDequeue(count) {
        const actualCount = count <= 0 ? 0 : Math.min(count, this._size);
        const result = new Array(actualCount);
        const buf = this._buffer;
        const mask = this._mask;
        let head = this._head;
        for (let i = 0; i < actualCount; i++) {
            result[i] = buf[head];
            buf[head] = undefined;
            head = (head + 1) & mask;
        }
        this._head = head;
        this._size -= actualCount;
        return result;
    }
    grow(newCapacity) {
        const nextBuf = new Array(newCapacity);
        const oldBuf = this._buffer;
        const oldMask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            nextBuf[i] = oldBuf[(head + i) & oldMask];
        }
        this._buffer = nextBuf;
        this._head = 0;
        this._tail = size;
        this._mask = newCapacity - 1;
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

/**
 * 自增序列号生成器。
 */
class UUIDGenerator {
    static _uuidMapCache = null;
    static get _uuidMap() {
        return (this._uuidMapCache ??= new Map());
    }
    static getNextUUID(name) {
        const current = this._uuidMap.get(name);
        if (!current) {
            this._uuidMap.set(name, 1);
            return 1;
        }
        const nextId = current + 1;
        this._uuidMap.set(name, nextId);
        return nextId;
    }
}

let cachedEncoder;
let cachedDecoder;
function resolveNativeTextEncoder() {
    if (cachedEncoder !== undefined) {
        return cachedEncoder;
    }
    const EncoderCtor = globalThis.TextEncoder;
    if (typeof EncoderCtor === "function") {
        try {
            cachedEncoder = new EncoderCtor();
            return cachedEncoder;
        }
        catch {
            cachedEncoder = null;
            return null;
        }
    }
    cachedEncoder = null;
    return null;
}
function resolveNativeTextDecoder() {
    if (cachedDecoder !== undefined) {
        return cachedDecoder;
    }
    const DecoderCtor = globalThis.TextDecoder;
    if (typeof DecoderCtor === "function") {
        try {
            cachedDecoder = new DecoderCtor();
            return cachedDecoder;
        }
        catch {
            cachedDecoder = null;
            return null;
        }
    }
    cachedDecoder = null;
    return null;
}
/**
 * 纯 TypeScript UTF-8 编码实现（不依赖宿主 `TextEncoder`）。
 * 支持 BMP 字符、代理对（4 字节码点）及孤立代理项的安全替换（U+FFFD）。
 * @param input 待编码字符串。
 * @returns UTF-8 字节数组。
 */
function encodeUtf8Pure(input) {
    if (!input) {
        return new Uint8Array(0);
    }
    const bytes = [];
    const length = input.length;
    for (let i = 0; i < length; i++) {
        let codePoint = input.charCodeAt(i);
        if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
            if (i + 1 < length) {
                const next = input.charCodeAt(i + 1);
                if (next >= 0xdc00 && next <= 0xdfff) {
                    codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
                    i++;
                }
                else {
                    codePoint = 0xfffd;
                }
            }
            else {
                codePoint = 0xfffd;
            }
        }
        else if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
            codePoint = 0xfffd;
        }
        if (codePoint <= 0x7f) {
            bytes.push(codePoint);
        }
        else if (codePoint <= 0x7ff) {
            bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
        }
        else if (codePoint <= 0xffff) {
            bytes.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
        }
        else {
            bytes.push(0xf0 | (codePoint >> 18), 0x80 | ((codePoint >> 12) & 0x3f), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
        }
    }
    return Uint8Array.from(bytes);
}
/**
 * 纯 TypeScript UTF-8 解码实现（不依赖宿主 `TextDecoder`）。
 * 遇到截断或非法字节序列时以 U+FFFD 安全替换，不会抛出运行时异常。
 * @param input 二进制缓冲区或视图。
 * @returns 解码后的字符串。
 */
function decodeUtf8Pure(input) {
    const view = toUint8View(input);
    const length = view.byteLength;
    if (length === 0) {
        return "";
    }
    const chunks = [];
    const codeUnits = [];
    const flushThreshold = 4096;
    const pushCodePoint = (cp) => {
        if (cp <= 0xffff) {
            codeUnits.push(cp);
        }
        else {
            const offset = cp - 0x10000;
            codeUnits.push(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff));
        }
        if (codeUnits.length >= flushThreshold) {
            chunks.push(String.fromCharCode(...codeUnits));
            codeUnits.length = 0;
        }
    };
    let i = 0;
    while (i < length) {
        const b0 = view[i];
        if (b0 <= 0x7f) {
            pushCodePoint(b0);
            i += 1;
            continue;
        }
        if (b0 >= 0xc2 && b0 <= 0xdf) {
            if (i + 1 < length) {
                const b1 = view[i + 1];
                if ((b1 & 0xc0) === 0x80) {
                    pushCodePoint(((b0 & 0x1f) << 6) | (b1 & 0x3f));
                    i += 2;
                    continue;
                }
            }
            pushCodePoint(0xfffd);
            i += 1;
            continue;
        }
        if (b0 >= 0xe0 && b0 <= 0xef) {
            if (i + 2 < length) {
                const b1 = view[i + 1];
                const b2 = view[i + 2];
                const validFirstContinuation = (b0 === 0xe0 ? b1 >= 0xa0 && b1 <= 0xbf
                    : b0 === 0xed ? b1 >= 0x80 && b1 <= 0x9f
                        : (b1 & 0xc0) === 0x80);
                if (validFirstContinuation && (b2 & 0xc0) === 0x80) {
                    pushCodePoint(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
                    i += 3;
                    continue;
                }
            }
            pushCodePoint(0xfffd);
            i += 1;
            continue;
        }
        if (b0 >= 0xf0 && b0 <= 0xf4) {
            if (i + 3 < length) {
                const b1 = view[i + 1];
                const b2 = view[i + 2];
                const b3 = view[i + 3];
                const validFirstContinuation = (b0 === 0xf0 ? b1 >= 0x90 && b1 <= 0xbf
                    : b0 === 0xf4 ? b1 >= 0x80 && b1 <= 0x8f
                        : (b1 & 0xc0) === 0x80);
                if (validFirstContinuation && (b2 & 0xc0) === 0x80 && (b3 & 0xc0) === 0x80) {
                    pushCodePoint(((b0 & 0x07) << 18)
                        | ((b1 & 0x3f) << 12)
                        | ((b2 & 0x3f) << 6)
                        | (b3 & 0x3f));
                    i += 4;
                    continue;
                }
            }
            pushCodePoint(0xfffd);
            i += 1;
            continue;
        }
        pushCodePoint(0xfffd);
        i += 1;
    }
    if (codeUnits.length > 0) {
        chunks.push(String.fromCharCode(...codeUnits));
    }
    return chunks.join("");
}
/**
 * 跨引擎 VM 安全的 UTF-8 编码函数。
 * 惰性优先使用宿主 `TextEncoder`，在 QuickJS / GodotJS / 小游戏裁剪环境中自动回退纯 TS 实现。
 * @param input 待编码文本。
 * @param options 编解码选项。
 * @returns UTF-8 字节数组。
 */
function encodeUtf8(input, options) {
    if (!options?.forceFallback) {
        const encoder = resolveNativeTextEncoder();
        if (encoder) {
            return encoder.encode(input);
        }
    }
    return encodeUtf8Pure(input);
}
/**
 * 跨引擎 VM 安全的 UTF-8 解码函数。
 * 惰性优先使用宿主 `TextDecoder`，在缺失 Web API 的宿主中自动回退纯 TS 实现。
 * @param input 二进制缓冲区或视图。
 * @param options 编解码选项。
 * @returns 解码后的字符串。
 */
function decodeUtf8(input, options) {
    if (!options?.forceFallback) {
        const decoder = resolveNativeTextDecoder();
        if (decoder) {
            return decoder.decode(toUint8View(input));
        }
    }
    return decodeUtf8Pure(input);
}
/**
 * 计算字符串的 UTF-8 字节长度（零分配，不依赖 `TextEncoder` 或废弃的 `unescape`）。
 * @param input 待计算文本。
 * @returns UTF-8 编码后的字节数。
 */
function utf8ByteLength(input) {
    if (!input) {
        return 0;
    }
    let bytes = 0;
    const length = input.length;
    for (let i = 0; i < length; i++) {
        const code = input.charCodeAt(i);
        if (code <= 0x7f) {
            bytes += 1;
        }
        else if (code <= 0x7ff) {
            bytes += 2;
        }
        else if (code >= 0xd800 && code <= 0xdbff) {
            if (i + 1 < length) {
                const next = input.charCodeAt(i + 1);
                if (next >= 0xdc00 && next <= 0xdfff) {
                    bytes += 4;
                    i += 1;
                    continue;
                }
            }
            bytes += 3;
        }
        else {
            bytes += 3;
        }
    }
    return bytes;
}
/**
 * 重置内部缓存的宿主 `TextEncoder` / `TextDecoder` 引用（供测试环境切换全局对象后刷新）。
 */
function resetUtf8NativeCodecCache() {
    cachedEncoder = undefined;
    cachedDecoder = undefined;
}
function toUint8View(input) {
    if (input instanceof Uint8Array) {
        return input;
    }
    if (ArrayBuffer.isView(input)) {
        return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }
    if (input instanceof ArrayBuffer) {
        return new Uint8Array(input);
    }
    return new Uint8Array(0);
}

/**
 * 跨引擎通用的订阅与资源释放收集器。
 * 适用于在 UI 控制器、Entity 实体、Procedure 流程或业务管理器中集中收集事件监听、定时器句柄与响应式订阅，
 * 并在界面关闭（`onClose`）、实体隐藏（`onHide`）或脚本热重载时一键幂等释放，支持对象池复用周期反复注册与清空。
 */
class DisposableGroup {
    _entries = [];
    /**
     * 当前已托管且尚未释放的条目数量。
     */
    get count() {
        return this._entries.length;
    }
    /**
     * 注册一个可释放条目并返回原条目，便于内联链式书写。
     * @param entry 解绑函数、`{ dispose() }` 或 `{ cancel() }` 对象。
     * @returns 原样返回传入的 `entry`。
     */
    add(entry) {
        if (!entry) {
            return entry;
        }
        if (typeof entry === "function") {
            this._entries.push(entry);
            return entry;
        }
        if (typeof entry.dispose === "function") {
            this._entries.push(() => {
                entry.dispose();
            });
            return entry;
        }
        if (typeof entry.cancel === "function") {
            this._entries.push(() => {
                entry.cancel();
            });
        }
        return entry;
    }
    /**
     * 按后进先出（LIFO）顺序安全执行全部已注册的释放回调并清空列表。
     * 单个回调抛错会被捕获记录而不阻断其余条目的清理，清空后实例可在对象池下一轮生命周期继续复用。
     */
    dispose() {
        if (this._entries.length === 0) {
            return;
        }
        const snapshot = this._entries.splice(0, this._entries.length);
        for (let i = snapshot.length - 1; i >= 0; i -= 1) {
            try {
                snapshot[i]();
            }
            catch (error) {
                FLLogger.warn("[framework][disposable] error while disposing entry", error);
            }
        }
    }
    /**
     * `dispose()` 的语义别名，便于在池化 UI / Entity 的 `onClose` / `onHide` 中直观调用。
     */
    clear() {
        this.dispose();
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
                state.onInit(fsm);
                fsm._stateMap.set(type, state);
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
        this.name = "";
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
        return this._stateMap.get(state) ?? null;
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
        return this._dataMap.get(key) ?? null;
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
        if (oldData && oldData !== value) {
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
            previousState.onEnter(this);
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
    _fsmList;
    _keyIndex;
    _tempFsmList;
    constructor() {
        super();
        this._fsmMap = new Map();
        this._fsmList = [];
        this._keyIndex = new Map();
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
        const len = this._fsmList.length;
        if (len <= 0) {
            return;
        }
        const tempList = this._tempFsmList;
        tempList.length = len;
        for (let i = 0; i < len; i++) {
            tempList[i] = this._fsmList[i];
        }
        for (let i = 0; i < len; i++) {
            const fsm = tempList[i];
            if (fsm.isDestroyed) {
                continue;
            }
            fsm.update(elapseSeconds, realElapseSeconds);
        }
        tempList.length = 0;
    }
    /**
     * 关闭有限状态机管理器。
     */
    shutdown() {
        let shutdownError = null;
        for (let i = 0; i < this._fsmList.length; i++) {
            try {
                this._fsmList[i].shutdown();
            }
            catch (error) {
                shutdownError ??= error;
            }
        }
        this._fsmMap.clear();
        this._fsmList.length = 0;
        this._keyIndex.clear();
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
        if (!type) {
            throw new FlFrameworkException("Type is invalid.");
        }
        return this.findIndexedKey(type, name) != null;
    }
    /**
     * 获取指定类型和名称的状态机。
     * @param type Owner 类型。
     * @param name 状态机名称。
     * @returns 状态机实例；不存在时返回 `null`。
     */
    getFsm(type, name) {
        if (!type) {
            throw new FlFrameworkException("Type is invalid.");
        }
        const key = this.findIndexedKey(type, name);
        return (key ? this._fsmMap.get(key) ?? null : null);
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
            if (name !== undefined) {
                states.unshift(name);
            }
        }
        if (this.hasFsm(ownerType, fsmName)) {
            const existingKey = this.findIndexedKey(ownerType, fsmName);
            throw new FlFrameworkException(`FSM ${existingKey?.name ?? fsmName} already exists.`);
        }
        const typeNamePair = new TypeNamePair(ownerType, fsmName);
        const fsm = Fsm.create(fsmName, owner, ...states);
        this._fsmMap.set(typeNamePair, fsm);
        this._fsmList.push(fsm);
        this.registerIndexedKey(ownerType, fsmName, typeNamePair);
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
            if (arg1.isDestroyed || !arg1.ownerType) {
                return false;
            }
            return this.destroyByOwnerTypeAndName(arg1.ownerType, arg1.name);
        }
        else if (typeof arg1 === "function" && (typeof arg2 === "string" || arg2 === undefined)) {
            return this.destroyByOwnerTypeAndName(arg1, arg2 ?? "");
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
        return fsmKey ? (this._fsmMap.get(fsmKey) ?? null) : null;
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
        return this.destroyByResolvedKey(fsmKey);
    }
    /**
     * 根据语义键查找已注册的实际键实例。
     * @param typeNamePair 状态机语义键。
     * @returns 实际存储的键；未找到时返回 `null`。
     */
    findTypeNamePair(typeNamePair) {
        if (!typeNamePair) {
            return null;
        }
        return this.findIndexedKey(typeNamePair.type, typeNamePair.name);
    }
    findIndexedKey(type, name) {
        return this._keyIndex.get(type)?.get(name ?? "") ?? null;
    }
    registerIndexedKey(type, name, key) {
        let byName = this._keyIndex.get(type);
        if (!byName) {
            byName = new Map();
            this._keyIndex.set(type, byName);
        }
        byName.set(name ?? "", key);
    }
    unregisterIndexedKey(key) {
        const byName = this._keyIndex.get(key.type);
        if (!byName) {
            return;
        }
        byName.delete(key.name);
        if (byName.size === 0) {
            this._keyIndex.delete(key.type);
        }
    }
    destroyByOwnerTypeAndName(type, name) {
        const fsmKey = this.findIndexedKey(type, name);
        if (!fsmKey) {
            return false;
        }
        return this.destroyByResolvedKey(fsmKey);
    }
    destroyByResolvedKey(fsmKey) {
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
        const idx = this._fsmList.indexOf(fsm);
        if (idx >= 0) {
            this._fsmList.splice(idx, 1);
        }
        this.unregisterIndexedKey(fsmKey);
        if (destroyError != null) {
            throw destroyError;
        }
        return deleted;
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

var index$q = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FsmBase: FsmBase,
    FsmModule: FsmModule,
    FsmState: FsmState
});

/**
 * 事件参数抽象基类。
 */
class BaseEventArgs extends Identifiable {
    static EVENT_ID = Symbol("BaseEventArgs");
    /**
     * 事件类型唯一标识。
     */
    get id() {
        return this.typeId;
    }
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
    /** @internal */
    _setFirst(first) {
        this._first = first;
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
        for (let node = this._first; node && node !== this._terminal; node = node.next) {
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
        if (arguments.length >= 2 && value !== undefined) {
            const range = this._keyMap.get(key);
            return range ? range.contains(value) : false;
        }
        return this._keyMap.has(key);
    }
    add(key, value) {
        const existingRange = this._keyMap.get(key);
        if (existingRange) {
            return this._linkedList.addBefore(existingRange.terminal, value);
        }
        else {
            const first = this._linkedList.addLast(value);
            const terminal = this._linkedList.addLast(null);
            const linkedListRange = new FLFrameworkLinkedListRange(first, terminal);
            this._keyMap.set(key, linkedListRange);
            return first;
        }
    }
    removeNode(key, node) {
        const linkedListRange = this._keyMap.get(key);
        if (!linkedListRange || !node || node.list == null) {
            return false;
        }
        const isFirst = linkedListRange.first === node;
        const next = node.next;
        if (linkedListRange.terminal === next && isFirst) {
            this._linkedList.remove(node);
            this._linkedList.remove(linkedListRange.terminal);
            this._keyMap.delete(key);
            return true;
        }
        if (isFirst && next) {
            linkedListRange._setFirst(next);
        }
        this._linkedList.remove(node);
        return true;
    }
    remove(key, value) {
        if (arguments.length < 2 || value === undefined) {
            return false;
        }
        const linkedListRange = this._keyMap.get(key);
        if (!linkedListRange) {
            return false;
        }
        for (let current = linkedListRange.first; current != null && current != linkedListRange.terminal; current = current.next) {
            if (current.value === value) {
                return this.removeNode(key, current);
            }
        }
        return false;
    }
    forEachRange(callback) {
        this._keyMap.forEach(callback);
    }
    removeAll(key) {
        const linkedListRange = this._keyMap.get(key);
        if (linkedListRange) {
            this._keyMap.delete(key);
            let current = linkedListRange.first;
            while (current != null) {
                const nextNode = current != linkedListRange.terminal ? current.next : null;
                this._linkedList.remove(current);
                current = nextNode;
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
 * @LastEditTime: 2026-12-04 00:00:00
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\base\event-pool\event-pool.ts
 * @Description:
 */
class EventPool {
    _eventHandlerMap;
    _eventQueue;
    _dispatchIds;
    _dispatchNextNodes;
    _dispatchDepth;
    _ownerSubscriptions;
    _eventPoolModeType;
    _defaultEventHandler;
    constructor(eventPoolModeType) {
        this._eventHandlerMap = new FLFrameworkMultiMap();
        this._eventQueue = new Queue();
        this._dispatchIds = [];
        this._dispatchNextNodes = [];
        this._dispatchDepth = 0;
        this._ownerSubscriptions = new Map();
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
            while (this._eventQueue.size > 0) {
                const event = this._eventQueue.dequeue();
                if (!event) {
                    continue;
                }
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
        this._dispatchIds.length = 0;
        this._dispatchNextNodes.length = 0;
        this._dispatchDepth = 0;
        this._ownerSubscriptions.clear();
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
     * 订阅事件处理函数，返回幂等取消订阅闭包。
     * @param id 事件标识（`symbol`）。
     * @param handler 要订阅的事件处理函数。
     * @param owner 可选宿主对象或字符串标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
     * @returns 幂等退订函数。
     */
    subscribe(id, handler, owner) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        let addedNode;
        if (!this._eventHandlerMap.contains(id)) {
            addedNode = this._eventHandlerMap.add(id, handler);
        }
        else if ((this._eventPoolModeType & 2 /* EventPoolModeType.AllowMultiHandler */) !== 2 /* EventPoolModeType.AllowMultiHandler */) {
            throw new FlFrameworkException(`Event ${String(id.description ?? id)} not allow multi handler.`);
        }
        else if ((this._eventPoolModeType & 4 /* EventPoolModeType.AllowDuplicateHandler */) !== 4 /* EventPoolModeType.AllowDuplicateHandler */ && this.check(id, handler)) {
            throw new FlFrameworkException(`Event ${String(id.description ?? id)} not allow duplicate handler.`);
        }
        else {
            addedNode = this._eventHandlerMap.add(id, handler);
        }
        if (owner != null) {
            let list = this._ownerSubscriptions.get(owner);
            if (!list) {
                list = [];
                this._ownerSubscriptions.set(owner, list);
            }
            list.push({ id, handler, node: addedNode });
        }
        let unsubscribed = false;
        return () => {
            if (unsubscribed) {
                return;
            }
            unsubscribed = true;
            this.unsubscribeNode(id, handler, addedNode, owner, false);
        };
    }
    /**
     * 尝试移除事件处理函数（不抛异常）。
     * @param id 事件标识。
     * @param handler 要移除的事件处理函数。
     * @param owner 可选宿主对象。
     * @returns 实际移除成功时返回 `true`。
     */
    tryUnsubscribe(id, handler, owner) {
        if (!handler) {
            return false;
        }
        const range = this._eventHandlerMap.get(id);
        if (!range) {
            return false;
        }
        for (let current = range.first; current != null && current !== range.terminal; current = current.next) {
            if (current.value === handler) {
                return this.unsubscribeNode(id, handler, current, owner, false);
            }
        }
        return false;
    }
    /**
     * 取消订阅事件处理函数（未找到时抛出异常）。
     * @param id 事件类型编号。
     * @param handler 要取消订阅的事件处理函数。
     */
    unsubscribe(id, handler) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (!this.tryUnsubscribe(id, handler)) {
            throw new FlFrameworkException(`Event ${String(id.description ?? id)} not exists specified handler.`);
        }
    }
    /**
     * 批量退订绑定到指定宿主对象或标识的全部事件监听器。
     * @param owner 宿主对象或字符串标识。
     * @returns 实际退订的监听器数量。
     */
    unsubscribeByOwner(owner) {
        if (owner == null) {
            return 0;
        }
        const records = this._ownerSubscriptions.get(owner);
        if (!records || records.length === 0) {
            this._ownerSubscriptions.delete(owner);
            return 0;
        }
        this._ownerSubscriptions.delete(owner);
        let removedCount = 0;
        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            if (this.unsubscribeNode(record.id, record.handler, record.node, undefined, true)) {
                removedCount++;
            }
        }
        return removedCount;
    }
    unsubscribeNode(id, handler, node, ownerHint, skipOwnerRecordRemoval) {
        if (!node || node.list == null) {
            return false;
        }
        this.advanceActiveDispatchCursors(id, node);
        const removed = this._eventHandlerMap.removeNode(id, node);
        if (removed && !skipOwnerRecordRemoval) {
            this.removeOwnerSubscriptionRecord(id, handler, node, ownerHint);
        }
        return removed;
    }
    advanceActiveDispatchCursors(id, removingNode) {
        for (let i = 0; i < this._dispatchDepth; i++) {
            if (this._dispatchIds[i] === id && this._dispatchNextNodes[i] === removingNode) {
                this._dispatchNextNodes[i] = removingNode.next;
            }
        }
    }
    removeOwnerSubscriptionRecord(id, handler, node, ownerHint) {
        if (this._ownerSubscriptions.size === 0) {
            return;
        }
        if (ownerHint != null) {
            const list = this._ownerSubscriptions.get(ownerHint);
            if (list && this.spliceSingleRecord(list, id, handler, node)) {
                if (list.length === 0) {
                    this._ownerSubscriptions.delete(ownerHint);
                }
                return;
            }
        }
        for (const [owner, list] of this._ownerSubscriptions) {
            if (this.spliceSingleRecord(list, id, handler, node)) {
                if (list.length === 0) {
                    this._ownerSubscriptions.delete(owner);
                }
                return;
            }
        }
    }
    spliceSingleRecord(list, id, handler, node) {
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item.node === node || (item.id === id && item.handler === handler)) {
                list.splice(i, 1);
                return true;
            }
        }
        return false;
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
        const eventId = eventArgs.id;
        try {
            const range = this._eventHandlerMap.get(eventId);
            if (range) {
                const slot = this._dispatchDepth++;
                this._dispatchIds[slot] = eventId;
                try {
                    let current = range.first;
                    const terminal = range.terminal;
                    while (current != null && current !== terminal) {
                        this._dispatchNextNodes[slot] = current.next;
                        if (current.value) {
                            try {
                                current.value(sender, eventArgs);
                            }
                            catch (error) {
                                FLLogger.error(`Event handler execution failed: ${eventId.description ?? "unknown-event"}`, error);
                            }
                        }
                        current = this._dispatchNextNodes[slot];
                    }
                }
                finally {
                    this._dispatchIds[slot] = null;
                    this._dispatchNextNodes[slot] = null;
                    this._dispatchDepth--;
                }
            }
            else if (this._defaultEventHandler) {
                try {
                    this._defaultEventHandler(sender, eventArgs);
                }
                catch (error) {
                    FLLogger.error(`Default event handler execution failed: ${eventId.description ?? "unknown-event"}`, error);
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

/**
 * 事件管理模块。
 * 支持幂等退订闭包、按宿主对象批量清理（`unsubscribeByOwner`）以及安全尝试退订（`tryUnsubscribe`）。
 */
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
     * 轮询事件队列。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    update(elapseSeconds, realElapseSeconds) {
        this._eventPool.update(elapseSeconds, realElapseSeconds);
    }
    /**
     * 关闭并清空事件池与全部监听。
     */
    shutdown() {
        this._eventPool.shutDown();
    }
    /**
     * 获取指定事件 ID 下注册的处理器数量。
     * @param id 事件标识（`symbol`）。
     * @returns 处理器数量。
     */
    count(id) {
        return this._eventPool.getCount(id);
    }
    /**
     * 检查事件处理器是否存在。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理器。
     * @returns 已注册时返回 `true`。
     */
    check(id, handler) {
        return this._eventPool.check(id, handler);
    }
    /**
     * 订阅事件处理函数，返回幂等取消订阅闭包。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理函数。
     * @param owner 可选宿主对象或标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
     * @returns 幂等取消订阅闭包。
     */
    subscribe(id, handler, owner) {
        return this._eventPool.subscribe(id, handler, owner);
    }
    /**
     * 移除事件处理函数（未找到时抛出异常）。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理函数。
     */
    unsubscribe(id, handler) {
        this._eventPool.unsubscribe(id, handler);
    }
    /**
     * 安全尝试移除事件处理函数（未找到时不抛异常）。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理函数。
     * @returns 移除成功时返回 `true`。
     */
    tryUnsubscribe(id, handler) {
        return this._eventPool.tryUnsubscribe(id, handler);
    }
    /**
     * 批量退订绑定到指定宿主对象或标识的全部事件监听器。
     * @param owner 业务宿主对象或标识。
     * @returns 实际退订的监听器数量。
     */
    unsubscribeByOwner(owner) {
        return this._eventPool.unsubscribeByOwner(owner);
    }
    /**
     * 设置默认事件处理函数。
     * @param handler 默认事件处理函数。
     */
    setDefaultHandler(handler) {
        this._eventPool.setDefaultHandler(handler);
    }
    /**
     * 触发事件（下一帧触发）。
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fire(sender, eventArgs) {
        this._eventPool.fire(sender, eventArgs);
    }
    /**
     * 触发事件（立即触发）。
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

var index$p = /*#__PURE__*/Object.freeze({
    __proto__: null,
    EventModule: EventModule,
    GameEventArgs: GameEventArgs
});

/**
 * Bundle 释放策略。
 */
var FLBundleReleasePolicy;
/*#__PURE__*/ (function (FLBundleReleasePolicy) {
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
/*#__PURE__*/ (function (FLAssetRecordState) {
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
    _refCount = 0;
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
        return this._refCount;
    }
    get isHistoryRecord() {
        return this._state === FLAssetRecordState.Released;
    }
    get ownerScopeIds() {
        return Array.from(this._ownerRefCounts.keys());
    }
    hasOwnerScope(scopeId) {
        return (this._ownerRefCounts.get(scopeId) ?? 0) > 0;
    }
    get singleOwnerScopeId() {
        if (this._ownerRefCounts.size !== 1) {
            return null;
        }
        return this._ownerRefCounts.keys().next().value ?? null;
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
        const refCountBefore = this._refCount;
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        this._ownerRefCounts.set(scopeId, currentCount + 1);
        const refCountAfter = refCountBefore + 1;
        this._refCount = refCountAfter;
        this.touch();
        this.setState(FLAssetRecordState.Retained);
        return { refCountBefore, refCountAfter };
    }
    release(scopeId) {
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        if (currentCount <= 0) {
            return {
                refCountAfter: this._refCount,
                refCountBefore: this._refCount,
                released: false,
                scopeExhausted: false
            };
        }
        const refCountBefore = this._refCount;
        const scopeExhausted = currentCount === 1;
        if (scopeExhausted) {
            this._ownerRefCounts.delete(scopeId);
        }
        else {
            this._ownerRefCounts.set(scopeId, currentCount - 1);
        }
        const refCountAfter = refCountBefore - 1;
        this._refCount = refCountAfter;
        this.touch();
        this.setState(refCountAfter > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Idle);
        return { refCountBefore, refCountAfter, released: true, scopeExhausted };
    }
    releaseScope(scopeId) {
        const currentCount = this._ownerRefCounts.get(scopeId) ?? 0;
        if (currentCount <= 0) {
            return {
                refCountAfter: this._refCount,
                refCountBefore: this._refCount,
                releasedCount: 0
            };
        }
        const refCountBefore = this._refCount;
        this._ownerRefCounts.delete(scopeId);
        const refCountAfter = refCountBefore - currentCount;
        this._refCount = refCountAfter;
        this.touch();
        this.setState(refCountAfter > 0 ? FLAssetRecordState.Retained : FLAssetRecordState.Idle);
        return { refCountBefore, refCountAfter, releasedCount: currentCount };
    }
    markReleased() {
        this._ownerRefCounts.clear();
        this._refCount = 0;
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

const EMPTY_ASSET_KEYS = new Set();
class FLAssetScope {
    _onDispose;
    _isDisposed = false;
    _ownedAssetKeys = null;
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
    get ownedAssetKeys() {
        return this._ownedAssetKeys ?? EMPTY_ASSET_KEYS;
    }
    addAssetKey(assetKey) {
        if (assetKey) {
            (this._ownedAssetKeys ??= new Set()).add(assetKey);
        }
    }
    removeAssetKey(assetKey) {
        this._ownedAssetKeys?.delete(assetKey);
    }
    clearAssetKeys() {
        this._ownedAssetKeys?.clear();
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
    _isBackendRetained = false;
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
    get isBackendRetained() {
        return this._isBackendRetained;
    }
    setBackendRetained(value) {
        this._isBackendRetained = Boolean(value);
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
        this._isBackendRetained = false;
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
    _releasedHistoryMap = new Map();
    _bundleRecordMap = new Map();
    _assetScopeMap = new Map();
    _boundDisposeAssetScope = (scopeId) => this.disposeAssetScope(scopeId);
    _assetObjectKeyMap = new WeakMap();
    _assetLeaseMap = new Map();
    _assetDependencyMap = new Map();
    _assetReleaseCallbackMap = new Map();
    _bundleReleasePolicyMap = new Map();
    _bundleActiveAssetKeyMap = new Map();
    _diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
    _assetBudgetProfile = null;
    _assetIdleReleaseSeconds = 0;
    _bundleIdleReleaseSeconds = 0;
    _assetIdleSweepIntervalSeconds = 1;
    _bundleIdleSweepIntervalSeconds = 1;
    _diagnosticsPruneIntervalSeconds = 1;
    _assetIdleSweepIterator = null;
    _assetIdleSweepBatchSize = 128;
    _nextAssetIdleSweepAt = 0;
    _nextBundleIdleSweepAt = 0;
    _nextDiagnosticsPruneAt = 0;
    _defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
    _nextScopeId = 1;
    _lifecycleEpoch = 0;
    _assetTypeTokenMap = new WeakMap();
    _assetTypeNameOwnerMap = new Map();
    _nextAssetTypeTokenId = 1;
    constructor() {
        super();
        this.priority = 95;
    }
    get diagnosticModuleId() {
        return "asset";
    }
    init() {
        this._lifecycleEpoch++;
        this._assetCache.clear();
        this._assetAliasCache.clear();
        this._assetAliasSourceMap.clear();
        this._assetRecordMap.clear();
        this._releasedHistoryMap.clear();
        this._bundleRecordMap.clear();
        this._assetScopeMap.clear();
        this._assetLeaseMap.clear();
        this._assetDependencyMap.clear();
        this._assetReleaseCallbackMap.clear();
        this._bundleReleasePolicyMap.clear();
        this._bundleActiveAssetKeyMap.clear();
        this._assetTypeTokenMap = new WeakMap();
        this._assetTypeNameOwnerMap.clear();
        this._nextAssetTypeTokenId = 1;
        this.resetAssetIdleSweepCursor();
        this._assetHelper = null;
        this._releaseBackend = new EmptyAssetReleaseBackend();
        this._diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
        this._assetBudgetProfile = null;
        this._assetIdleReleaseSeconds = 0;
        this._bundleIdleReleaseSeconds = 0;
        this._nextAssetIdleSweepAt = 0;
        this._nextBundleIdleSweepAt = 0;
        this._nextDiagnosticsPruneAt = 0;
        this._defaultBundleReleasePolicy = FLBundleReleasePolicy.IdleUnload;
        this._nextScopeId = 1;
    }
    destroy() {
        this._lifecycleEpoch++;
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
            this._releasedHistoryMap.clear();
            this._bundleRecordMap.clear();
            this._assetScopeMap.clear();
            this._assetLeaseMap.clear();
            this._assetDependencyMap.clear();
            this._assetReleaseCallbackMap.clear();
            this._bundleReleasePolicyMap.clear();
            this._bundleActiveAssetKeyMap.clear();
            this._assetTypeTokenMap = new WeakMap();
            this._assetTypeNameOwnerMap.clear();
            this._nextAssetTypeTokenId = 1;
            this.resetAssetIdleSweepCursor();
            this._assetHelper = null;
            this._releaseBackend = new EmptyAssetReleaseBackend();
            this._diagnosticsRetentionConfig = FLAssetModule.createDefaultDiagnosticsRetentionConfig();
            this._assetBudgetProfile = null;
            this._assetIdleReleaseSeconds = 0;
            this._bundleIdleReleaseSeconds = 0;
            this._nextAssetIdleSweepAt = 0;
            this._nextBundleIdleSweepAt = 0;
            this._nextDiagnosticsPruneAt = 0;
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
        this._nextDiagnosticsPruneAt = 0;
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
        this._nextDiagnosticsPruneAt = 0;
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
    setAssetBudgetProfile(profile) {
        this._assetBudgetProfile = profile ? { ...profile } : null;
    }
    getAssetBudgetProfile() {
        return this._assetBudgetProfile ? { ...this._assetBudgetProfile } : null;
    }
    getAssetBudgetStatus() {
        const assetGraph = this.buildSnapshotAssetGraph(this.resolveDiagnosticsSnapshotOptions({ includeReleasedHistory: false }));
        const bundleGraph = this.buildSnapshotBundleGraph(assetGraph);
        const summary = this.buildDiagnosticsSummary(assetGraph, bundleGraph, this.dumpScopeInfos());
        return this.buildAssetBudgetStatus(summary);
    }
    runLowMemoryCleanup(level = "warning") {
        if (level !== "warning" && level !== "critical") {
            throw new FlFrameworkException("Low memory cleanup level is invalid.");
        }
        const before = this.getAssetBudgetStatus();
        const releasedAssetKeys = [];
        for (const [assetKey, record] of Array.from(this._assetRecordMap.entries())) {
            if (this.releaseIdleAssetRecord(assetKey, record)) {
                releasedAssetKeys.push(assetKey);
            }
        }
        const releasedBundleNames = this.releaseUnusedBundles(level === "critical");
        const after = this.getAssetBudgetStatus();
        recordRuntimeProfilerTimelineEvent({
            category: "asset",
            data: {
                afterSeverity: after.severity,
                beforeSeverity: before.severity,
                level,
                releasedAssetCount: releasedAssetKeys.length,
                releasedBundleCount: releasedBundleNames.length
            },
            name: "asset.low_memory.cleanup",
            ownerId: "asset-budget",
            ownerType: "asset",
            severity: after.severity === "critical" ? "error" : after.severity === "warning" ? "warning" : "info",
            source: "FLAssetModule",
            tags: ["asset", "budget", "low-memory"]
        });
        return {
            after,
            before,
            level,
            releasedAssetKeys,
            releasedBundleNames
        };
    }
    addLoadAssetAgentHelper(helper) {
        this._assetHelper = helper;
    }
    setLoadAssetAgentHelper(helper) {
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
        this._nextAssetIdleSweepAt = 0;
        this.resetAssetIdleSweepCursor();
        if (seconds <= 0) {
            for (const record of this._assetRecordMap.values()) {
                if (record.kind !== "bundle" && record.refCount <= 0 && record.asset && record.isBackendRetained) {
                    this._releaseBackend.releaseAsset(record.asset);
                    record.setBackendRetained(false);
                    this.upsertAssetProfilerAttribution(record);
                }
            }
        }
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
        this._nextBundleIdleSweepAt = 0;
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
    onLowMemory(level) {
        this.runLowMemoryCleanup(level);
    }
    update(_elapseSeconds, _realElapseSec) {
        const retentionConfig = this._diagnosticsRetentionConfig;
        const hasRetentionRule = retentionConfig.releasedHistoryRetentionSeconds != null || retentionConfig.maxReleasedHistoryCount != null;
        if (this._assetIdleReleaseSeconds <= 0 && this._bundleIdleReleaseSeconds <= 0 && !hasRetentionRule) {
            return;
        }
        const now = Date.now();
        if (this.shouldRunTimedSweep(now, this._nextAssetIdleSweepAt, this._assetIdleReleaseSeconds)) {
            this._nextAssetIdleSweepAt = this.resolveNextSweepAt(now, this.resolveIdleSweepIntervalSeconds(this._assetIdleReleaseSeconds, this._assetIdleSweepIntervalSeconds));
            this.sweepIdleAssets(now);
        }
        if (this.shouldRunTimedSweep(now, this._nextBundleIdleSweepAt, this._bundleIdleReleaseSeconds)) {
            this._nextBundleIdleSweepAt = this.resolveNextSweepAt(now, this.resolveIdleSweepIntervalSeconds(this._bundleIdleReleaseSeconds, this._bundleIdleSweepIntervalSeconds));
            this.sweepIdleBundles(now);
        }
        if (this.shouldRunDiagnosticsPrune(now)) {
            this._nextDiagnosticsPruneAt = this.resolveNextSweepAt(now, this._diagnosticsPruneIntervalSeconds);
            this.pruneReleasedHistoryRecords(now);
        }
    }
    createAssetScope(name) {
        if (!name) {
            throw new FlFrameworkException("Asset scope name is invalid.");
        }
        const scopeId = `asset-scope-${this._nextScopeId++}`;
        const scope = new FLAssetScope(scopeId, name, this._boundDisposeAssetScope);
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
        for (const assetKey of scope.ownedAssetKeys) {
            const record = this._assetRecordMap.get(assetKey);
            if (!record) {
                continue;
            }
            const releaseResult = record.releaseScope(scopeId);
            if (releaseResult.releasedCount <= 0) {
                continue;
            }
            this.afterRecordRelease(record, releaseResult.refCountBefore, releaseResult.refCountAfter);
            this.releaseTrackedLeases(record.assetKey, scopeId);
        }
        scope.clearAssetKeys();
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
        scope.addAssetKey(record.assetKey);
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
            if (releaseResult.scopeExhausted) {
                this._assetScopeMap.get(assetOrLease.scopeId)?.removeAssetKey(record.assetKey);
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
        if (releaseResult.scopeExhausted) {
            this._assetScopeMap.get(scopeId)?.removeAssetKey(record.assetKey);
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
        for (const assetKey of scope.ownedAssetKeys) {
            const record = this._assetRecordMap.get(assetKey);
            if (record && record.hasOwnerScope(scopeId)) {
                assetKeys.push(assetKey);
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
        const rawSummary = this.buildDiagnosticsSummary(assetGraph, bundleGraph, scopeInfos);
        const budgetStatus = this.buildAssetBudgetStatus(rawSummary);
        const summary = {
            ...rawSummary,
            budgetSeverity: budgetStatus.severity
        };
        return {
            assetGraph,
            backendRetainedIdleAssetKeys,
            budgetStatus,
            bundleGraph,
            historySummary,
            retentionConfig: this.cloneDiagnosticsRetentionConfig(),
            scopeInfos,
            summary,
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
        const typeToken = this.resolveAssetTypeToken(assetType);
        const primaryKey = this.createAssetCacheKey("runtime", "", assetName, assetType);
        const scopedKey = this.createScopedAssetCacheKey("", assetName, assetType);
        const existingRecord = this._assetRecordMap.get(primaryKey);
        if (existingRecord?.asset && existingRecord.asset !== runtimeAsset) {
            this.runAssetReleaseCallbacks(primaryKey);
        }
        this._assetCache.set(primaryKey, runtimeAsset);
        this._assetCache.set(scopedKey, runtimeAsset);
        this.setAliasSource(assetName, scopedKey, runtimeAsset);
        this.bindAssetRecord(primaryKey, "", assetName, "runtime", typeToken, runtimeAsset);
        this.bindRuntimeAssetParent(primaryKey, options?.parentAssetOrKey ?? null);
        this.bindRuntimeAssetReleaseCallback(primaryKey, options?.onReleased ?? null);
        this.traceAssetCached(primaryKey, "asset.runtime.registered");
        return primaryKey;
    }
    loadAsset(bundleName, assetName, assetType, loadAssetCallback) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper.loadAsset(bundleName, assetName, assetType, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("asset", bundleName, assetName, handle, assetType);
            }
            loadAssetCallback?.(handle);
        });
    }
    async loadAssetAsync(bundleName, assetName, assetType) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        const handle = await this._assetHelper.loadAssetAsync(bundleName, assetName, assetType);
        if (epoch === this._lifecycleEpoch) {
            this.cacheLoadedHandleAsset("asset", bundleName, assetName, handle, assetType);
        }
        return handle;
    }
    loadRemote(url, loadAssetCallback, ext) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper.loadRemote(url, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("remote", "", url, handle);
            }
            loadAssetCallback?.(handle);
        }, ext);
    }
    async loadRemoteAsync(url, ext) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        const asset = await this._assetHelper.loadRemoteAsync(url, ext);
        if (epoch === this._lifecycleEpoch && asset != null) {
            this.cacheLoadedAsset("remote", "", url, asset);
        }
        return asset;
    }
    loadPrefab(bundleName, assetName, loadAssetCallback) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper.loadPrefab(bundleName, assetName, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("prefab", bundleName, assetName, handle);
            }
            loadAssetCallback?.(handle);
        });
    }
    loadPrefabAsync(bundleName, assetName) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        return this._assetHelper.loadPrefabAsync(bundleName, assetName).then((handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("prefab", bundleName, assetName, handle);
            }
            return handle;
        });
    }
    loadBundle(bundleName, loadAssetCallback) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        this._assetHelper.loadBundle(bundleName, (handle) => {
            if (epoch === this._lifecycleEpoch) {
                this.cacheLoadedHandleAsset("bundle", "", bundleName, handle);
            }
            loadAssetCallback?.(handle);
        });
    }
    async loadBundleAsync(bundleName) {
        this.checkAssetHelperValid();
        const epoch = this._lifecycleEpoch;
        const bundle = await this._assetHelper.loadBundleAsync(bundleName);
        if (epoch === this._lifecycleEpoch && bundle != null) {
            this.cacheLoadedAsset("bundle", "", bundleName, bundle);
        }
        return bundle;
    }
    checkAssetHelperValid() {
        if (!this._assetHelper) {
            throw new FlFrameworkException("Asset helper is invalid.");
        }
    }
    cacheLoadedHandleAsset(kind, bundleName, assetName, handle, assetType) {
        if (!handle?.isSucceed || handle.asset == null) {
            return;
        }
        this.cacheLoadedAsset(kind, bundleName, assetName, handle.asset, assetType);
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
                this.removeBundleActiveAssetKey(record);
                record.updateAsset(null);
                this.trackReleasedHistoryTransition(record);
                this.removeAssetProfilerAttribution(record.assetKey);
                this.traceAssetEvent("asset.unloaded", record, "info");
                this.cleanupReleasedAssetRecord(record.assetKey, record);
            }
            return;
        }
        this._assetCache.set(primaryKey, asset);
        this._assetCache.set(scopedKey, asset);
        this.setAliasSource(assetName, scopedKey, asset);
        const recordBundleName = kind === "bundle" ? assetName : bundleName;
        this.bindAssetRecord(primaryKey, recordBundleName, assetName, kind, this.resolveAssetTypeToken(assetType), asset);
        this.traceAssetCached(primaryKey, kind === "bundle" ? "asset.bundle.loaded" : "asset.loaded");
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
            this.trackReleasedHistoryTransition(record);
        }
        this.registerAssetObjectKey(asset, assetKey);
        this.addBundleActiveAssetKey(record);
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
        if (bundleRecord.refCount > 0 && bundleRecord.bundle && !bundleRecord.isBackendRetained) {
            this._releaseBackend.retainBundle(bundleRecord.bundleName, bundleRecord.bundle);
            bundleRecord.setBackendRetained(true);
        }
    }
    afterRecordRetain(record, refCountBefore, refCountAfter) {
        if (refCountAfter > 0 && record.asset && !record.isBackendRetained) {
            this._releaseBackend.retainAsset(record.asset);
            record.setBackendRetained(true);
        }
        if (refCountBefore === 0 && refCountAfter > 0 && record.asset) {
            const bundleRecord = this._bundleRecordMap.get(record.bundleName || "");
            if (bundleRecord) {
                bundleRecord.retain();
                if (bundleRecord.refCount > 0 && bundleRecord.bundle && !bundleRecord.isBackendRetained) {
                    this._releaseBackend.retainBundle(bundleRecord.bundleName, bundleRecord.bundle);
                    bundleRecord.setBackendRetained(true);
                }
            }
        }
        this.upsertAssetProfilerAttribution(record);
        this.traceAssetEvent("asset.retained", record, "info", {
            refCountAfter,
            refCountBefore
        });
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
        this.upsertAssetProfilerAttribution(record);
        this.traceAssetEvent("asset.released", record, "info", {
            refCountAfter,
            refCountBefore
        });
        if (refCountAfter <= 0 && record.state === FLAssetRecordState.Idle && !record.asset) {
            record.markReleased();
            this.trackReleasedHistoryTransition(record);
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
        return record.singleOwnerScopeId;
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
    resolveAssetTypeToken(assetType) {
        if (!assetType) {
            return "";
        }
        const cachedToken = this._assetTypeTokenMap.get(assetType);
        if (cachedToken !== undefined) {
            return cachedToken;
        }
        const rawName = assetType.name || "";
        let token;
        if (!rawName) {
            token = `AnonymousType#${this._nextAssetTypeTokenId++}`;
        }
        else {
            const existingOwner = this._assetTypeNameOwnerMap.get(rawName);
            if (!existingOwner || existingOwner === assetType) {
                this._assetTypeNameOwnerMap.set(rawName, assetType);
                token = rawName;
            }
            else {
                token = `${rawName}#${this._nextAssetTypeTokenId++}`;
            }
        }
        this._assetTypeTokenMap.set(assetType, token);
        return token;
    }
    createAssetCacheKey(kind, bundleName, assetName, assetType) {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = this.resolveAssetTypeToken(assetType);
        return `${kind}:${normalizedBundleName}:${normalizedAssetName}:${typeName}`;
    }
    createScopedAssetCacheKey(bundleName, assetName, assetType) {
        const normalizedBundleName = bundleName || "";
        const normalizedAssetName = assetName || "";
        const typeName = this.resolveAssetTypeToken(assetType);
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
        this.removeAssetProfilerAttribution(assetKey);
        this.traceAssetEvent("asset.record.released", record, "info");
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
            this.resetAssetIdleSweepCursor();
            return;
        }
        if (!this._assetIdleSweepIterator) {
            this._assetIdleSweepIterator = this._assetRecordMap.entries();
        }
        const idleWindowMs = this._assetIdleReleaseSeconds * 1000;
        let scannedCount = 0;
        while (scannedCount < this._assetIdleSweepBatchSize) {
            const nextRecord = this._assetIdleSweepIterator.next();
            if (nextRecord.done) {
                this.resetAssetIdleSweepCursor();
                break;
            }
            scannedCount++;
            const [assetKey, record] = nextRecord.value;
            if (this._assetRecordMap.get(assetKey) !== record) {
                continue;
            }
            if (record.kind === "bundle" || record.refCount > 0 || !record.asset) {
                continue;
            }
            if (now - record.lastAccessTime < idleWindowMs) {
                continue;
            }
            this.releaseIdleAssetRecord(assetKey, record);
        }
    }
    releaseIdleAssetRecord(assetKey, record) {
        if (record.kind === "bundle" || record.refCount > 0 || !record.asset) {
            return false;
        }
        const asset = record.asset;
        const scopedKey = this.createScopedAssetCacheKeyByTypeName(record.bundleName, record.assetName, record.typeName);
        if (record.isBackendRetained) {
            this._releaseBackend.releaseAsset(asset);
            record.setBackendRetained(false);
        }
        this.unregisterAssetObjectKey(asset, assetKey);
        this._assetCache.delete(assetKey);
        this._assetCache.delete(scopedKey);
        this.removeAliasSource(record.assetName, scopedKey);
        this.removeBundleActiveAssetKey(record);
        record.updateAsset(null);
        this.trackReleasedHistoryTransition(record);
        this.removeAssetProfilerAttribution(assetKey);
        this.traceAssetEvent("asset.unloaded", record, "info", {
            reason: "idle-or-low-memory"
        });
        this.cleanupReleasedAssetRecord(assetKey, record);
        return true;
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
            this.trackReleasedHistoryTransition(bundleRecordInfo);
        }
        this._releaseBackend.releaseBundle(bundleRecord.bundleName, bundleRecord.bundle);
        bundleRecord.clearBundle();
        this.removeAssetProfilerAttribution(bundleAssetKey);
        if (hasRuntimeProfilerTraceSinks()) {
            recordRuntimeProfilerTimelineEvent({
                category: "asset",
                data: {
                    bundleName: bundleRecord.bundleName
                },
                name: "asset.bundle.released",
                ownerId: bundleRecord.bundleName,
                ownerType: "bundle",
                source: "FLAssetModule",
                tags: ["asset", "bundle"]
            });
        }
    }
    traceAssetCached(assetKey, eventName) {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        const record = this._assetRecordMap.get(assetKey);
        if (!record) {
            return;
        }
        this.upsertAssetProfilerAttribution(record);
        this.traceAssetEvent(eventName, record, "info");
    }
    upsertAssetProfilerAttribution(record) {
        if (!record.asset || !hasRuntimeProfilerTraceSinks()) {
            return;
        }
        upsertRuntimeProfilerResourceAttribution({
            data: {
                assetKey: record.assetKey,
                assetName: record.assetName,
                bundleName: record.bundleName,
                isBackendRetained: record.isBackendRetained,
                state: record.state,
                typeName: record.typeName
            },
            dependencies: record.parentAssetKeys,
            id: this.createAssetProfilerAttributionId(record.assetKey),
            kind: record.kind,
            key: record.assetKey,
            ownerId: record.bundleName || record.kind,
            ownerName: record.assetName,
            ownerType: "asset-cache",
            refCount: record.refCount,
            source: "FLAssetModule",
            tags: ["asset", record.kind]
        });
    }
    removeAssetProfilerAttribution(assetKey) {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        removeRuntimeProfilerResourceAttribution(this.createAssetProfilerAttributionId(assetKey));
    }
    traceAssetEvent(name, record, severity = "info", data) {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "asset",
            data: {
                assetKey: record.assetKey,
                assetName: record.assetName,
                bundleName: record.bundleName,
                kind: record.kind,
                refCount: record.refCount,
                state: record.state,
                typeName: record.typeName,
                ...data
            },
            name,
            ownerId: record.assetKey,
            ownerType: "asset",
            severity,
            source: "FLAssetModule",
            tags: ["asset", record.kind]
        });
    }
    createAssetProfilerAttributionId(assetKey) {
        return `fl-asset:${assetKey}`;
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
    buildDiagnosticsSummary(assetGraph, bundleGraph, scopeInfos) {
        const backendRetainedIdleAssetCount = assetGraph.filter((item) => item.isBackendRetained && item.refCount <= 0).length;
        return {
            activeAssetCount: assetGraph.filter((item) => !!item.asset).length,
            assetCount: assetGraph.length,
            backendRetainedAssetCount: assetGraph.filter((item) => item.isBackendRetained).length,
            backendRetainedIdleAssetCount,
            budgetSeverity: "ok",
            bundleCount: bundleGraph.length,
            currentRecordCount: assetGraph.filter((item) => !item.isHistoryRecord).length,
            historyRecordCount: assetGraph.filter((item) => item.isHistoryRecord).length,
            idleAssetCount: assetGraph.filter((item) => item.refCount <= 0).length,
            loadedBundleCount: bundleGraph.filter((item) => !!item.bundle).length,
            retainedAssetCount: assetGraph.filter((item) => item.refCount > 0).length,
            scopeCount: scopeInfos.length,
            unloadableBundleCount: bundleGraph.filter((item) => item.isUnloadable).length
        };
    }
    buildAssetBudgetStatus(summary) {
        const profile = this.getAssetBudgetProfile();
        if (!profile) {
            return {
                capturedAt: Date.now(),
                exceeded: [],
                profile: null,
                severity: "ok"
            };
        }
        const exceeded = [];
        this.collectBudgetExceeded(exceeded, "activeAssetCount", summary.activeAssetCount, profile.maxActiveAssetCount);
        this.collectBudgetExceeded(exceeded, "retainedAssetCount", summary.retainedAssetCount, profile.maxRetainedAssetCount);
        this.collectBudgetExceeded(exceeded, "idleAssetCount", summary.idleAssetCount, profile.maxIdleAssetCount);
        this.collectBudgetExceeded(exceeded, "backendRetainedIdleAssetCount", summary.backendRetainedIdleAssetCount, profile.maxBackendRetainedIdleAssetCount);
        this.collectBudgetExceeded(exceeded, "bundleCount", summary.bundleCount, profile.maxBundleCount);
        this.collectBudgetExceeded(exceeded, "loadedBundleCount", summary.loadedBundleCount, profile.maxLoadedBundleCount);
        this.collectBudgetExceeded(exceeded, "scopeCount", summary.scopeCount, profile.maxScopeCount);
        return {
            capturedAt: Date.now(),
            exceeded,
            profile,
            severity: this.resolveBudgetSeverity(exceeded)
        };
    }
    collectBudgetExceeded(outList, metric, value, limit) {
        if (limit == null) {
            return;
        }
        if (!Number.isFinite(limit) || limit < 0) {
            throw new FlFrameworkException(`Asset budget limit for ${metric} is invalid.`);
        }
        if (value <= limit) {
            return;
        }
        const severity = limit > 0 && value >= limit * 1.25 ? "critical" : "warning";
        outList.push({
            limit,
            message: `${metric} ${value} exceeds budget ${limit}.`,
            metric,
            severity,
            value
        });
    }
    resolveBudgetSeverity(exceeded) {
        if (exceeded.some((item) => item.severity === "critical")) {
            return "critical";
        }
        if (exceeded.some((item) => item.severity === "warning")) {
            return "warning";
        }
        return "ok";
    }
    buildDiagnosticsHistorySummary() {
        if (this._releasedHistoryMap.size <= 0) {
            return {
                newestReleasedAt: null,
                oldestReleasedAt: null,
                recordCount: 0
            };
        }
        let oldestReleasedAt = null;
        let newestReleasedAt = null;
        let recordCount = 0;
        for (const record of this._releasedHistoryMap.values()) {
            if (!record.isHistoryRecord) {
                continue;
            }
            recordCount++;
            const releasedAt = record.releasedAt;
            if (releasedAt != null) {
                if (oldestReleasedAt === null || releasedAt < oldestReleasedAt) {
                    oldestReleasedAt = releasedAt;
                }
                if (newestReleasedAt === null || releasedAt > newestReleasedAt) {
                    newestReleasedAt = releasedAt;
                }
            }
        }
        if (recordCount <= 0) {
            return {
                newestReleasedAt: null,
                oldestReleasedAt: null,
                recordCount: 0
            };
        }
        return {
            newestReleasedAt,
            oldestReleasedAt,
            recordCount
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
        return (this._bundleActiveAssetKeyMap.get(bundleName)?.size ?? 0) > 0;
    }
    addBundleActiveAssetKey(record) {
        if (!record.bundleName || record.kind === "bundle" || !record.asset) {
            return;
        }
        let activeAssetKeys = this._bundleActiveAssetKeyMap.get(record.bundleName);
        if (!activeAssetKeys) {
            activeAssetKeys = new Set();
            this._bundleActiveAssetKeyMap.set(record.bundleName, activeAssetKeys);
        }
        activeAssetKeys.add(record.assetKey);
    }
    removeBundleActiveAssetKey(record) {
        if (!record.bundleName || record.kind === "bundle") {
            return;
        }
        const activeAssetKeys = this._bundleActiveAssetKeyMap.get(record.bundleName);
        if (!activeAssetKeys) {
            return;
        }
        activeAssetKeys.delete(record.assetKey);
        if (activeAssetKeys.size === 0) {
            this._bundleActiveAssetKeyMap.delete(record.bundleName);
        }
    }
    trackReleasedHistoryTransition(record) {
        if (record.isHistoryRecord) {
            this._releasedHistoryMap.delete(record.assetKey);
            this._releasedHistoryMap.set(record.assetKey, record);
        }
        else {
            this._releasedHistoryMap.delete(record.assetKey);
        }
    }
    pruneReleasedHistoryRecords(now) {
        const retentionSeconds = this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds;
        const maxReleasedHistoryCount = this._diagnosticsRetentionConfig.maxReleasedHistoryCount;
        const hasWindow = retentionSeconds != null && retentionSeconds >= 0;
        const hasMaxCount = maxReleasedHistoryCount != null && maxReleasedHistoryCount >= 0;
        if (!hasWindow && !hasMaxCount) {
            return;
        }
        if (this._releasedHistoryMap.size === 0) {
            return;
        }
        if (hasWindow) {
            this.pruneReleasedHistoryByRetentionWindow(now ?? Date.now());
        }
        if (hasMaxCount) {
            this.pruneReleasedHistoryByMaxCount();
        }
    }
    resetAssetIdleSweepCursor() {
        this._assetIdleSweepIterator = null;
    }
    shouldRunTimedSweep(now, nextSweepAt, idleReleaseSeconds) {
        return idleReleaseSeconds > 0 && (nextSweepAt <= 0 || now >= nextSweepAt);
    }
    shouldRunDiagnosticsPrune(now) {
        const retentionConfig = this._diagnosticsRetentionConfig;
        const hasRetentionRule = retentionConfig.releasedHistoryRetentionSeconds != null || retentionConfig.maxReleasedHistoryCount != null;
        return hasRetentionRule && this._releasedHistoryMap.size > 0 && (this._nextDiagnosticsPruneAt <= 0 || now >= this._nextDiagnosticsPruneAt);
    }
    resolveNextSweepAt(now, intervalSeconds) {
        return now + Math.max(intervalSeconds, 0) * 1000;
    }
    resolveIdleSweepIntervalSeconds(idleReleaseSeconds, defaultIntervalSeconds) {
        return Math.min(idleReleaseSeconds, defaultIntervalSeconds);
    }
    pruneReleasedHistoryByRetentionWindow(now) {
        const retentionSeconds = this._diagnosticsRetentionConfig.releasedHistoryRetentionSeconds;
        if (retentionSeconds == null || retentionSeconds < 0 || this._releasedHistoryMap.size === 0) {
            return;
        }
        const retentionWindowMs = retentionSeconds * 1000;
        for (const record of this._releasedHistoryMap.values()) {
            if (!record.isHistoryRecord || record.asset || record.refCount > 0) {
                this._releasedHistoryMap.delete(record.assetKey);
                continue;
            }
            if (record.releasedAt == null) {
                continue;
            }
            if (now - record.releasedAt < retentionWindowMs) {
                break;
            }
            this.removeReleasedHistoryRecord(record);
        }
    }
    pruneReleasedHistoryByMaxCount() {
        const maxReleasedHistoryCount = this._diagnosticsRetentionConfig.maxReleasedHistoryCount;
        if (maxReleasedHistoryCount == null || maxReleasedHistoryCount < 0) {
            return;
        }
        if (this._releasedHistoryMap.size <= maxReleasedHistoryCount) {
            return;
        }
        if (maxReleasedHistoryCount === 0) {
            for (const record of Array.from(this._releasedHistoryMap.values())) {
                this.removeReleasedHistoryRecord(record);
            }
            return;
        }
        while (this._releasedHistoryMap.size > maxReleasedHistoryCount) {
            const iter = this._releasedHistoryMap.values();
            const firstResult = iter.next();
            if (firstResult.done) {
                break;
            }
            let oldest = firstResult.value;
            if (!oldest.isHistoryRecord || oldest.asset || oldest.refCount > 0) {
                this._releasedHistoryMap.delete(oldest.assetKey);
                continue;
            }
            const oldestTime = oldest.releasedAt ?? 0;
            // Tie-break identical-millisecond records lexicographically for deterministic eviction.
            let nextResult = iter.next();
            while (!nextResult.done) {
                const candidate = nextResult.value;
                const candidateTime = candidate.releasedAt ?? 0;
                if (candidateTime > oldestTime) {
                    break;
                }
                if (candidate.isHistoryRecord && !candidate.asset && candidate.refCount <= 0) {
                    if (candidateTime < oldestTime || candidate.assetKey.localeCompare(oldest.assetKey) < 0) {
                        oldest = candidate;
                    }
                }
                nextResult = iter.next();
            }
            this.removeReleasedHistoryRecord(oldest);
        }
    }
    removeReleasedHistoryRecord(record) {
        this._releasedHistoryMap.delete(record.assetKey);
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
/*#__PURE__*/ (function (FLLoadAssetProgressType) {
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
    _status = 1 /* FLLoadAssetStatus.NotExist */;
    _asset = null;
    _duration = 0;
    _error = null;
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
        this._duration = 0;
        this._error = null;
    }
}

/**
 * 资源加载完成句柄。
 */
class FLAssetHandle extends FLBaseHandle {
    static create(asset, duration, error) {
        const handle = ReferencePool.acquire((FLAssetHandle));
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

class LoadAssetAgentHelperErrorEventArgs extends FlFrameworkEventArgs {
    _status = 0 /* FLLoadAssetStatus.Success */;
    _errorMessage = null;
    /**
     * 获取加载资源状态。
     */
    get status() {
        return this._status;
    }
    /**
     * 获取错误信息。
     */
    get errorMessage() {
        return this._errorMessage;
    }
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
        const eventArgs = ReferencePool.acquire(LoadAssetAgentHelperErrorEventArgs);
        eventArgs._status = status;
        eventArgs._errorMessage = errorMessage;
        return eventArgs;
    }
}

class LoadAssetAgentHelperLoadCompleteEventArgs extends FlFrameworkEventArgs {
    _asset = null;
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
        const eventArgs = ReferencePool.acquire(LoadAssetAgentHelperLoadCompleteEventArgs);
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

var index$o = /*#__PURE__*/Object.freeze({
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

var index$n = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLAssetHandle: FLAssetHandle,
    FLAssetModule: FLAssetModule,
    get FLAssetRecordState () { return FLAssetRecordState; },
    FLBaseHandle: FLBaseHandle,
    get FLBundleReleasePolicy () { return FLBundleReleasePolicy; },
    get FLLoadAssetProgressType () { return FLLoadAssetProgressType; },
    event: index$o,
    type: assetType
});

class FLObjectBase {
    _name;
    _target;
    _locked;
    _priority;
    _lastUseTime;
    constructor() {
        this._name = "";
        this._target = null;
        this._locked = false;
        this._priority = 0;
        this._lastUseTime = 0;
    }
    /** 对象名称。 */
    get name() {
        return this._name;
    }
    /** 对象目标。 */
    get target() {
        return this._target;
    }
    /** 获取或设置对象是否被加锁。 */
    get locked() {
        return this._locked;
    }
    set locked(value) {
        this._locked = value;
    }
    /** 获取或设置对象优先级。 */
    get priority() {
        return this._priority;
    }
    set priority(value) {
        this._priority = value;
    }
    /** 获取或设置对象最后一次使用时间。 */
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
        this._name = name ?? "";
        this._locked = Boolean(locked);
        this._priority = priority ?? 0;
        this._lastUseTime = Date.now();
    }
    clear() {
        this._target = null;
        this._name = "";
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
    /** @internal */
    _listNode;
    /** @internal */
    _idleSlotIndex;
    constructor() {
        this._object = null;
        this._spawnedCount = 0;
        this._listNode = null;
        this._idleSlotIndex = -1;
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
        flObject._listNode = null;
        flObject._idleSlotIndex = -1;
        if (spawned) {
            object.onSpawn();
        }
        return flObject;
    }
    clear() {
        this._object = null;
        this._spawnedCount = 0;
        this._listNode = null;
        this._idleSlotIndex = -1;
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
    _idleObjectsByName;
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
        this._idleObjectsByName = new Map();
        this._objectMap = new Map();
        this._defaultReleaseObjectFilterCallback = this.defaultReleaseObjectFilterCallback;
        this._cacheCanReleaseObjects = [];
        this._cacheToReleaseObjects = [];
        this._allowMultiSpawn = allowMultiSpawn;
        this._autoReleaseInterval = autoReleaseInterval;
        this._capacity = capacity;
        this._expiredTime = expireTime;
        this._priority = priority;
        this._autoReleaseTime = 0;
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
        const normalizedName = object.name || "";
        internalObject._listNode = this._objectNameMap.add(normalizedName, internalObject);
        this._objectMap.set(object.target, internalObject);
        if (!this._allowMultiSpawn && !spawned) {
            this.pushIdleObject(normalizedName, internalObject);
        }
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
        const normalizedName = name || "";
        if (this._allowMultiSpawn) {
            return this._objectNameMap.contains(normalizedName);
        }
        const idleList = this._idleObjectsByName.get(normalizedName);
        return idleList !== undefined && idleList.length > 0;
    }
    /**
     * 获取对象。
     * @param name 对象名称。
     * @returns 对象。
    */
    spawn(name) {
        const normalizedName = name || "";
        if (this._allowMultiSpawn) {
            const objRange = this._objectNameMap.get(normalizedName);
            return objRange ? objRange.first.value.spawn() : null;
        }
        const idleList = this._idleObjectsByName.get(normalizedName);
        if (!idleList || idleList.length === 0) {
            return null;
        }
        const internalObject = idleList.pop();
        internalObject._idleSlotIndex = -1;
        return internalObject.spawn();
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
            if (!this._allowMultiSpawn && !internalObject.isInUse && internalObject._idleSlotIndex < 0) {
                this.pushIdleObject(internalObject.name || "", internalObject);
            }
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
        const normalizedName = internalObject.name || "";
        if (!this._allowMultiSpawn && internalObject._idleSlotIndex >= 0) {
            this.removeIdleObject(normalizedName, internalObject);
        }
        if (internalObject._listNode) {
            this._objectNameMap.removeNode(normalizedName, internalObject._listNode);
            internalObject._listNode = null;
        }
        else {
            this._objectNameMap.remove(normalizedName, internalObject);
        }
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
            expiredTime = Date.now() - this._expiredTime * 1000;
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
        const targetList = outList || [];
        targetList.length = 0;
        this._objectNameMap.forEachRange((range) => {
            for (let node = range.first; node != null && node !== range.terminal; node = node.next) {
                const internalObject = node.value;
                targetList.push(new FLObjectInfo(internalObject.name, internalObject.locked, internalObject.customCanReleaseFlag, internalObject.priority, internalObject.lastUseTime, internalObject.spawnCount));
            }
        });
        return targetList;
    }
    /**
     *
     * @param elapseSeconds
     * @param realElapseSeconds
     */
    update(elapseSeconds, realElapseSeconds) {
        if (this._autoReleaseInterval <= 0) {
            return;
        }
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
        this._idleObjectsByName.clear();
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
        this._objectNameMap.forEachRange((range) => {
            for (let node = range.first; node != null && node !== range.terminal; node = node.next) {
                const internalObject = node.value;
                if (internalObject.isInUse || internalObject.locked || !internalObject.customCanReleaseFlag) {
                    continue;
                }
                results.push(internalObject.peek());
            }
        });
    }
    defaultReleaseObjectFilterCallback(candidateObjects, toReleaseCount, expiredTime) {
        this._cacheToReleaseObjects.length = 0;
        if (expiredTime > 0) {
            let writeIndex = 0;
            for (let index = 0; index < candidateObjects.length; index++) {
                const obj = candidateObjects[index];
                if (obj.lastUseTime < expiredTime) {
                    this._cacheToReleaseObjects.push(obj);
                    continue;
                }
                candidateObjects[writeIndex++] = obj;
            }
            candidateObjects.length = writeIndex;
            toReleaseCount -= this._cacheToReleaseObjects.length;
        }
        if (toReleaseCount <= 0) {
            return this._cacheToReleaseObjects;
        }
        candidateObjects.sort((left, right) => {
            const priorityDelta = left.priority - right.priority;
            if (priorityDelta !== 0) {
                return priorityDelta;
            }
            return left.lastUseTime - right.lastUseTime;
        });
        for (let index = 0; toReleaseCount > 0 && index < candidateObjects.length; index++) {
            this._cacheToReleaseObjects.push(candidateObjects[index]);
            toReleaseCount--;
        }
        return this._cacheToReleaseObjects;
    }
    normalizeTarget(target) {
        return target instanceof FLObjectBase ? target.target : target;
    }
    pushIdleObject(normalizedName, internalObject) {
        let idleList = this._idleObjectsByName.get(normalizedName);
        if (!idleList) {
            idleList = [];
            this._idleObjectsByName.set(normalizedName, idleList);
        }
        internalObject._idleSlotIndex = idleList.length;
        idleList.push(internalObject);
    }
    removeIdleObject(normalizedName, internalObject) {
        const slotIndex = internalObject._idleSlotIndex;
        if (slotIndex < 0) {
            return;
        }
        internalObject._idleSlotIndex = -1;
        const idleList = this._idleObjectsByName.get(normalizedName);
        if (!idleList || slotIndex >= idleList.length) {
            return;
        }
        const tail = idleList.pop();
        if (slotIndex < idleList.length) {
            idleList[slotIndex] = tail;
            tail._idleSlotIndex = slotIndex;
        }
        else if (idleList.length === 0) {
            this._idleObjectsByName.delete(normalizedName);
        }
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
    _poolList;
    _keyIndex;
    _cachedAllObjectPools;
    _objectPoolSortFunction;
    constructor() {
        super();
        this._objectPoolMap = new Map();
        this._poolList = [];
        this._keyIndex = new Map();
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
    get diagnosticModuleId() {
        return "objectPool";
    }
    /**
     * 对象池数量
    */
    get count() {
        return this._objectPoolMap.size;
    }
    /**
     * 响应低内存告警释放对象池缓存。
     * @param level 低内存告警级别。
     */
    onLowMemory(level) {
        if (level === "critical") {
            this.releaseAllUnused();
        }
        else {
            this.release();
        }
    }
    /**
     * 轮询
     * @param elapseSeconds 逻辑流逝时间，以秒为单位
     * @param realElapseSec 真实流逝时间，以秒为单位
     */
    update(elapseSeconds, realElapseSec) {
        const pools = this._poolList;
        for (let i = 0; i < pools.length; i++) {
            pools[i].update(elapseSeconds, realElapseSec);
        }
    }
    /**
     * 销毁并清理对象池管理器
     */
    destroy() {
        for (let i = 0; i < this._poolList.length; i++) {
            this._poolList[i].shutdown();
        }
        this._objectPoolMap.clear();
        this._poolList.length = 0;
        this._keyIndex.clear();
        this._cachedAllObjectPools.length = 0;
    }
    hasObjectPool(type, name) {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (typeof type === 'function' && type.prototype && type.prototype.constructor === type) {
            return this.findIndexedKey(type, name) != null;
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
            const key = this.findIndexedKey(type, name);
            return (key ? (this._objectPoolMap.get(key) ?? null) : null);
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
        if (!condition) {
            throw new FlFrameworkException("condition is null");
        }
        outList = outList || [];
        outList.length = 0;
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
    dumpDiagnosticsSnapshot() {
        const pools = Array.from(this._objectPoolMap.values())
            .map((objectPool) => ({
            allowMultiSpawn: objectPool.allowMultiSpawn,
            autoReleaseInterval: objectPool.autoReleaseInterval,
            canReleaseCount: objectPool.canReleaseCount,
            capacity: objectPool.capacity,
            count: objectPool.count,
            expiredTime: objectPool.expiredTime,
            fullName: objectPool.fullName,
            name: objectPool.name,
            objectTypeName: objectPool.objectType.name,
            priority: objectPool.priority
        }))
            .sort((a, b) => a.priority - b.priority || a.fullName.localeCompare(b.fullName));
        return {
            canReleaseObjectCount: pools.reduce((total, item) => total + item.canReleaseCount, 0),
            objectCount: pools.reduce((total, item) => total + item.count, 0),
            poolCount: pools.length,
            pools
        };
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
        const resolvedKey = objectType instanceof ObjectPoolBase
            ? this.findIndexedKey(objectType.objectType, objectType.name)
            : this.findIndexedKey(objectType, name);
        if (!resolvedKey) {
            return false;
        }
        return this.destroyByResolvedKey(resolvedKey);
    }
    internalDestroyObjectPool(typeNamePair) {
        if (!typeNamePair) {
            throw new FlFrameworkException("typeNamePair is null");
        }
        const objectPoolKey = this.findTypeNamePair(typeNamePair);
        if (!objectPoolKey) {
            return false;
        }
        return this.destroyByResolvedKey(objectPoolKey);
    }
    destroyByResolvedKey(objectPoolKey) {
        const objectPool = this._objectPoolMap.get(objectPoolKey);
        if (objectPool) {
            objectPool.shutdown();
            const removed = this._objectPoolMap.delete(objectPoolKey);
            const idx = this._poolList.indexOf(objectPool);
            if (idx >= 0) {
                this._poolList.splice(idx, 1);
            }
            this.unregisterIndexedKey(objectPoolKey);
            if (removed) {
                this.traceObjectPoolEvent("objectPool.destroyed", objectPool);
            }
            return removed;
        }
        return false;
    }
    internalCreateObjectPool(type, name, allowMultiSpawn, autoReleaseInterval, capacity, expiredTime, priority) {
        if (!type) {
            throw new FlFrameworkException("type is null");
        }
        if (this.hasObjectPool(type, name)) {
            throw new FlFrameworkException(`ObjectPool ${type.name} is already exists.`);
        }
        const poolName = name ?? "";
        const key = new TypeNamePair(type, poolName);
        const objectPool = new ObjectPool(type, poolName, Boolean(allowMultiSpawn), autoReleaseInterval ?? this._defaultAutoReleaseInterval, capacity ?? this._defaultCapacity, expiredTime ?? this._defaultExpiredTime, priority ?? this._defaultPriority);
        this._objectPoolMap.set(key, objectPool);
        this._poolList.push(objectPool);
        this.registerIndexedKey(type, poolName, key);
        this.traceObjectPoolEvent("objectPool.created", objectPool);
        return objectPool;
    }
    findTypeNamePair(typeNamePair) {
        if (!typeNamePair) {
            return null;
        }
        return this.findIndexedKey(typeNamePair.type, typeNamePair.name);
    }
    findIndexedKey(type, name) {
        return this._keyIndex.get(type)?.get(name ?? "") ?? null;
    }
    registerIndexedKey(type, name, key) {
        let byName = this._keyIndex.get(type);
        if (!byName) {
            byName = new Map();
            this._keyIndex.set(type, byName);
        }
        byName.set(name ?? "", key);
    }
    unregisterIndexedKey(key) {
        const byName = this._keyIndex.get(key.type);
        if (!byName) {
            return;
        }
        byName.delete(key.name);
        if (byName.size === 0) {
            this._keyIndex.delete(key.type);
        }
    }
    defaultObjectPoolSortFunction(a, b) {
        return a.priority - b.priority;
    }
    traceObjectPoolEvent(name, objectPool) {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "objectPool",
            data: {
                allowMultiSpawn: objectPool.allowMultiSpawn,
                canReleaseCount: objectPool.canReleaseCount,
                capacity: objectPool.capacity,
                count: objectPool.count,
                fullName: objectPool.fullName,
                name: objectPool.name,
                objectTypeName: objectPool.objectType.name,
                priority: objectPool.priority
            },
            name,
            ownerId: objectPool.fullName,
            ownerType: "object-pool",
            source: "FLObjectPoolModule",
            tags: ["objectPool"]
        });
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

var index$m = /*#__PURE__*/Object.freeze({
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
 * @Date: 2025-06-12 10:05:29
 * @LastEditTime: 2026-04-09
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\ui\ui-show-config.ts
 * @Description: UI 显示配置协议。
 */
/**
 * 商业 UI 运行时使用的语义化 UI 类型。
 */
var UIKind;
/*#__PURE__*/ (function (UIKind) {
    UIKind[UIKind["Page"] = 1] = "Page";
    UIKind[UIKind["HUD"] = 2] = "HUD";
    UIKind[UIKind["Popup"] = 3] = "Popup";
    UIKind[UIKind["Overlay"] = 4] = "Overlay";
    UIKind[UIKind["Toast"] = 5] = "Toast";
})(UIKind || (UIKind = {}));
/**
 * 标准化商业 UI 层级名称。
 */
var UILayerName;
/*#__PURE__*/ (function (UILayerName) {
    UILayerName[UILayerName["Page"] = 1] = "Page";
    UILayerName[UILayerName["HUD"] = 2] = "HUD";
    UILayerName[UILayerName["Popup"] = 3] = "Popup";
    UILayerName[UILayerName["Overlay"] = 4] = "Overlay";
    UILayerName[UILayerName["Toast"] = 5] = "Toast";
})(UILayerName || (UILayerName = {}));
/**
 * UI 打开意图。
 */
var UINavigationIntent;
/*#__PURE__*/ (function (UINavigationIntent) {
    UINavigationIntent[UINavigationIntent["Auto"] = 1] = "Auto";
    UINavigationIntent[UINavigationIntent["Push"] = 2] = "Push";
    UINavigationIntent[UINavigationIntent["Replace"] = 3] = "Replace";
    UINavigationIntent[UINavigationIntent["Popup"] = 4] = "Popup";
    UINavigationIntent[UINavigationIntent["Overlay"] = 5] = "Overlay";
    UINavigationIntent[UINavigationIntent["Toast"] = 6] = "Toast";
})(UINavigationIntent || (UINavigationIntent = {}));
/**
 * 重复打开同一个 UIID 时的处理策略。
 */
var UIDuplicateOpenPolicy;
/*#__PURE__*/ (function (UIDuplicateOpenPolicy) {
    UIDuplicateOpenPolicy[UIDuplicateOpenPolicy["Reject"] = 1] = "Reject";
    UIDuplicateOpenPolicy[UIDuplicateOpenPolicy["FocusExisting"] = 2] = "FocusExisting";
    UIDuplicateOpenPolicy[UIDuplicateOpenPolicy["ReplaceExisting"] = 3] = "ReplaceExisting";
    UIDuplicateOpenPolicy[UIDuplicateOpenPolicy["StackNew"] = 4] = "StackNew";
})(UIDuplicateOpenPolicy || (UIDuplicateOpenPolicy = {}));
/**
 * 从底到顶的 UI 层级顺序。
 */
const UI_LAYER_ORDER = [
    UILayerName.Page,
    UILayerName.HUD,
    UILayerName.Popup,
    UILayerName.Overlay,
    UILayerName.Toast
];
const UI_LAYER_GROUP_NAME_BY_LAYER = {
    [UILayerName.Page]: "Page",
    [UILayerName.HUD]: "HUD",
    [UILayerName.Popup]: "Popup",
    [UILayerName.Overlay]: "Overlay",
    [UILayerName.Toast]: "Toast"
};
const UI_LAYER_BY_KIND = {
    [UIKind.Page]: UILayerName.Page,
    [UIKind.HUD]: UILayerName.HUD,
    [UIKind.Popup]: UILayerName.Popup,
    [UIKind.Overlay]: UILayerName.Overlay,
    [UIKind.Toast]: UILayerName.Toast
};
const UI_KIND_BY_LAYER = {
    [UILayerName.Page]: UIKind.Page,
    [UILayerName.HUD]: UIKind.HUD,
    [UILayerName.Popup]: UIKind.Popup,
    [UILayerName.Overlay]: UIKind.Overlay,
    [UILayerName.Toast]: UIKind.Toast
};
const DEFAULT_MASK_POLICY_BY_KIND = {
    [UIKind.Popup]: {
        enabled: true,
        opacity: 180,
        color: "#000000",
        blockInput: true
    },
    [UIKind.Overlay]: {
        enabled: true,
        opacity: 160,
        color: "#000000",
        blockInput: true
    }
};
const DEFAULT_MODAL_POLICY_BY_KIND = {
    [UIKind.Page]: {
        enabled: false,
        affectLayers: []
    },
    [UIKind.HUD]: {
        enabled: false,
        affectLayers: []
    },
    [UIKind.Popup]: {
        enabled: true,
        affectLayers: [UILayerName.Page, UILayerName.HUD],
        pauseBelow: true,
        suspendHeavyEffectsBelow: true,
        freezeBelow: true
    },
    [UIKind.Overlay]: {
        enabled: true,
        affectLayers: [UILayerName.Page, UILayerName.HUD, UILayerName.Popup],
        pauseBelow: true,
        suspendHeavyEffectsBelow: false,
        freezeBelow: true
    },
    [UIKind.Toast]: {
        enabled: false,
        affectLayers: []
    }
};
const DEFAULT_CLOSE_POLICY_BY_KIND = {
    [UIKind.Page]: {
        allowUserClose: false,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    },
    [UIKind.HUD]: {
        allowUserClose: false,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    },
    [UIKind.Popup]: {
        allowUserClose: true,
        closeOnBackKey: true,
        closeOnEscapeKey: true,
        closeOnMaskTap: true
    },
    [UIKind.Overlay]: {
        allowUserClose: true,
        closeOnBackKey: true,
        closeOnEscapeKey: true,
        closeOnMaskTap: true
    },
    [UIKind.Toast]: {
        allowUserClose: false,
        closeOnBackKey: false,
        closeOnEscapeKey: false,
        closeOnMaskTap: false
    }
};
const DEFAULT_RUNTIME_FEATURES_BY_KIND = {
    [UIKind.Page]: {
        allowStack: false,
        keepAliveWhenCovered: false,
        consumeInput: true
    },
    [UIKind.HUD]: {
        persistent: true,
        allowStack: false,
        keepAliveWhenCovered: true,
        consumeInput: false
    },
    [UIKind.Popup]: {
        allowStack: true,
        consumeInput: true
    },
    [UIKind.Overlay]: {
        allowStack: true,
        consumeInput: true
    },
    [UIKind.Toast]: {
        allowStack: true,
        keepAliveWhenCovered: true,
        consumeInput: false
    }
};
const DEFAULT_NAVIGATION_POLICY_BY_KIND = {
    [UIKind.Page]: {
        intent: UINavigationIntent.Push,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    },
    [UIKind.HUD]: {
        intent: UINavigationIntent.Overlay,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    },
    [UIKind.Popup]: {
        intent: UINavigationIntent.Popup,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject,
        popupPriority: 0,
        popupQueue: true
    },
    [UIKind.Overlay]: {
        intent: UINavigationIntent.Overlay,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    },
    [UIKind.Toast]: {
        intent: UINavigationIntent.Toast,
        duplicatePolicy: UIDuplicateOpenPolicy.Reject
    }
};
/**
 * 根据显式层级或语义类型解析 UI 层级名称。
 * @param layer 显式配置的层级。
 * @param uiKind 语义化 UI 类型。
 * @returns 解析后的层级名称。
 */
function resolveUILayerName(layer, uiKind) {
    if (layer) {
        return layer;
    }
    if (!uiKind) {
        return undefined;
    }
    return UI_LAYER_BY_KIND[uiKind];
}
/**
 * 根据显式类型或目标层级解析语义化 UI 类型。
 * @param uiKind 显式配置的 UI 类型。
 * @param layer 目标层级。
 * @returns 解析后的语义化 UI 类型。
 */
function resolveUIKind(uiKind, layer) {
    if (uiKind) {
        return uiKind;
    }
    if (!layer) {
        return undefined;
    }
    return UI_KIND_BY_LAYER[layer];
}
/**
 * 获取层级对应的标准 UI 组名。
 * @param layer UI 层级。
 * @returns 对应 UI 组名；未知层级返回 `undefined`。
 */
function getUILayerGroupName(layer) {
    return layer ? UI_LAYER_GROUP_NAME_BY_LAYER[layer] : undefined;
}
/**
 * 从 UI 组名解析标准层级。
 * @param name UI 组名。
 * @returns 对应 UI 层级；非标准组名返回 `undefined`。
 */
function parseUILayerName(name) {
    switch (name) {
        case "Page":
            return UILayerName.Page;
        case "HUD":
            return UILayerName.HUD;
        case "Popup":
            return UILayerName.Popup;
        case "Overlay":
            return UILayerName.Overlay;
        case "Toast":
            return UILayerName.Toast;
        default:
            return undefined;
    }
}
/**
 * 克隆遮罩策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
function cloneUIMaskPolicy(policy) {
    return policy ? { ...policy } : undefined;
}
/**
 * 克隆模态策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
function cloneUIModalPolicy(policy) {
    return policy
        ? {
            ...policy,
            affectLayers: policy.affectLayers ? [...policy.affectLayers] : undefined
        }
        : undefined;
}
/**
 * 克隆关闭策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
function cloneUIClosePolicy(policy) {
    return policy ? { ...policy } : undefined;
}
/**
 * 克隆运行时特性开关。
 * @param features 源特性配置。
 * @returns 克隆后的特性配置；没有输入时返回 `undefined`。
 */
function cloneUIRuntimeFeatures(features) {
    return features ? { ...features } : undefined;
}
/**
 * 克隆导航策略。
 * @param policy 源策略。
 * @returns 克隆后的策略；没有输入时返回 `undefined`。
 */
function cloneUINavigationPolicy(policy) {
    return policy ? { ...policy } : undefined;
}
/**
 * 根据语义类型或层级获取默认遮罩策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认遮罩策略。
 */
function getDefaultUIMaskPolicy(uiKind, layer) {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIMaskPolicy(DEFAULT_MASK_POLICY_BY_KIND[resolved]) : undefined;
}
/**
 * 根据语义类型或层级获取默认模态策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认模态策略。
 */
function getDefaultUIModalPolicy(uiKind, layer) {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIModalPolicy(DEFAULT_MODAL_POLICY_BY_KIND[resolved]) : undefined;
}
/**
 * 根据语义类型或层级获取默认关闭策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认关闭策略。
 */
function getDefaultUIClosePolicy(uiKind, layer) {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIClosePolicy(DEFAULT_CLOSE_POLICY_BY_KIND[resolved]) : undefined;
}
/**
 * 根据语义类型或层级获取默认运行时特性开关。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认运行时特性开关。
 */
function getDefaultUIRuntimeFeatures(uiKind, layer) {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUIRuntimeFeatures(DEFAULT_RUNTIME_FEATURES_BY_KIND[resolved]) : undefined;
}
/**
 * 根据语义类型或层级获取默认导航策略。
 * @param uiKind 语义化 UI 类型。
 * @param layer 目标层级。
 * @returns 默认导航策略。
 */
function getDefaultUINavigationPolicy(uiKind, layer) {
    const resolved = resolveUIKind(uiKind, layer);
    return resolved ? cloneUINavigationPolicy(DEFAULT_NAVIGATION_POLICY_BY_KIND[resolved]) : undefined;
}
/**
 * 解析兼容旧同组覆盖逻辑的默认暂停标记。
 * @param showConfig 运行时 UI 配置。
 * @returns 解析后的暂停标记。
 */
function resolvePauseCoveredUICtrl(showConfig) {
    if (showConfig.pauseCovered != null) {
        return showConfig.pauseCovered;
    }
    return showConfig.modalPolicy?.pauseBelow ?? false;
}
/**
 * 将 UI 显示配置标准化为运行时可直接使用的配置。
 * @param showConfig 基础显示配置。
 * @param overrides 运行时覆盖配置。
 * @returns 标准化后的运行时配置。
 */
function normalizeUIShowConfig(showConfig, overrides) {
    const resolvedLayer = resolveUILayerName(overrides?.layer ?? showConfig.layer, showConfig.uiKind);
    const resolvedKind = resolveUIKind(showConfig.uiKind, resolvedLayer);
    if (!resolvedKind) {
        throw new Error("UIShowConfig.uiKind is required.");
    }
    const maskPolicy = mergeMaskPolicy(getDefaultUIMaskPolicy(resolvedKind, resolvedLayer), showConfig.maskPolicy, overrides?.maskPolicy);
    const modalPolicy = mergeModalPolicy(getDefaultUIModalPolicy(resolvedKind, resolvedLayer), showConfig.modalPolicy, overrides?.modalPolicy);
    const closePolicy = mergeClosePolicy(getDefaultUIClosePolicy(resolvedKind, resolvedLayer), showConfig.closePolicy, overrides?.closePolicy);
    const runtimeFeatures = mergeRuntimeFeatures(getDefaultUIRuntimeFeatures(resolvedKind, resolvedLayer), showConfig.runtimeFeatures, overrides?.runtimeFeatures);
    const navigationPolicy = mergeNavigationPolicy(getDefaultUINavigationPolicy(resolvedKind, resolvedLayer), showConfig.navigationPolicy, overrides?.navigationPolicy);
    const normalized = {
        bundleName: showConfig.bundleName,
        prefabPath: showConfig.prefabPath,
        uiKind: resolvedKind,
        layer: resolvedLayer,
        maskPolicy,
        modalPolicy,
        closePolicy,
        runtimeFeatures,
        navigationPolicy
    };
    normalized.pauseCovered = overrides?.pauseCovered
        ?? resolvePauseCoveredUICtrl({
            pauseCovered: showConfig.pauseCovered,
            modalPolicy
        });
    return normalized;
}
function mergeMaskPolicy(defaults, config, overrides) {
    const merged = {
        ...cloneUIMaskPolicy(defaults),
        ...cloneUIMaskPolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };
    return Object.keys(merged).length > 0 ? merged : undefined;
}
function mergeModalPolicy(defaults, config, overrides) {
    const merged = {
        ...cloneUIModalPolicy(defaults),
        ...cloneUIModalPolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };
    if (overrides?.affectLayers) {
        merged.affectLayers = [...overrides.affectLayers];
    }
    return Object.keys(merged).length > 0 ? merged : undefined;
}
function mergeClosePolicy(defaults, config, overrides) {
    const merged = {
        ...cloneUIClosePolicy(defaults),
        ...cloneUIClosePolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };
    return Object.keys(merged).length > 0 ? merged : undefined;
}
function mergeRuntimeFeatures(defaults, config, overrides) {
    const merged = {
        ...cloneUIRuntimeFeatures(defaults),
        ...cloneUIRuntimeFeatures(config),
        ...(overrides ? { ...overrides } : undefined)
    };
    return Object.keys(merged).length > 0 ? merged : undefined;
}
function mergeNavigationPolicy(defaults, config, overrides) {
    const merged = {
        ...cloneUINavigationPolicy(defaults),
        ...cloneUINavigationPolicy(config),
        ...(overrides ? { ...overrides } : undefined)
    };
    return Object.keys(merged).length > 0 ? merged : undefined;
}

class UICtrlInfo {
    _uiCtrl = null;
    _paused = false;
    _covered = false;
    /** @internal */
    _lastGroupDepth = Number.NaN;
    /** @internal */
    _lastDepthInGroup = -1;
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
        uiCtrlInfo._lastGroupDepth = Number.NaN;
        uiCtrlInfo._lastDepthInGroup = -1;
        return uiCtrlInfo;
    }
    clear() {
        this._uiCtrl = null;
        this._paused = false;
        this._covered = false;
        this._lastGroupDepth = Number.NaN;
        this._lastDepthInGroup = -1;
    }
}

class CloseUICtrlCompleteEventArgs extends FlFrameworkEventArgs {
    _serialId = 0;
    _uiCtrlAssetName = null;
    _uiGroup = null;
    _userData = null;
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
     * @returns 事件参数。
     */
    static create(serialId, uiCtrlAssetName, uiGroup, userData) {
        const args = ReferencePool.acquire(CloseUICtrlCompleteEventArgs);
        args._serialId = serialId;
        args._uiCtrlAssetName = uiCtrlAssetName;
        args._uiGroup = uiGroup;
        args._userData = userData ?? null;
        return args;
    }
    clear() {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroup = null;
        this._userData = null;
    }
}

class OpenUICtrlDependencyAssetEventArgs extends FlFrameworkEventArgs {
    _serialId = 0;
    _uiCtrlAssetName = null;
    _uiGroupName = null;
    _pauseCoverdUiCtrl = false;
    _dependencyAssetName = null;
    _loadedCount = 0;
    _totalCount = 0;
    _userData = null;
    constructor() {
        super();
        this.clear();
    }
    /**
     * 获取序列ID。
     * @returns 返回序列ID。
     */
    get serialId() {
        return this._serialId;
    }
    /**
     * 获取UI控件资源名称。
     * @returns 返回UI控件资源名称。
     */
    get uiCtrlAssetName() {
        return this._uiCtrlAssetName;
    }
    /**
     * 获取UI组名称。
     * @returns 返回UI组名称。
     */
    get uiGroupName() {
        return this._uiGroupName;
    }
    /**
     * 获取是否暂停覆盖的UI控件。
     * @returns 返回是否暂停覆盖的UI控件。
     */
    get pauseCoverdUiCtrl() {
        return this._pauseCoverdUiCtrl;
    }
    /**
     * 获取依赖资源名称。
     * @returns 返回依赖资源名称。
     */
    get dependencyAssetName() {
        return this._dependencyAssetName;
    }
    /**
     * 获取已加载的资源数量。
     * @returns 返回已加载的资源数量。
     */
    get loadedCount() {
        return this._loadedCount;
    }
    /**
     * 获取总资源数量。
     * @returns 返回总资源数量。
     */
    get totalCount() {
        return this._totalCount;
    }
    /**
     * 获取用户自定义数据。
     * @returns 返回用户自定义数据。
     */
    get userData() {
        return this._userData;
    }
    /**
     * 创建打开界面时加载依赖资源事件。
     * @param serialId 序列ID。
     * @param uiCtrlAssetName UI控件资源名称。
     * @param uiGroupName UI组名称。
     * @param pauseCoverdUiCtrl 是否暂停覆盖的UI控件。
     * @param dependencyAssetName 依赖资源名称。
     * @param loadedCount 已加载的资源数量。
     * @param totalCount 总资源数量。
     * @param userData 用户自定义数据。
     * @returns 返回一个初始化后的 `OpenUICtrlDependencyAssetEventArgs` 实例。
     */
    static create(serialId, uiCtrlAssetName, uiGroupName, pauseCoverdUiCtrl, dependencyAssetName, loadedCount, totalCount, userData) {
        const evt = ReferencePool.acquire(OpenUICtrlDependencyAssetEventArgs);
        evt._serialId = serialId;
        evt._uiCtrlAssetName = uiCtrlAssetName;
        evt._uiGroupName = uiGroupName;
        evt._pauseCoverdUiCtrl = pauseCoverdUiCtrl;
        evt._dependencyAssetName = dependencyAssetName;
        evt._loadedCount = loadedCount;
        evt._totalCount = totalCount;
        evt._userData = userData ?? null;
        return evt;
    }
    clear() {
        this._serialId = 0;
        this._uiCtrlAssetName = null;
        this._uiGroupName = null;
        this._pauseCoverdUiCtrl = false;
        this._dependencyAssetName = null;
        this._loadedCount = 0;
        this._totalCount = 0;
        this._userData = null;
    }
}

class OpenUICtrlFailureEventArgs extends FlFrameworkEventArgs {
    _serialId = 0;
    _uiCtrlAssetName = "";
    _uiGroupName = "";
    _pauseCoveredUICtrl = false;
    _errorMsg = "";
    _userData = null;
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
     * @param serialId 界面序列ID。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroupName 界面组名称。
     * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
     * @param errorMsg 错误信息。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
     */
    static create(serialId, uiCtrlAssetName, uiGroupName, pauseCoveredUICtrl, errorMsg, userData) {
        const eventArgs = ReferencePool.acquire(OpenUICtrlFailureEventArgs);
        eventArgs._serialId = serialId;
        eventArgs._uiCtrlAssetName = uiCtrlAssetName;
        eventArgs._uiGroupName = uiGroupName;
        eventArgs._pauseCoveredUICtrl = pauseCoveredUICtrl;
        eventArgs._errorMsg = errorMsg;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }
}

class OpenUICtrlSuccessEventArgs extends FlFrameworkEventArgs {
    _uiCtrl = null;
    _duration = 0;
    _userData = null;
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
     * @param uiCtrl 要打开的界面。
     * @param duration 打开界面耗时。
     * @param userData 用户自定义数据。
     * @returns 返回事件。
     */
    static create(uiCtrl, duration, userData) {
        const eventArgs = ReferencePool.acquire(OpenUICtrlSuccessEventArgs);
        eventArgs._uiCtrl = uiCtrl;
        eventArgs._duration = duration;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }
    clear() {
        this._uiCtrl = null;
        this._duration = 0;
        this._userData = null;
    }
}

class OpenUICtrlUpdateEventArgs extends FlFrameworkEventArgs {
    _serialId = 0;
    _uiCtrlAssetName = null;
    _uiGroupName = null;
    _pauseCoveredUICtrl = false;
    _progress = 0;
    _userData = null;
    constructor() {
        super();
        this.clear();
    }
    /**
     * 获取界面组序列号。
     * @returns 返回界面组序列号。
     */
    get serialId() {
        return this._serialId;
    }
    /**
     * 获取界面资源名称。
     * @returns 返回界面资源名称。
     */
    get uiCtrlAssetName() {
        return this._uiCtrlAssetName;
    }
    /**
     * 获取界面组名称。
     * @returns 返回界面组名称。
     */
    get uiGroupName() {
        return this._uiGroupName;
    }
    /**
     * 获取是否暂停被覆盖的界面。
     * @returns 返回是否暂停被覆盖的界面。
     */
    get pauseCoveredUICtrl() {
        return this._pauseCoveredUICtrl;
    }
    /**
     * 获取进度。
     * @returns 返回进度。
     */
    get progress() {
        return this._progress;
    }
    /**
     * 获取用户自定义数据。
     * @returns 返回用户自定义数据。
     */
    get userData() {
        return this._userData;
    }
    /**
     * 创建事件参数。
     * @param serialId 界面组序列号。
     * @param uiCtrlAssetName 界面资源名称。
     * @param uiGroupName 界面组名称。
     * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
     * @param progress 进度。
     * @param userData 用户自定义数据。
     * @returns 返回事件参数。
     */
    static create(serialId, uiCtrlAssetName, uiGroupName, pauseCoveredUICtrl, progress, userData) {
        const eventArgs = ReferencePool.acquire(OpenUICtrlUpdateEventArgs);
        eventArgs._serialId = serialId;
        eventArgs._uiCtrlAssetName = uiCtrlAssetName;
        eventArgs._uiGroupName = uiGroupName;
        eventArgs._pauseCoveredUICtrl = pauseCoveredUICtrl;
        eventArgs._progress = progress;
        eventArgs._userData = userData ?? null;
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
    _uiid = 0;
    _sourceUIID = 0;
    _loadSerialId = 0;
    _uiGroup = null;
    _pauseCoveredUICtrl = false;
    _userData = null;
    _showConfig = null;
    constructor() {
        this.clear();
    }
    get UIID() {
        return this._uiid;
    }
    get sourceUIID() {
        return this._sourceUIID || this._uiid;
    }
    get loadSerialId() {
        return this._loadSerialId;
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
    static create(serialId, uiGroup, pauseCoveredUICtrl, userData, showConfig, sourceUIID, loadSerialId = 0) {
        let openUICtrlInfo = ReferencePool.acquire(OpenUICtrlInfo);
        openUICtrlInfo._uiid = serialId;
        openUICtrlInfo._sourceUIID = sourceUIID ?? serialId;
        openUICtrlInfo._loadSerialId = loadSerialId;
        openUICtrlInfo._uiGroup = uiGroup;
        openUICtrlInfo._pauseCoveredUICtrl = pauseCoveredUICtrl;
        openUICtrlInfo._userData = userData ?? null;
        openUICtrlInfo._showConfig = showConfig ?? null;
        return openUICtrlInfo;
    }
    clear() {
        this._uiid = 0;
        this._sourceUIID = 0;
        this._loadSerialId = 0;
        this._uiGroup = null;
        this._pauseCoveredUICtrl = false;
        this._userData = null;
        this._showConfig = null;
    }
}

class UICtrlInstanceObject extends FLObjectBase {
    _uiCtrlAsset = null;
    _uiCtrlHelper = null;
    _instanceScope = null;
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
    _ctrlNodeByCtrlMap;
    _ctrlNodeByIdMap;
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
        this._ctrlNodeByCtrlMap = new Map();
        this._ctrlNodeByIdMap = new Map();
        this._cacheNode = null;
        this._uiGroupHelper.setDepth(this._depth);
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
        return this._uiCtrlInfoList.first?.value?.uiCtrl ?? null;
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
        if (!uiCtrl && typeof uiCtrl !== "number") {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            if (!uiCtrl) {
                throw new FlFrameworkException("UI ctrl asset name is invalid.");
            }
            return this._ctrlNodeByIdMap.has(uiCtrl);
        }
        else if (typeof uiCtrl === "string") {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return true;
                }
            }
        }
        else {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl instanceof uiCtrl) {
                    return true;
                }
            }
        }
        return false;
    }
    getUICtrl(uiCtrl) {
        if (!uiCtrl && typeof uiCtrl !== "number") {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        if (typeof uiCtrl === "number") {
            if (!uiCtrl) {
                throw new FlFrameworkException("UI ctrl asset name is invalid.");
            }
            return this._ctrlNodeByIdMap.get(uiCtrl)?.value.uiCtrl ?? null;
        }
        else if (typeof uiCtrl === "string") {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    return current.value.uiCtrl;
                }
            }
        }
        else {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl instanceof uiCtrl) {
                    return current.value.uiCtrl;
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
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                    outList.push(current.value.uiCtrl);
                }
            }
        }
        else {
            for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
                if (current.value.uiCtrl instanceof uiCtrl) {
                    outList.push(current.value.uiCtrl);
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
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            outList.push(current.value.uiCtrl);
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
        const info = UICtrlInfo.create(uiCtrl);
        const node = this._uiCtrlInfoList.addFirst(info);
        this._ctrlNodeByCtrlMap.set(uiCtrl, node);
        this._ctrlNodeByIdMap.set(uiCtrl.UIID, node);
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
        const node = this._ctrlNodeByCtrlMap.get(uiCtrl);
        if (!node) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        const uiCtrlInfo = node.value;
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
        this._ctrlNodeByCtrlMap.delete(uiCtrl);
        if (this._ctrlNodeByIdMap.get(uiCtrl.UIID) === node) {
            this._ctrlNodeByIdMap.delete(uiCtrl.UIID);
        }
        if (!this._uiCtrlInfoList.remove(node)) {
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
        const node = this._ctrlNodeByCtrlMap.get(uiCtrl);
        if (!node) {
            throw new FlFrameworkException(`Can not find UI ctrl info for serial id ${uiCtrl.UIID}, UI ctrl asset name is ${uiCtrl.uiCtrlAssetName}.`);
        }
        if (this._uiCtrlInfoList.first === node) {
            return;
        }
        const uiCtrlInfo = node.value;
        if (this._cacheNode && this._cacheNode.value === uiCtrlInfo) {
            this._cacheNode = this._cacheNode.next;
        }
        this._uiCtrlInfoList.remove(node);
        const newNode = this._uiCtrlInfoList.addFirst(uiCtrlInfo);
        this._ctrlNodeByCtrlMap.set(uiCtrl, newNode);
        this._ctrlNodeByIdMap.set(uiCtrl.UIID, newNode);
    }
    /**
     * @description: 刷新界面组。
     * @return {void}
    */
    refresh() {
        let bottomCursor = this._uiCtrlInfoList.last;
        let ascendingDepth = 1;
        const groupDepth = this.depth;
        while (bottomCursor && bottomCursor.value) {
            const info = bottomCursor.value;
            const nextTowardTop = bottomCursor.prev;
            const depthInGroup = ascendingDepth++;
            if (info._lastGroupDepth !== groupDepth || info._lastDepthInGroup !== depthInGroup) {
                info._lastGroupDepth = groupDepth;
                info._lastDepthInGroup = depthInGroup;
                info.uiCtrl.onDepthChanged(groupDepth, depthInGroup);
            }
            bottomCursor = nextTowardTop;
        }
        let current = this._uiCtrlInfoList.first;
        let pause = this._pause;
        let cover = false;
        while (current && current.value) {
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
                const ctrlWithAlias = current.value.uiCtrl;
                if (ctrlWithAlias.pauseCoveredUICtrl ?? current.value.uiCtrl.pauseCoverdUICtrl) {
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
            current = current.next;
        }
    }
    internalGetUICtrls(uiCtrl, outList) {
        outList = outList || [];
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            if (current.value.uiCtrl.uiCtrlAssetName === uiCtrl) {
                outList.push(current.value.uiCtrl);
            }
        }
        return outList;
    }
    internalGetAllUICtrls(outList) {
        outList = outList || [];
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            outList.push(current.value.uiCtrl);
        }
        return outList;
    }
    /** @internal */
    internalSomeUICtrl(predicate) {
        for (let current = this._uiCtrlInfoList.first; current != null; current = current.next) {
            if (predicate(current.value.uiCtrl)) {
                return true;
            }
        }
        return false;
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
        return this._ctrlNodeByCtrlMap.get(uiCtrl)?.value ?? null;
    }
}

/**
 * 基于已计算的模态层级状态协调运行时 freeze 会话。
 * 该类只依赖框架抽象，不直接触碰引擎对象。
 */
class UIFreezeCoordinator {
    _activeSessionMap;
    _lifecycle;
    _operationVersionMap;
    _globalEpoch = 0;
    constructor(lifecycle) {
        this._activeSessionMap = new Map();
        this._lifecycle = lifecycle ?? null;
        this._operationVersionMap = new WeakMap();
    }
    /**
     * 对齐当前存活 UI 控制器期望的 freeze 状态。
     * @param uiCtrls 已加载的 UI 控制器。
     * @param layerStateMap 当前模态层级状态。
     * @param resolveShowConfig 运行时显示配置解析器。
     * @param backend 当前注入的 freeze 后端。
     */
    reconcile(uiCtrls, layerStateMap, resolveShowConfig, backend) {
        if (!backend && this._activeSessionMap.size === 0) {
            return;
        }
        const aliveUICtrlSet = new Set();
        const desiredRequestMap = new Map();
        for (const uiCtrl of uiCtrls) {
            aliveUICtrlSet.add(uiCtrl);
            const request = this.buildRequest(uiCtrl, layerStateMap, resolveShowConfig);
            if (request) {
                desiredRequestMap.set(uiCtrl, request);
            }
        }
        if (!backend) {
            this.releaseStaleSessions(aliveUICtrlSet, desiredRequestMap, null);
            return;
        }
        for (const [uiCtrl, request] of desiredRequestMap) {
            this.ensureSession(uiCtrl, request, backend);
        }
        this.releaseStaleSessions(aliveUICtrlSet, desiredRequestMap, backend);
    }
    /**
     * 释放指定 UI 控制器关联的 freeze 会话。
     * @param uiCtrl 目标 UI 控制器。
     */
    releaseForUICtrl(uiCtrl) {
        if (!uiCtrl) {
            return;
        }
        this.bumpOperationVersion(uiCtrl);
        const record = this._activeSessionMap.get(uiCtrl);
        if (!record) {
            return;
        }
        this._activeSessionMap.delete(uiCtrl);
        this.releaseSessionRecord(record);
    }
    /**
     * 释放全部托管的 freeze 会话，并使待完成操作失效。
     */
    releaseAll() {
        const records = [...this._activeSessionMap.values()];
        this._activeSessionMap.clear();
        this._globalEpoch += 1;
        this._operationVersionMap = new WeakMap();
        for (const record of records) {
            this.releaseSessionRecord(record);
        }
    }
    buildRequest(uiCtrl, layerStateMap, resolveShowConfig) {
        if (!uiCtrl?.uiGroup || uiCtrl.uiGroup.currentUICtrl !== uiCtrl) {
            return null;
        }
        const showConfig = resolveShowConfig(uiCtrl);
        const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiCtrl.uiGroup?.name);
        if (!layer) {
            return null;
        }
        const layerState = layerStateMap.get(layer);
        if (!layerState?.isCoveredByModal || !layerState.isFreezeRequestedByModal) {
            return null;
        }
        const sourceLayers = [...layerState.freezeSources];
        if (sourceLayers.length <= 0) {
            return null;
        }
        const targetLayerName = getUILayerGroupName(layer) ?? String(layer);
        const sourceLayerNames = sourceLayers
            .map((sourceLayer) => getUILayerGroupName(sourceLayer) ?? String(sourceLayer))
            .join("|");
        return {
            sessionKey: `${uiCtrl.UIID}:${targetLayerName}:${sourceLayerNames}`,
            uiCtrl,
            targetLayer: layer,
            sourceLayers,
            modalState: layerState
        };
    }
    ensureSession(uiCtrl, request, backend) {
        const activeRecord = this._activeSessionMap.get(uiCtrl);
        if (activeRecord && activeRecord.backend === backend && activeRecord.requestKey === request.sessionKey) {
            return;
        }
        if (activeRecord) {
            this._activeSessionMap.delete(uiCtrl);
            this.releaseSessionRecord(activeRecord);
        }
        const capability = this.tryGetCapability(backend, request);
        if (!capability?.supported || capability.mode === "none") {
            return;
        }
        const operationEpoch = this._globalEpoch;
        const operationVersion = this.bumpOperationVersion(uiCtrl);
        let created = null;
        try {
            created = backend.createSession(request);
        }
        catch {
            return;
        }
        if (!created) {
            return;
        }
        if (this.isPromiseLike(created)) {
            void created.then((session) => {
                if (!session) {
                    return;
                }
                if (this._globalEpoch !== operationEpoch || this.getOperationVersion(uiCtrl) !== operationVersion) {
                    this.tryReleaseLooseSession(backend, session);
                    return;
                }
                this._activeSessionMap.set(uiCtrl, {
                    uiCtrl,
                    backend,
                    requestKey: request.sessionKey,
                    session
                });
                this._lifecycle?.onSessionActivated?.(uiCtrl, session);
            }).catch(() => {
            });
            return;
        }
        this._activeSessionMap.set(uiCtrl, {
            uiCtrl,
            backend,
            requestKey: request.sessionKey,
            session: created
        });
        this._lifecycle?.onSessionActivated?.(uiCtrl, created);
    }
    releaseStaleSessions(aliveUICtrlSet, desiredRequestMap, backend) {
        for (const [uiCtrl, record] of [...this._activeSessionMap]) {
            const desiredRequest = desiredRequestMap.get(uiCtrl);
            const shouldKeep = aliveUICtrlSet.has(uiCtrl)
                && backend != null
                && record.backend === backend
                && desiredRequest?.sessionKey === record.requestKey;
            if (shouldKeep) {
                continue;
            }
            this._activeSessionMap.delete(uiCtrl);
            this.releaseSessionRecord(record);
        }
    }
    tryGetCapability(backend, request) {
        try {
            return backend.getCapability(request);
        }
        catch {
            return null;
        }
    }
    releaseSessionRecord(record) {
        try {
            this._lifecycle?.onSessionReleased?.(record.uiCtrl, record.session);
            const released = record.backend.releaseSession(record.session);
            if (this.isPromiseLike(released)) {
                void released.catch(() => {
                });
            }
        }
        catch {
        }
    }
    tryReleaseLooseSession(backend, session) {
        try {
            const released = backend.releaseSession(session);
            if (this.isPromiseLike(released)) {
                void released.catch(() => {
                });
            }
        }
        catch {
        }
    }
    bumpOperationVersion(uiCtrl) {
        const nextVersion = (this._operationVersionMap.get(uiCtrl) ?? 0) + 1;
        this._operationVersionMap.set(uiCtrl, nextVersion);
        return nextVersion;
    }
    getOperationVersion(uiCtrl) {
        return this._operationVersionMap.get(uiCtrl) ?? 0;
    }
    tryParseLayerName(groupName) {
        return parseUILayerName(groupName);
    }
    isPromiseLike(value) {
        return typeof value?.then === "function";
    }
}

/**
 * 计算当前已打开 UI 分组产生的跨层级模态影响。
 */
class UIModalCoordinator {
    /**
     * 根据当前 UI 分组构建模态层级状态。
     * @param uiGroups 当前 UI 分组。
     * @param resolveShowConfig 控制器运行时显示配置解析器。
     * @returns 计算后的层级状态映射。
     */
    buildLayerState(uiGroups, resolveShowConfig) {
        const activeCtrlsByLayer = this.collectLayerCtrls(uiGroups, resolveShowConfig);
        const layerStateMap = new Map();
        for (let index = UI_LAYER_ORDER.length - 1; index >= 0; index--) {
            const sourceLayer = UI_LAYER_ORDER[index];
            const sourceCtrls = activeCtrlsByLayer.get(sourceLayer);
            if (!sourceCtrls || sourceCtrls.length <= 0) {
                continue;
            }
            for (const sourceCtrl of sourceCtrls) {
                const showConfig = resolveShowConfig(sourceCtrl);
                const modalPolicy = showConfig?.modalPolicy;
                if (!modalPolicy?.enabled) {
                    continue;
                }
                const affectLayers = (modalPolicy.affectLayers ?? [])
                    .filter((targetLayer) => this.getLayerOrder(targetLayer) < index);
                for (const targetLayer of affectLayers) {
                    const state = layerStateMap.get(targetLayer) ?? {
                        layer: targetLayer,
                        modalSources: [],
                        isCoveredByModal: false,
                        isPausedByModal: false,
                        isHeavyEffectsSuspended: false,
                        isFreezeRequestedByModal: false,
                        freezeSources: []
                    };
                    state.isCoveredByModal = true;
                    state.isPausedByModal = state.isPausedByModal || Boolean(modalPolicy.pauseBelow);
                    state.isHeavyEffectsSuspended = state.isHeavyEffectsSuspended || Boolean(modalPolicy.suspendHeavyEffectsBelow);
                    state.isFreezeRequestedByModal = state.isFreezeRequestedByModal || Boolean(modalPolicy.freezeBelow);
                    if (!state.modalSources.includes(sourceLayer)) {
                        state.modalSources.push(sourceLayer);
                    }
                    if (modalPolicy.freezeBelow && !state.freezeSources.includes(sourceLayer)) {
                        state.freezeSources.push(sourceLayer);
                    }
                    layerStateMap.set(targetLayer, state);
                }
            }
        }
        return layerStateMap;
    }
    collectLayerCtrls(uiGroups, resolveShowConfig) {
        const ctrlsByLayer = new Map();
        for (const uiGroup of uiGroups) {
            const groupCtrls = uiGroup.getAllUICtrls();
            for (const ctrl of groupCtrls) {
                if (!ctrl) {
                    continue;
                }
                const showConfig = resolveShowConfig(ctrl);
                const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup.name);
                if (!layer) {
                    continue;
                }
                let list = ctrlsByLayer.get(layer);
                if (!list) {
                    list = [];
                    ctrlsByLayer.set(layer, list);
                }
                list.push(ctrl);
            }
        }
        return ctrlsByLayer;
    }
    tryParseLayerName(groupName) {
        return parseUILayerName(groupName);
    }
    getLayerOrder(layer) {
        return UI_LAYER_ORDER.indexOf(layer);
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
    _uiGroupList;
    _loadedUICtrlByIdMap;
    _uiCtrlBeingLoadedMap;
    _uiCtrlToReleaseOnLoadMap;
    _uiCtrlLoadingSerialMap;
    _uiCtrlLoadingLayerMap;
    _uiCtrlSessionScopeMap;
    _uiCtrlRuntimeConfigMap;
    _uiCtrlSourceUIIDMap;
    _uiCtrlLoadingSourceMap;
    _uiCtrlLoadingPromiseMap;
    _uiCtrlLoadingListenersMap;
    _uiCtrlPendingPopupQueueMap;
    _uiCtrlAppliedModalStateMap;
    _uiNavigationEntryMap;
    _modalPauseBaselineMap;
    _popupQueue;
    _recycleQueue;
    _freezeCoordinator;
    _modalCoordinator;
    _objectPoolManager;
    _assetManager;
    _uiFreezeBackend;
    _instancePool;
    _uiCtrlHelper;
    _isShutdown;
    _nextLoadSerialId;
    _nextNavigationOpenOrder;
    _nextStackedRuntimeUIID;
    _nextPopupQueueId;
    _isProcessingPopupQueue;
    _isInterruptingPopup;
    _openUICtrlSuccessEventHandler;
    _openUICtrlFailureEventHandler;
    _openUICtrlUpdateEventHandler;
    _openUICtrlDependencyAssetEventHandler;
    _closeUICtrlCompleteEventHandler;
    constructor() {
        super();
        this.priority = 10;
        this._uiGroupMap = new Map();
        this._uiGroupList = [];
        this._loadedUICtrlByIdMap = new Map();
        this._uiCtrlBeingLoadedMap = new Map();
        this._uiCtrlToReleaseOnLoadMap = new Map();
        this._uiCtrlLoadingSerialMap = new Map();
        this._uiCtrlLoadingLayerMap = new Map();
        this._uiCtrlSessionScopeMap = new Map();
        this._uiCtrlRuntimeConfigMap = new Map();
        this._uiCtrlSourceUIIDMap = new Map();
        this._uiCtrlLoadingSourceMap = new Map();
        this._uiCtrlLoadingPromiseMap = new Map();
        this._uiCtrlLoadingListenersMap = new Map();
        this._uiCtrlPendingPopupQueueMap = new Map();
        this._uiCtrlAppliedModalStateMap = new Map();
        this._uiNavigationEntryMap = new Map();
        this._modalPauseBaselineMap = new Map();
        this._popupQueue = [];
        this._recycleQueue = new Queue();
        this._freezeCoordinator = new UIFreezeCoordinator({
            onSessionActivated: (uiCtrl, session) => {
                this.notifyFreezeSessionStarted(uiCtrl, session);
            },
            onSessionReleased: (uiCtrl, session) => {
                this.notifyFreezeSessionEnded(uiCtrl, session);
            }
        });
        this._modalCoordinator = new UIModalCoordinator();
        this._objectPoolManager = null;
        this._assetManager = null;
        this._uiFreezeBackend = null;
        this._uiCtrlHelper = null;
        this._instancePool = null;
        this._isShutdown = false;
        this._nextLoadSerialId = 1;
        this._nextNavigationOpenOrder = 1;
        this._nextStackedRuntimeUIID = -1;
        this._nextPopupQueueId = 1;
        this._isProcessingPopupQueue = false;
        this._isInterruptingPopup = false;
        this._openUICtrlSuccessEventHandler = new FCEventHandler();
        this._openUICtrlFailureEventHandler = new FCEventHandler();
        this._openUICtrlUpdateEventHandler = new FCEventHandler();
        this._openUICtrlDependencyAssetEventHandler = new FCEventHandler();
        this._closeUICtrlCompleteEventHandler = new FCEventHandler();
    }
    get diagnosticModuleId() {
        return "ui";
    }
    init() {
        this._isShutdown = false;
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
            return this._openUICtrlSuccessEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlSuccessEventHandler.unsubscribe(value);
        }
    };
    openUICtrlFail = {
        add: (value) => {
            return this._openUICtrlFailureEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlFailureEventHandler.unsubscribe(value);
        }
    };
    openUICtrlUpdate = {
        add: (value) => {
            return this._openUICtrlUpdateEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlUpdateEventHandler.unsubscribe(value);
        }
    };
    closeUICtrlComplete = {
        add: (value) => {
            return this._closeUICtrlCompleteEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._closeUICtrlCompleteEventHandler.unsubscribe(value);
        }
    };
    openUICtrlDependencyAsset = {
        add: (value) => {
            return this._openUICtrlDependencyAssetEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._openUICtrlDependencyAssetEventHandler.unsubscribe(value);
        }
    };
    /**
     * 更新 UI 模块状态。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSec 真实流逝时间，单位秒。
    */
    update(elapseSeconds, realElapseSec) {
        this.drainRecycleQueue();
        if (this._popupQueue.length > 0) {
            this.dropExpiredPopupQueueEntries();
            this.processPopupQueue();
        }
        const groups = this._uiGroupList;
        for (let i = 0; i < groups.length; i++) {
            groups[i].update(elapseSeconds, realElapseSec);
        }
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
            this._freezeCoordinator.releaseAll();
            this.restoreModalPausedGroups();
            this._openUICtrlSuccessEventHandler.clear();
            this._openUICtrlFailureEventHandler.clear();
            this._openUICtrlUpdateEventHandler.clear();
            this._openUICtrlDependencyAssetEventHandler.clear();
            this._closeUICtrlCompleteEventHandler.clear();
            this._uiGroupMap.clear();
            this._uiGroupList.length = 0;
            this._loadedUICtrlByIdMap.clear();
            this._uiCtrlBeingLoadedMap.clear();
            this._uiCtrlToReleaseOnLoadMap.clear();
            this._uiCtrlLoadingSerialMap.clear();
            this._uiCtrlLoadingLayerMap.clear();
            this._uiCtrlSessionScopeMap.clear();
            this._uiCtrlRuntimeConfigMap.clear();
            this._uiCtrlSourceUIIDMap.clear();
            this._uiCtrlLoadingSourceMap.clear();
            this.rejectAndClearLoadingListeners("UIModule destroyed while UI was loading.");
            this._uiCtrlLoadingPromiseMap.clear();
            this._uiCtrlPendingPopupQueueMap.clear();
            this._uiCtrlAppliedModalStateMap.clear();
            this._uiNavigationEntryMap.clear();
            this._uiFreezeBackend = null;
            this._modalPauseBaselineMap.clear();
            this.rejectAndClearPopupQueue("ui.module.destroy");
            this._recycleQueue.clear();
            this._nextLoadSerialId = 1;
            this._nextNavigationOpenOrder = 1;
            this._nextStackedRuntimeUIID = -1;
            this._nextPopupQueueId = 1;
            this._isProcessingPopupQueue = false;
            this._isInterruptingPopup = false;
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
        this._instancePool = this._objectPoolManager.hasObjectPool(UICtrlInstanceObject, "UI Instance Pool")
            ? this._objectPoolManager.getObjectPool(UICtrlInstanceObject, "UI Instance Pool")
            : this._objectPoolManager.createSingleSpawnObjectPool(UICtrlInstanceObject, "UI Instance Pool");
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
     * 设置 UI freeze 后端。
     * @param backend freeze 后端实例，传入 `null` 表示禁用该能力。
     */
    setFreezeBackend(backend) {
        if (this._uiFreezeBackend === backend) {
            return;
        }
        this._freezeCoordinator.releaseAll();
        this._uiFreezeBackend = backend ?? null;
        if (this._uiGroupMap.size > 0) {
            this.refreshModalState();
        }
    }
    /**
     * 获取当前 UI freeze 后端。
     * @returns 已注入的 freeze 后端。
     */
    getFreezeBackend() {
        return this._uiFreezeBackend;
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
        return this._uiGroupMap.get(uiGroupName) ?? null;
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
        const createdGroup = new UIGroup(uiGroupName, uiGroupDepth, uiGroupHelper);
        this._uiGroupMap.set(uiGroupName, createdGroup);
        this._uiGroupList.push(createdGroup);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceUIEvent("ui.group.added", {
                depth: uiGroupDepth,
                groupName: uiGroupName
            });
        }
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
        for (let i = 0; i < this._uiGroupList.length; i++) {
            outList.push(this._uiGroupList[i]);
        }
        return outList;
    }
    hasUICtrl(UIID) {
        if (typeof UIID === "number") {
            if (!UIID) {
                if (this._uiGroupList.length > 0) {
                    throw new FlFrameworkException("UI ctrl asset name is invalid.");
                }
                return false;
            }
            return this._loadedUICtrlByIdMap.has(UIID);
        }
        if (!UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (let i = 0; i < this._uiGroupList.length; i++) {
            if (this._uiGroupList[i].hasUICtrl(UIID)) {
                return true;
            }
        }
        return false;
    }
    getUICtrl(UIID) {
        if (typeof UIID === "number") {
            if (!UIID) {
                if (this._uiGroupList.length > 0) {
                    throw new FlFrameworkException("UI ctrl asset name is invalid.");
                }
                return null;
            }
            return this._loadedUICtrlByIdMap.get(UIID) ?? null;
        }
        if (!UIID) {
            throw new FlFrameworkException("uiCtrlAssetName is invalid.");
        }
        for (let i = 0; i < this._uiGroupList.length; i++) {
            const uiCtrl = this._uiGroupList[i].getUICtrl(UIID);
            if (uiCtrl) {
                return uiCtrl;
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
        outList.length = 0;
        for (let i = 0; i < this._uiGroupList.length; i++) {
            this._uiGroupList[i].getUICtrls(uiCtrlAssetName, outList);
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
        for (let i = 0; i < this._uiGroupList.length; i++) {
            this._uiGroupList[i].internalGetAllUICtrls(outList);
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
    dumpDiagnosticsSnapshot() {
        const groups = [];
        const loadedUICtrls = [];
        const navigationEntries = [];
        const popupQueueEntries = this.createDiagnosticsPopupQueueEntries();
        for (const uiGroup of this._uiGroupMap.values()) {
            const currentUICtrl = uiGroup.currentUICtrl;
            groups.push({
                currentAssetName: currentUICtrl?.uiCtrlAssetName ?? null,
                currentUIId: currentUICtrl?.UIID ?? null,
                depth: uiGroup.depth,
                name: uiGroup.name,
                pause: uiGroup.pause,
                uiCtrlCount: uiGroup.uiCtrlCount
            });
            for (const uiCtrl of uiGroup.internalGetAllUICtrls()) {
                const uiCtrlInfo = uiGroup.getUICtrlInfo(uiCtrl);
                const modalState = this._uiCtrlAppliedModalStateMap.get(uiCtrl);
                const navigationEntry = this.createDiagnosticsNavigationEntry(uiCtrl, uiGroup, uiCtrl.depthInGroup);
                loadedUICtrls.push({
                    assetName: uiCtrl.uiCtrlAssetName,
                    covered: uiCtrlInfo?.covered ?? false,
                    coveredByModal: modalState?.coveredByModal ?? false,
                    depthInGroup: uiCtrl.depthInGroup,
                    groupName: uiGroup.name,
                    heavyEffectsSuspended: modalState?.heavyEffectsSuspended ?? false,
                    pauseCoveredUICtrl: uiCtrl.pauseCoveredUICtrl ?? uiCtrl.pauseCoverdUICtrl,
                    paused: uiCtrlInfo?.paused ?? false,
                    sourceUIId: this.resolveSourceUIID(uiCtrl),
                    uiId: uiCtrl.UIID
                });
                navigationEntries.push(navigationEntry);
            }
        }
        groups.sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
        loadedUICtrls.sort((a, b) => a.groupName.localeCompare(b.groupName) || b.depthInGroup - a.depthInGroup || a.uiId - b.uiId);
        navigationEntries.sort((a, b) => this.compareDiagnosticsNavigationEntries(a, b));
        return {
            freezeBackendReady: this._uiFreezeBackend != null,
            groups,
            hudStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.HUD || entry.layer === UILayerName.HUD),
            loadedUICtrlCount: loadedUICtrls.length,
            loadedUICtrls,
            loadingUICtrlCount: this._uiCtrlBeingLoadedMap.size,
            loadingUIIds: Array.from(this._uiCtrlBeingLoadedMap.keys()).sort((a, b) => a - b),
            navigationStack: navigationEntries,
            overlayStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Overlay || entry.layer === UILayerName.Overlay),
            pageStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Page || entry.layer === UILayerName.Page),
            popupQueue: popupQueueEntries,
            popupStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Popup || entry.layer === UILayerName.Popup),
            releaseOnLoadUICtrlCount: this._uiCtrlToReleaseOnLoadMap.size,
            releaseOnLoadUIIds: Array.from(this._uiCtrlToReleaseOnLoadMap.values()).sort((a, b) => a - b),
            toastStack: navigationEntries.filter((entry) => entry.uiKind === UIKind.Toast || entry.layer === UILayerName.Toast),
            uiGroupCount: this._uiGroupMap.size
        };
    }
    findTopmostUserClosableUICtrl(trigger) {
        const candidates = this.getAllLoadedUICtrls()
            .filter((uiCtrl) => this.isUserCloseAllowed(uiCtrl, trigger))
            .sort((a, b) => this.compareTopmostUICtrl(a, b));
        return candidates[0] ?? null;
    }
    closeTopmostUserClosableUICtrl(trigger, userData) {
        const uiCtrl = this.findTopmostUserClosableUICtrl(trigger);
        if (!uiCtrl) {
            return false;
        }
        this.closeUICtrl(uiCtrl, userData);
        return true;
    }
    pushPage(UIID, options) {
        return this.openUICtrl(UIID, this.createPageNavigationOpenOptions(options, UINavigationIntent.Push));
    }
    pushPageAsync(UIID, options) {
        return this.openUICtrlAsync(UIID, this.createPageNavigationOpenOptions(options, UINavigationIntent.Push));
    }
    replacePage(UIID, options) {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        const previousTopPage = this.getTopmostLayerUICtrl(UILayerName.Page);
        if (previousTopPage) {
            this.closeUICtrl(previousTopPage, pageOptions.userData);
            this.drainRecycleQueue();
        }
        return this.openUICtrl(UIID, pageOptions);
    }
    async replacePageAsync(UIID, options) {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        const previousTopPage = this.getTopmostLayerUICtrl(UILayerName.Page);
        if (previousTopPage && (previousTopPage.UIID === UIID || this.resolveSourceUIID(previousTopPage) === UIID)) {
            this.closeUICtrl(previousTopPage, pageOptions.userData);
            this.drainRecycleQueue();
            return this.openUICtrlAsync(UIID, pageOptions);
        }
        const uiCtrl = await this.openUICtrlAsync(UIID, pageOptions);
        if (previousTopPage && previousTopPage !== uiCtrl && this.hasUICtrl(previousTopPage.UIID)) {
            this.closeUICtrl(previousTopPage, pageOptions.userData);
        }
        return uiCtrl;
    }
    popPage(userData) {
        const pages = this.getLayerUICtrlsTopFirst(UILayerName.Page);
        if (pages.length <= 1) {
            return false;
        }
        this.closeUICtrl(pages[0], userData);
        return true;
    }
    popToPage(UIID, userData) {
        return this.popToPageByPredicate((uiCtrl) => uiCtrl.UIID === UIID || this.resolveSourceUIID(uiCtrl) === UIID, userData);
    }
    popToRoute(routeKey, userData) {
        if (!routeKey) {
            throw new FlFrameworkException("UI route key is invalid.");
        }
        return this.popToPageByPredicate((uiCtrl) => this._uiNavigationEntryMap.get(uiCtrl)?.routeKey === routeKey, userData);
    }
    resetPageStack(UIID, options) {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        this.closeLoadedUICtrls(this.getLayerUICtrlsTopFirst(UILayerName.Page), pageOptions.userData);
        this.drainRecycleQueue();
        return this.openUICtrl(UIID, pageOptions);
    }
    async resetPageStackAsync(UIID, options) {
        const pageOptions = this.createPageNavigationOpenOptions(options, UINavigationIntent.Replace);
        this.closeLoadedUICtrls(this.getLayerUICtrlsTopFirst(UILayerName.Page), pageOptions.userData);
        this.drainRecycleQueue();
        return this.openUICtrlAsync(UIID, pageOptions);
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
    openUICtrl(UIID, uiGroupNameOrOptions, userData, pauseCoveredUICtrl) {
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
        const openOptions = this.resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, userData, pauseCoveredUICtrl);
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        const loadingRuntimeId = this.findLoadingRuntimeUIIDBySourceUIID(UIID);
        if (loadingRuntimeId !== null && duplicatePolicy === UIDuplicateOpenPolicy.FocusExisting) {
            return loadingRuntimeId;
        }
        const duplicateUICtrl = this.prepareDuplicateOpen(UIID, openOptions);
        if (duplicateUICtrl) {
            return duplicateUICtrl.UIID;
        }
        const runtimeUIID = this.createRuntimeUIIDForOpen(UIID, openOptions);
        const scheduledResult = this.trySchedulePopupOpen(UIID, runtimeUIID, openOptions);
        if (scheduledResult.scheduled) {
            return scheduledResult.uiCtrl?.UIID ?? scheduledResult.entry?.runtimeUIID ?? runtimeUIID;
        }
        this.startOpenUICtrl(runtimeUIID, UIID, openOptions);
        return runtimeUIID;
    }
    async openUICtrlAsync(UIID, uiGroupNameOrOptions, userData, pauseCoveredUICtrl) {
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
        const openOptions = this.resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, userData, pauseCoveredUICtrl);
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        const loadingRuntimeId = this.findLoadingRuntimeUIIDBySourceUIID(UIID);
        if (loadingRuntimeId !== null && duplicatePolicy === UIDuplicateOpenPolicy.FocusExisting) {
            const inFlight = this._uiCtrlLoadingPromiseMap.get(loadingRuntimeId);
            if (inFlight) {
                return inFlight;
            }
            return new Promise((resolve, reject) => {
                const list = this._uiCtrlLoadingListenersMap.get(loadingRuntimeId) ?? [];
                list.push({ resolve, reject });
                this._uiCtrlLoadingListenersMap.set(loadingRuntimeId, list);
            });
        }
        const duplicateUICtrl = this.prepareDuplicateOpen(UIID, openOptions);
        if (duplicateUICtrl) {
            return duplicateUICtrl;
        }
        const runtimeUIID = this.createRuntimeUIIDForOpen(UIID, openOptions);
        const scheduledResult = this.trySchedulePopupOpen(UIID, runtimeUIID, openOptions);
        if (scheduledResult.uiCtrl) {
            return scheduledResult.uiCtrl;
        }
        if (scheduledResult.scheduled) {
            return new Promise((resolve, reject) => {
                scheduledResult.entry?.listeners.push({ reject, resolve });
            });
        }
        return this.startOpenUICtrlAsync(runtimeUIID, UIID, openOptions);
    }
    closeUICtrl(UIID, userData) {
        let uiCtrl;
        if (typeof UIID === "number") {
            if (this.isLoadingUICtrl(UIID)) {
                const loadSerialId = this._uiCtrlLoadingSerialMap.get(UIID);
                if (loadSerialId != null) {
                    this._uiCtrlToReleaseOnLoadMap.set(loadSerialId, UIID);
                }
                this.clearLoadingTrackingForUIID(UIID);
                this.processPopupQueue();
                return;
            }
            uiCtrl = this.getUICtrl(UIID);
            if (!uiCtrl) {
                if (this.cancelQueuedPopupByUIID(UIID)) {
                    return;
                }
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
        if (this._loadedUICtrlByIdMap.get(uiCtrl.UIID) === uiCtrl) {
            this._loadedUICtrlByIdMap.delete(uiCtrl.UIID);
        }
        this._freezeCoordinator.releaseForUICtrl(uiCtrl);
        let closeError = null;
        try {
            uiCtrl.onClose(this._isShutdown, userData);
        }
        catch (error) {
            closeError = error;
        }
        finally {
            this.disposeUICtrlSessionScope(uiCtrl);
            this._uiCtrlRuntimeConfigMap.delete(uiCtrl);
            this._uiCtrlSourceUIIDMap.delete(uiCtrl);
            this._uiCtrlPendingPopupQueueMap.delete(uiCtrl.UIID);
            this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            this._uiNavigationEntryMap.delete(uiCtrl);
            uiGroup.refresh();
            this.refreshModalState();
            if (!this._closeUICtrlCompleteEventHandler.isEmpty) {
                const closeUICtrlCompleteEventArgs = CloseUICtrlCompleteEventArgs.create(uiCtrl.UIID, uiCtrl.uiCtrlAssetName, uiGroup, userData);
                this._closeUICtrlCompleteEventHandler.fire(this, closeUICtrlCompleteEventArgs);
                ReferencePool.release(closeUICtrlCompleteEventArgs);
            }
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceUIEvent("ui.close.complete", {
                    assetName: uiCtrl.uiCtrlAssetName,
                    groupName: uiGroup.name,
                    shutdown: this._isShutdown,
                    uiId: uiCtrl.UIID
                });
            }
            this._recycleQueue.enqueue(uiCtrl);
            this.processPopupQueue();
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
        this.rejectAndClearPopupQueue("ui.close_all_loaded");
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
        for (const [uiId, loadSerialId] of this._uiCtrlLoadingSerialMap.entries()) {
            this._uiCtrlToReleaseOnLoadMap.set(loadSerialId, uiId);
        }
        this._uiCtrlBeingLoadedMap.clear();
        this._uiCtrlLoadingSourceMap.clear();
        this._uiCtrlLoadingSerialMap.clear();
        this._uiCtrlLoadingLayerMap.clear();
        this._uiCtrlPendingPopupQueueMap.clear();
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
        this.refreshModalState();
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
        const isCurrentLoad = !openUICtrlInfo.loadSerialId
            || this._uiCtrlLoadingSerialMap.get(openUICtrlInfo.UIID) === openUICtrlInfo.loadSerialId;
        if (this._isShutdown || (openUICtrlInfo.loadSerialId > 0 && this._uiCtrlToReleaseOnLoadMap.has(openUICtrlInfo.loadSerialId))) {
            if (openUICtrlInfo.loadSerialId > 0) {
                this._uiCtrlToReleaseOnLoadMap.delete(openUICtrlInfo.loadSerialId);
            }
            if (isCurrentLoad) {
                this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
                this._uiCtrlPendingPopupQueueMap.delete(openUICtrlInfo.UIID);
            }
            this.traceUIEvent("ui.load.cancelled", {
                assetName,
                groupName: openUICtrlInfo.uiGroup.name,
                uiId: openUICtrlInfo.UIID
            });
            ReferencePool.release(openUICtrlInfo);
            this._uiCtrlHelper.releaseUICtrl(asset, null);
            this.processPopupQueue();
            return null;
        }
        if (isCurrentLoad) {
            this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
        }
        this.traceUIEvent("ui.load.success", {
            assetName,
            durationMs: duration,
            groupName: openUICtrlInfo.uiGroup.name,
            uiId: openUICtrlInfo.UIID
        });
        let uiCtrlInstanceObject = null;
        let instanceScope = null;
        let rawInstance = null;
        let instanceRegistered = false;
        try {
            instanceScope = this.createAssetScopeSafely(`ui-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            rawInstance = this._uiCtrlHelper.instantiateUICtrl(asset);
            uiCtrlInstanceObject = UICtrlInstanceObject.create(assetName, asset, rawInstance, this._uiCtrlHelper, instanceScope);
            if (!uiCtrlInstanceObject) {
                throw new FlFrameworkException(`Create ui ctrl instance object ${assetName} failed.`);
            }
            this._instancePool.register(uiCtrlInstanceObject, true);
            instanceRegistered = true;
        }
        catch (error) {
            if (!instanceRegistered) {
                if (rawInstance != null) {
                    try {
                        this._uiCtrlHelper.releaseUICtrl(asset, rawInstance);
                    }
                    catch {
                    }
                }
                this.disposeAssetScopeSafely(instanceScope);
            }
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
            throw error;
        }
        try {
            return this.internalOpenUICtrl(UIID, openUICtrlInfo.sourceUIID, assetName, openUICtrlInfo.uiGroup, uiCtrlInstanceObject.target, openUICtrlInfo.pauseCoveredUICtrl, true, duration, openUICtrlInfo.userData, openUICtrlInfo.showConfig ?? undefined);
        }
        finally {
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
        }
    }
    loadAssetFailureCallback(assetName, status, errorMsg, userData) {
        let openUICtrlInfo = userData;
        if (!openUICtrlInfo) {
            throw new FlFrameworkException(`Open ui ctrl info is invalid.`);
        }
        const isCurrentLoad = !openUICtrlInfo.loadSerialId
            || this._uiCtrlLoadingSerialMap.get(openUICtrlInfo.UIID) === openUICtrlInfo.loadSerialId;
        if (this._isShutdown || (openUICtrlInfo.loadSerialId > 0 && this._uiCtrlToReleaseOnLoadMap.has(openUICtrlInfo.loadSerialId))) {
            if (openUICtrlInfo.loadSerialId > 0) {
                this._uiCtrlToReleaseOnLoadMap.delete(openUICtrlInfo.loadSerialId);
            }
            if (isCurrentLoad) {
                this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
                this._uiCtrlPendingPopupQueueMap.delete(openUICtrlInfo.UIID);
            }
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
            return null;
        }
        if (isCurrentLoad) {
            this.clearLoadingTrackingForUIID(openUICtrlInfo.UIID);
            this._uiCtrlPendingPopupQueueMap.delete(openUICtrlInfo.UIID);
        }
        const appendErrorMessage = `Load UI form failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        this.traceUIEvent("ui.load.failure", {
            assetName,
            errorMsg,
            groupName: openUICtrlInfo.uiGroup.name,
            status,
            uiId: openUICtrlInfo.UIID
        }, "error");
        if (!this._openUICtrlFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(openUICtrlInfo.UIID, assetName, openUICtrlInfo.uiGroup.name, openUICtrlInfo.pauseCoveredUICtrl, appendErrorMessage, openUICtrlInfo.userData);
            this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlInfo);
            this.processPopupQueue();
            return null;
        }
        ReferencePool.release(openUICtrlInfo);
        this.processPopupQueue();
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
    internalOpenUICtrl(UIID, sourceUIID, uiFormAssetName, uiGroup, uiFormInstance, pauseCoveredUICtrl, isNewInstance, duration, userData, showConfig) {
        let uiCtrl = null;
        let sessionScope = null;
        try {
            const context = this.buildUICtrlCreateContext(UIID, sourceUIID, uiFormAssetName, showConfig);
            uiCtrl = this._uiCtrlHelper.createUICtrl(uiFormInstance, uiGroup, userData, context);
            if (!uiCtrl) {
                throw new FlFrameworkException(`Create ui ctrl ${uiFormAssetName} failed.`);
            }
            sessionScope = this.createAssetScopeSafely(`ui-session:${UIID}:${uiFormAssetName}`);
            if (sessionScope) {
                this._uiCtrlSessionScopeMap.set(uiCtrl, sessionScope);
            }
            const runtimeShowConfig = showConfig
                ? (showConfig.pauseCovered === pauseCoveredUICtrl ? showConfig : { ...showConfig, pauseCovered: pauseCoveredUICtrl })
                : {
                    ...contextToShowConfig(context),
                    pauseCovered: pauseCoveredUICtrl
                };
            this._uiCtrlRuntimeConfigMap.set(uiCtrl, runtimeShowConfig);
            this._uiCtrlSourceUIIDMap.set(uiCtrl, sourceUIID);
            const queueMeta = this._uiCtrlPendingPopupQueueMap.get(UIID) ?? null;
            this._uiCtrlPendingPopupQueueMap.delete(UIID);
            this._uiNavigationEntryMap.set(uiCtrl, this.createRuntimeNavigationEntry(sourceUIID, runtimeShowConfig.navigationPolicy, queueMeta));
            uiCtrl.onInit(UIID, uiFormAssetName, uiGroup, pauseCoveredUICtrl, isNewInstance, userData);
            uiGroup.addUICtrl(uiCtrl);
            this._loadedUICtrlByIdMap.set(uiCtrl.UIID, uiCtrl);
            uiCtrl.onShow(userData ?? undefined);
            uiGroup.refresh();
            this.refreshModalState();
            if (!this._openUICtrlSuccessEventHandler.isEmpty) {
                const openUICtrlSuccessEventArgs = OpenUICtrlSuccessEventArgs.create(uiCtrl, duration, userData);
                this._openUICtrlSuccessEventHandler.fire(this, openUICtrlSuccessEventArgs);
                ReferencePool.release(openUICtrlSuccessEventArgs);
            }
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceUIEvent("ui.open.success", {
                    assetName: uiFormAssetName,
                    durationMs: duration,
                    groupName: uiGroup.name,
                    isNewInstance,
                    pauseCoveredUICtrl,
                    uiId: UIID
                });
            }
            return uiCtrl;
        }
        catch (error) {
            this._uiCtrlPendingPopupQueueMap.delete(UIID);
            this.disposeUICtrlSessionScope(uiCtrl, sessionScope);
            if (uiCtrl) {
                if (this._loadedUICtrlByIdMap.get(uiCtrl.UIID) === uiCtrl) {
                    this._loadedUICtrlByIdMap.delete(uiCtrl.UIID);
                }
                this._uiCtrlRuntimeConfigMap.delete(uiCtrl);
                this._uiCtrlSourceUIIDMap.delete(uiCtrl);
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
                this._uiNavigationEntryMap.delete(uiCtrl);
            }
            this.rollbackFailedUICtrlOpen(uiGroup, uiCtrl, uiFormInstance, userData);
            if (!this._openUICtrlFailureEventHandler.isEmpty) {
                const openUICtrlFailureEventArgs = OpenUICtrlFailureEventArgs.create(UIID, uiFormAssetName, uiGroup.name, pauseCoveredUICtrl, error instanceof Error ? error.toString() : String(error), userData);
                this._openUICtrlFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
                ReferencePool.release(openUICtrlFailureEventArgs);
            }
            this.traceUIEvent("ui.open.failure", {
                assetName: uiFormAssetName,
                error: error instanceof Error ? error.message : String(error),
                groupName: uiGroup.name,
                isNewInstance,
                uiId: UIID
            }, "error");
            throw error;
        }
    }
    startOpenUICtrl(runtimeUIID, sourceUIID, openOptions, queueEntry) {
        const uiCtrlAssetName = openOptions.showConfig.prefabPath;
        const bundleName = openOptions.showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        this.markPendingPopupQueue(runtimeUIID, queueEntry);
        this.traceUIEvent("ui.open.request", {
            assetName: uiCtrlAssetName,
            assetPath,
            bundleName: bundleName || "resources",
            groupName: openOptions.uiGroup.name,
            layer: openOptions.showConfig.layer,
            sourceUIId: sourceUIID,
            uiId: runtimeUIID,
            uiKind: openOptions.showConfig.uiKind
        });
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (!uiCtrlInstanceObject) {
            const loadSerialId = this._nextLoadSerialId++;
            const targetLayer = resolveUILayerName(openOptions.showConfig.layer, openOptions.showConfig.uiKind)
                ?? this.tryParseLayerName(openOptions.uiGroup.name);
            this._uiCtrlBeingLoadedMap.set(runtimeUIID, assetPath);
            this._uiCtrlLoadingSourceMap.set(runtimeUIID, sourceUIID);
            this._uiCtrlLoadingSerialMap.set(runtimeUIID, loadSerialId);
            this._uiCtrlLoadingLayerMap.set(runtimeUIID, targetLayer);
            const showData = OpenUICtrlInfo.create(runtimeUIID, openOptions.uiGroup, openOptions.pauseCoveredUICtrl, openOptions.userData, openOptions.showConfig, sourceUIID, loadSerialId);
            let loadCallbackInvoked = false;
            try {
                this._assetManager.loadPrefab(bundleName, uiCtrlAssetName, (handle) => {
                    loadCallbackInvoked = true;
                    const isSucceed = Boolean(handle?.isSucceed);
                    const loadedAsset = handle?.asset;
                    const loadedDuration = handle?.duration ?? 0;
                    const failStatus = handle?.status ?? 5 /* FLLoadAssetStatus.AssetError */;
                    const failMsg = handle?.error?.message ?? "Load UI ctrl failure.";
                    this.releaseAssetHandleSafely(handle);
                    if (isSucceed) {
                        const opened = this.loadAssetSuccessCallback(runtimeUIID, assetPath, loadedAsset, loadedDuration, showData);
                        this.settleLoadingListeners(runtimeUIID, opened, opened ? null : new FlFrameworkException(`UI ctrl ${runtimeUIID} open was cancelled.`));
                    }
                    else {
                        this.loadAssetFailureCallback(assetPath, failStatus, failMsg, showData);
                        this.settleLoadingListeners(runtimeUIID, null, new FlFrameworkException(failMsg));
                    }
                });
            }
            catch (error) {
                if (loadCallbackInvoked) {
                    throw error;
                }
                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(assetPath, 5 /* FLLoadAssetStatus.AssetError */, errorMessage, showData);
                this.settleLoadingListeners(runtimeUIID, null, error);
            }
            return null;
        }
        return this.internalOpenUICtrl(runtimeUIID, sourceUIID, assetPath, openOptions.uiGroup, uiCtrlInstanceObject.target, openOptions.pauseCoveredUICtrl, false, 0, openOptions.userData, openOptions.showConfig);
    }
    async startOpenUICtrlAsync(runtimeUIID, sourceUIID, openOptions, queueEntry) {
        const uiCtrlAssetName = openOptions.showConfig.prefabPath;
        const bundleName = openOptions.showConfig.bundleName;
        if (!uiCtrlAssetName) {
            throw new FlFrameworkException("UI ctrl asset name is invalid.");
        }
        const assetPath = `${bundleName || "resources"}_${uiCtrlAssetName}`;
        this.markPendingPopupQueue(runtimeUIID, queueEntry);
        this.traceUIEvent("ui.open.request", {
            assetName: uiCtrlAssetName,
            assetPath,
            bundleName: bundleName || "resources",
            groupName: openOptions.uiGroup.name,
            layer: openOptions.showConfig.layer,
            sourceUIId: sourceUIID,
            uiId: runtimeUIID,
            uiKind: openOptions.showConfig.uiKind
        });
        const uiCtrlInstanceObject = this._instancePool.spawn(assetPath);
        if (uiCtrlInstanceObject) {
            return this.internalOpenUICtrl(runtimeUIID, sourceUIID, assetPath, openOptions.uiGroup, uiCtrlInstanceObject.target, openOptions.pauseCoveredUICtrl, false, 0, openOptions.userData, openOptions.showConfig);
        }
        const loadSerialId = this._nextLoadSerialId++;
        const targetLayer = resolveUILayerName(openOptions.showConfig.layer, openOptions.showConfig.uiKind)
            ?? this.tryParseLayerName(openOptions.uiGroup.name);
        this._uiCtrlBeingLoadedMap.set(runtimeUIID, assetPath);
        this._uiCtrlLoadingSourceMap.set(runtimeUIID, sourceUIID);
        this._uiCtrlLoadingSerialMap.set(runtimeUIID, loadSerialId);
        this._uiCtrlLoadingLayerMap.set(runtimeUIID, targetLayer);
        const showData = OpenUICtrlInfo.create(runtimeUIID, openOptions.uiGroup, openOptions.pauseCoveredUICtrl, openOptions.userData, openOptions.showConfig, sourceUIID, loadSerialId);
        const loadPromise = (async () => {
            let handle;
            try {
                handle = await this._assetManager.loadPrefabAsync(bundleName, uiCtrlAssetName);
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(assetPath, 5 /* FLLoadAssetStatus.AssetError */, errorMessage, showData);
                const ex = new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${5 /* FLLoadAssetStatus.AssetError */}, error message ${errorMessage}.`);
                this.settleLoadingListeners(runtimeUIID, null, ex);
                throw ex;
            }
            const isSucceed = Boolean(handle?.isSucceed);
            const loadedAsset = handle?.asset;
            const loadedDuration = handle?.duration ?? 0;
            const failStatus = handle?.status ?? 5 /* FLLoadAssetStatus.AssetError */;
            const failMsg = handle?.error?.message ?? "Load UI ctrl failure.";
            this.releaseAssetHandleSafely(handle);
            if (isSucceed) {
                const uiCtrl = this.loadAssetSuccessCallback(runtimeUIID, assetPath, loadedAsset, loadedDuration, showData);
                if (uiCtrl) {
                    this.settleLoadingListeners(runtimeUIID, uiCtrl, null);
                    return uiCtrl;
                }
                const cancelEx = new FlFrameworkException(`UI ctrl ${runtimeUIID} open was cancelled.`);
                this.settleLoadingListeners(runtimeUIID, null, cancelEx);
                throw cancelEx;
            }
            this.loadAssetFailureCallback(assetPath, failStatus, failMsg, showData);
            const failEx = new FlFrameworkException(`Load UI ctrl failure, asset name ${assetPath}, status ${failStatus}, error message ${failMsg}.`);
            this.settleLoadingListeners(runtimeUIID, null, failEx);
            throw failEx;
        })();
        this._uiCtrlLoadingPromiseMap.set(runtimeUIID, loadPromise);
        try {
            return await loadPromise;
        }
        finally {
            if (this._uiCtrlLoadingPromiseMap.get(runtimeUIID) === loadPromise) {
                this._uiCtrlLoadingPromiseMap.delete(runtimeUIID);
            }
        }
    }
    resolveOpenUICtrlOptions(showConfig, uiGroupNameOrOptions, legacyUserData, legacyPauseCoveredUICtrl) {
        const normalizedShowConfig = normalizeUIShowConfig(showConfig);
        if (typeof uiGroupNameOrOptions === "string") {
            const resolvedShowConfig = {
                ...normalizedShowConfig,
                pauseCovered: legacyPauseCoveredUICtrl ?? resolvePauseCoveredUICtrl(normalizedShowConfig)
            };
            return {
                uiGroup: this.getRequiredUIGroup(uiGroupNameOrOptions),
                userData: legacyUserData,
                pauseCoveredUICtrl: resolvedShowConfig.pauseCovered ?? false,
                showConfig: resolvedShowConfig
            };
        }
        const options = uiGroupNameOrOptions ?? {};
        const resolvedShowConfig = normalizeUIShowConfig(showConfig, {
            layer: options.targetLayer,
            maskPolicy: options.maskPolicyOverride,
            modalPolicy: options.modalPolicyOverride,
            closePolicy: options.closePolicyOverride,
            navigationPolicy: options.navigationPolicyOverride,
            pauseCovered: options.pauseCoveredUICtrl
        });
        const resolvedLayer = resolvedShowConfig.layer;
        const resolvedGroupName = options.uiGroupName ?? this.inferUIGroupNameByLayer(resolvedLayer);
        return {
            uiGroup: this.getRequiredUIGroup(resolvedGroupName, resolvedLayer),
            userData: options.userData,
            pauseCoveredUICtrl: resolvedShowConfig.pauseCovered ?? false,
            showConfig: resolvedShowConfig
        };
    }
    inferUIGroupNameByLayer(layer) {
        return getUILayerGroupName(layer) ?? null;
    }
    getRequiredUIGroup(uiGroupName, layer) {
        if (!uiGroupName) {
            throw new FlFrameworkException("UI group name is invalid. Pass uiGroupName explicitly or configure UIShowConfig.layer/uiKind.");
        }
        const uiGroup = this.getUIGroup(uiGroupName);
        if (!uiGroup) {
            if (layer) {
                throw new FlFrameworkException(`UI group inferred from layer ${layer} is not exist.`);
            }
            throw new FlFrameworkException(`UI group ${uiGroupName} is not exist.`);
        }
        return uiGroup;
    }
    buildUICtrlCreateContext(UIID, sourceUIID, uiFormAssetName, showConfig) {
        if (showConfig) {
            return {
                UIID,
                sourceUIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: showConfig.bundleName || "resources",
                prefabPath: showConfig.prefabPath || uiFormAssetName,
                uiKind: showConfig.uiKind,
                layer: resolveUILayerName(showConfig.layer, showConfig.uiKind),
                maskPolicy: cloneMaskPolicy(showConfig.maskPolicy),
                modalPolicy: cloneModalPolicy(showConfig.modalPolicy),
                closePolicy: cloneClosePolicy(showConfig.closePolicy),
                runtimeFeatures: showConfig.runtimeFeatures ? { ...showConfig.runtimeFeatures } : undefined,
                navigationPolicy: cloneUINavigationPolicy(showConfig.navigationPolicy)
            };
        }
        try {
            const resolvedShowConfig = normalizeUIShowConfig(this._uiCtrlHelper.getUICtrlShowConfig(UIID));
            return {
                UIID,
                sourceUIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: resolvedShowConfig?.bundleName || "resources",
                prefabPath: resolvedShowConfig?.prefabPath || uiFormAssetName,
                uiKind: resolvedShowConfig?.uiKind,
                layer: resolveUILayerName(resolvedShowConfig?.layer, resolvedShowConfig?.uiKind),
                maskPolicy: cloneMaskPolicy(resolvedShowConfig?.maskPolicy),
                modalPolicy: cloneModalPolicy(resolvedShowConfig?.modalPolicy),
                closePolicy: cloneClosePolicy(resolvedShowConfig?.closePolicy),
                runtimeFeatures: resolvedShowConfig?.runtimeFeatures ? { ...resolvedShowConfig.runtimeFeatures } : undefined,
                navigationPolicy: cloneUINavigationPolicy(resolvedShowConfig?.navigationPolicy)
            };
        }
        catch {
            return {
                UIID,
                sourceUIID,
                uiCtrlAssetName: uiFormAssetName,
                bundleName: "resources",
                prefabPath: uiFormAssetName,
                uiKind: UIKind.Page,
                layer: UILayerName.Page
            };
        }
    }
    refreshModalState() {
        const layerStateMap = this._modalCoordinator.buildLayerState(this._uiGroupMap.values(), (uiCtrl) => this.resolveRuntimeShowConfig(uiCtrl));
        for (const uiGroup of this._uiGroupMap.values()) {
            const layer = this.resolveLayerForGroup(uiGroup);
            const layerState = layer ? layerStateMap.get(layer) : undefined;
            this.applyModalPauseToGroup(uiGroup, Boolean(layerState?.isPausedByModal));
        }
        const loadedUICtrls = this.getAllLoadedUICtrls();
        const aliveUICtrlSet = new Set(loadedUICtrls);
        for (const uiCtrl of loadedUICtrls) {
            const showConfig = this.resolveRuntimeShowConfig(uiCtrl);
            const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiCtrl.uiGroup?.name);
            const layerState = layer ? layerStateMap.get(layer) : undefined;
            const nextState = {
                coveredByModal: Boolean(layerState?.isCoveredByModal),
                heavyEffectsSuspended: Boolean(layerState?.isHeavyEffectsSuspended)
            };
            const previousState = this._uiCtrlAppliedModalStateMap.get(uiCtrl) ?? {
                coveredByModal: false,
                heavyEffectsSuspended: false
            };
            if (!previousState.coveredByModal && nextState.coveredByModal) {
                uiCtrl.onCoveredByModal?.(layerState);
            }
            else if (previousState.coveredByModal && !nextState.coveredByModal) {
                uiCtrl.onUncoveredByModal?.(layerState);
            }
            if (!previousState.heavyEffectsSuspended && nextState.heavyEffectsSuspended) {
                uiCtrl.onSuspendHeavyEffects?.();
            }
            else if (previousState.heavyEffectsSuspended && !nextState.heavyEffectsSuspended) {
                uiCtrl.onResumeHeavyEffects?.();
            }
            if (nextState.coveredByModal || nextState.heavyEffectsSuspended) {
                this._uiCtrlAppliedModalStateMap.set(uiCtrl, nextState);
            }
            else {
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            }
        }
        for (const uiCtrl of [...this._uiCtrlAppliedModalStateMap.keys()]) {
            if (!aliveUICtrlSet.has(uiCtrl)) {
                this._uiCtrlAppliedModalStateMap.delete(uiCtrl);
            }
        }
        this._freezeCoordinator.reconcile(loadedUICtrls, layerStateMap, (uiCtrl) => this.resolveRuntimeShowConfig(uiCtrl), this._uiFreezeBackend);
    }
    notifyFreezeSessionStarted(uiCtrl, session) {
        this.traceUIEvent("ui.freeze.started", {
            assetName: uiCtrl.uiCtrlAssetName,
            groupName: uiCtrl.uiGroup?.name,
            hasSession: session != null,
            uiId: uiCtrl.UIID
        });
        try {
            uiCtrl.onFreezeStart?.(session);
        }
        catch {
        }
    }
    notifyFreezeSessionEnded(uiCtrl, session) {
        this.traceUIEvent("ui.freeze.ended", {
            assetName: uiCtrl.uiCtrlAssetName,
            groupName: uiCtrl.uiGroup?.name,
            hasSession: session != null,
            uiId: uiCtrl.UIID
        });
        try {
            uiCtrl.onFreezeEnd?.(session);
        }
        catch {
        }
    }
    resolveRuntimeShowConfig(uiCtrl) {
        if (!uiCtrl) {
            return null;
        }
        const runtimeConfig = this._uiCtrlRuntimeConfigMap.get(uiCtrl);
        if (runtimeConfig) {
            return runtimeConfig;
        }
        try {
            return normalizeUIShowConfig(this._uiCtrlHelper.getUICtrlShowConfig(uiCtrl.UIID));
        }
        catch {
            return null;
        }
    }
    resolveLayerForGroup(uiGroup) {
        if (!uiGroup) {
            return undefined;
        }
        const currentUICtrl = uiGroup.currentUICtrl;
        const currentShowConfig = currentUICtrl ? this.resolveRuntimeShowConfig(currentUICtrl) : null;
        const resolvedFromCtrl = currentUICtrl
            ? resolveUILayerName(currentShowConfig?.layer, currentShowConfig?.uiKind)
            : undefined;
        return resolvedFromCtrl ?? this.tryParseLayerName(uiGroup.name);
    }
    applyModalPauseToGroup(uiGroup, shouldPause) {
        const groupName = uiGroup.name;
        if (shouldPause) {
            if (!this._modalPauseBaselineMap.has(groupName)) {
                this._modalPauseBaselineMap.set(groupName, uiGroup.pause);
            }
            if (!uiGroup.pause) {
                uiGroup.pause = true;
            }
            return;
        }
        if (!this._modalPauseBaselineMap.has(groupName)) {
            return;
        }
        const baselinePause = this._modalPauseBaselineMap.get(groupName) ?? false;
        this._modalPauseBaselineMap.delete(groupName);
        if (uiGroup.pause !== baselinePause) {
            uiGroup.pause = baselinePause;
        }
    }
    restoreModalPausedGroups() {
        for (const [groupName, baselinePause] of this._modalPauseBaselineMap) {
            const uiGroup = this._uiGroupMap.get(groupName);
            if (uiGroup && uiGroup.pause !== baselinePause) {
                uiGroup.pause = baselinePause;
            }
        }
        this._modalPauseBaselineMap.clear();
    }
    tryParseLayerName(name) {
        return parseUILayerName(name);
    }
    prepareDuplicateOpen(sourceUIID, openOptions) {
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        const loadingRuntimeId = this.findLoadingRuntimeUIIDBySourceUIID(sourceUIID);
        if (loadingRuntimeId !== null && duplicatePolicy !== UIDuplicateOpenPolicy.StackNew) {
            if (duplicatePolicy === UIDuplicateOpenPolicy.ReplaceExisting) {
                this.closeUICtrl(loadingRuntimeId, openOptions.userData);
            }
            else {
                throw new FlFrameworkException(`UI ctrl ${sourceUIID} is loading.`);
            }
        }
        const existingUICtrl = this.getLoadedUICtrlsBySourceUIID(sourceUIID)[0] ?? null;
        if (!existingUICtrl) {
            if (!openOptions.showConfig.navigationPolicy?.popupMergeKey) {
                const queuedEntry = this.findQueuedPopupBySourceUIID(sourceUIID);
                if (queuedEntry) {
                    if (duplicatePolicy === UIDuplicateOpenPolicy.Reject) {
                        throw new FlFrameworkException(`UI ctrl ${sourceUIID} is already exist.`);
                    }
                    if (duplicatePolicy === UIDuplicateOpenPolicy.ReplaceExisting) {
                        this.cancelQueuedPopupEntry(queuedEntry, "ui.popup.replaced");
                    }
                }
            }
            return null;
        }
        switch (duplicatePolicy) {
            case UIDuplicateOpenPolicy.Reject:
                throw new FlFrameworkException(`UI ctrl ${sourceUIID} is already exist.`);
            case UIDuplicateOpenPolicy.FocusExisting:
                this.activeUICtrl(existingUICtrl, openOptions.userData);
                this.traceUIEvent("ui.open.duplicate.focus", {
                    assetName: existingUICtrl.uiCtrlAssetName,
                    duplicatePolicy,
                    groupName: existingUICtrl.uiGroup?.name,
                    sourceUIId: sourceUIID,
                    uiId: existingUICtrl.UIID
                });
                return existingUICtrl;
            case UIDuplicateOpenPolicy.ReplaceExisting:
                this.closeUICtrl(existingUICtrl, openOptions.userData);
                this.drainRecycleQueue();
                this.traceUIEvent("ui.open.duplicate.replace", {
                    assetName: existingUICtrl.uiCtrlAssetName,
                    duplicatePolicy,
                    groupName: existingUICtrl.uiGroup?.name,
                    sourceUIId: sourceUIID,
                    uiId: existingUICtrl.UIID
                });
                return null;
            case UIDuplicateOpenPolicy.StackNew:
                this.traceUIEvent("ui.open.duplicate.stack_new", {
                    assetName: existingUICtrl.uiCtrlAssetName,
                    duplicatePolicy,
                    groupName: existingUICtrl.uiGroup?.name,
                    sourceUIId: sourceUIID,
                    uiId: existingUICtrl.UIID
                });
                return null;
            default:
                throw new FlFrameworkException(`UI ctrl ${sourceUIID} duplicate policy ${duplicatePolicy} is invalid.`);
        }
    }
    createRuntimeUIIDForOpen(sourceUIID, openOptions) {
        const duplicatePolicy = openOptions.showConfig.navigationPolicy?.duplicatePolicy ?? UIDuplicateOpenPolicy.Reject;
        if (duplicatePolicy !== UIDuplicateOpenPolicy.StackNew
            || (!this.hasUICtrl(sourceUIID) && !this.isSourceUIIDLoading(sourceUIID) && !this.isSourceUIIDQueued(sourceUIID))) {
            return sourceUIID;
        }
        return this.allocateStackedRuntimeUIID();
    }
    allocateStackedRuntimeUIID() {
        while (this.hasUICtrl(this._nextStackedRuntimeUIID)
            || this.isLoadingUICtrl(this._nextStackedRuntimeUIID)
            || this.isRuntimeUIIDQueued(this._nextStackedRuntimeUIID)) {
            this._nextStackedRuntimeUIID -= 1;
        }
        return this._nextStackedRuntimeUIID--;
    }
    resolveSourceUIID(uiCtrl) {
        if (!uiCtrl) {
            return 0;
        }
        return this._uiCtrlSourceUIIDMap.get(uiCtrl) ?? uiCtrl.UIID;
    }
    isSourceUIIDLoading(sourceUIID) {
        return this.findLoadingRuntimeUIIDBySourceUIID(sourceUIID) !== null;
    }
    findLoadingRuntimeUIIDBySourceUIID(sourceUIID) {
        for (const [runtimeUIID, loadingSourceUIID] of this._uiCtrlLoadingSourceMap.entries()) {
            if (loadingSourceUIID === sourceUIID) {
                return runtimeUIID;
            }
        }
        return null;
    }
    settleLoadingListeners(runtimeUIID, uiCtrl, error) {
        const listeners = this._uiCtrlLoadingListenersMap.get(runtimeUIID);
        if (!listeners || listeners.length === 0) {
            return;
        }
        this._uiCtrlLoadingListenersMap.delete(runtimeUIID);
        for (const listener of listeners) {
            if (uiCtrl) {
                listener.resolve(uiCtrl);
            }
            else {
                listener.reject(error ?? new FlFrameworkException(`UI ctrl ${runtimeUIID} failed to open.`));
            }
        }
    }
    releaseAssetHandleSafely(handle) {
        if (handle && typeof handle.clear === "function") {
            try {
                ReferencePool.release(handle);
            }
            catch {
                // Ignore plain non-pooled mock handles in unit tests.
            }
        }
    }
    getLoadedUICtrlsBySourceUIID(sourceUIID) {
        return this.getAllLoadedUICtrls()
            .filter((uiCtrl) => this.resolveSourceUIID(uiCtrl) === sourceUIID)
            .sort((a, b) => this.compareTopmostUICtrl(a, b));
    }
    markPendingPopupQueue(runtimeUIID, queueEntry) {
        if (!queueEntry) {
            this._uiCtrlPendingPopupQueueMap.delete(runtimeUIID);
            return;
        }
        this._uiCtrlPendingPopupQueueMap.set(runtimeUIID, {
            enqueuedAt: queueEntry.enqueuedAt,
            expiresAt: queueEntry.expiresAt,
            queueId: queueEntry.queueId
        });
    }
    trySchedulePopupOpen(sourceUIID, runtimeUIID, openOptions) {
        if (!this.shouldSchedulePopupOpen(openOptions.showConfig)) {
            return { scheduled: false };
        }
        this.dropExpiredPopupQueueEntries();
        const navigationPolicy = openOptions.showConfig.navigationPolicy;
        const popupMergeKey = navigationPolicy?.popupMergeKey;
        if (popupMergeKey) {
            const loadedMergedPopup = this.findLoadedPopupByMergeKey(popupMergeKey);
            if (loadedMergedPopup) {
                this.activeUICtrl(loadedMergedPopup, openOptions.userData);
                this.traceUIEvent("ui.popup.merge.loaded", {
                    mergeKey: popupMergeKey,
                    sourceUIId: sourceUIID,
                    uiId: loadedMergedPopup.UIID
                });
                return { scheduled: true, uiCtrl: loadedMergedPopup };
            }
            const queuedMergedPopup = this.findQueuedPopupByMergeKey(popupMergeKey);
            if (queuedMergedPopup) {
                this.traceUIEvent("ui.popup.merge.queued", {
                    mergeKey: popupMergeKey,
                    queueId: queuedMergedPopup.queueId,
                    sourceUIId: sourceUIID,
                    uiId: queuedMergedPopup.runtimeUIID
                });
                return { scheduled: true, entry: queuedMergedPopup };
            }
        }
        const topPopup = this.getTopmostLayerUICtrl(UILayerName.Popup);
        const hasLoadingPopup = this.hasLoadingPopupInLayer();
        if (!topPopup && !hasLoadingPopup && !this._isProcessingPopupQueue) {
            return { scheduled: false };
        }
        if (topPopup && !hasLoadingPopup) {
            const topPolicy = this.resolveRuntimeShowConfig(topPopup)?.navigationPolicy;
            const sameMutexGroup = navigationPolicy?.popupMutexGroup
                && topPolicy?.popupMutexGroup
                && navigationPolicy.popupMutexGroup === topPolicy.popupMutexGroup;
            const newPriority = navigationPolicy?.popupPriority ?? 0;
            const topPriority = topPolicy?.popupPriority ?? 0;
            if (sameMutexGroup && navigationPolicy?.popupInterruptLowerPriority === true && newPriority > topPriority) {
                this.traceUIEvent("ui.popup.interrupt", {
                    mutexGroup: navigationPolicy.popupMutexGroup,
                    sourceUIId: sourceUIID,
                    targetUIId: topPopup.UIID,
                    targetPriority: topPriority,
                    uiId: runtimeUIID,
                    uiPriority: newPriority
                });
                this._isInterruptingPopup = true;
                try {
                    this.closeUICtrl(topPopup, {
                        by: runtimeUIID,
                        reason: "popup-interrupt"
                    });
                    this.drainRecycleQueue();
                }
                finally {
                    this._isInterruptingPopup = false;
                }
                return { scheduled: false };
            }
        }
        const now = Date.now();
        const expireMs = navigationPolicy?.popupExpireMs ?? 0;
        const entry = {
            enqueuedAt: now,
            expiresAt: expireMs > 0 ? now + expireMs : null,
            listeners: [],
            openOptions,
            queueId: this._nextPopupQueueId++,
            runtimeUIID,
            sourceUIID
        };
        this._popupQueue.push(entry);
        this._popupQueue.sort((a, b) => this.comparePopupQueueEntries(a, b));
        this.traceUIEvent("ui.popup.queued", {
            expiresAt: entry.expiresAt,
            mutexGroup: navigationPolicy?.popupMutexGroup ?? null,
            priority: navigationPolicy?.popupPriority ?? 0,
            queueId: entry.queueId,
            sourceUIId: sourceUIID,
            uiId: runtimeUIID
        });
        return { scheduled: true, entry };
    }
    shouldSchedulePopupOpen(showConfig) {
        if (showConfig.navigationPolicy?.popupQueue === false) {
            return false;
        }
        return showConfig.uiKind === UIKind.Popup
            || showConfig.layer === UILayerName.Popup
            || showConfig.navigationPolicy?.intent === UINavigationIntent.Popup;
    }
    comparePopupQueueEntries(a, b) {
        const aPolicy = a.openOptions.showConfig.navigationPolicy;
        const bPolicy = b.openOptions.showConfig.navigationPolicy;
        return (bPolicy?.popupPriority ?? 0) - (aPolicy?.popupPriority ?? 0)
            || a.enqueuedAt - b.enqueuedAt
            || a.queueId - b.queueId;
    }
    findLoadedPopupByMergeKey(popupMergeKey) {
        return this.getLayerUICtrlsTopFirst(UILayerName.Popup)
            .find((uiCtrl) => this.resolveRuntimeShowConfig(uiCtrl)?.navigationPolicy?.popupMergeKey === popupMergeKey) ?? null;
    }
    findQueuedPopupByMergeKey(popupMergeKey) {
        return this._popupQueue.find((entry) => entry.openOptions.showConfig.navigationPolicy?.popupMergeKey === popupMergeKey) ?? null;
    }
    findQueuedPopupBySourceUIID(sourceUIID) {
        return this._popupQueue.find((entry) => entry.sourceUIID === sourceUIID) ?? null;
    }
    isSourceUIIDQueued(sourceUIID) {
        return this._popupQueue.some((entry) => entry.sourceUIID === sourceUIID);
    }
    isRuntimeUIIDQueued(runtimeUIID) {
        return this._popupQueue.some((entry) => entry.runtimeUIID === runtimeUIID);
    }
    hasLoadingPopupInLayer() {
        if (this._uiCtrlLoadingLayerMap.size <= 0) {
            return false;
        }
        for (const layer of this._uiCtrlLoadingLayerMap.values()) {
            if (layer === UILayerName.Popup) {
                return true;
            }
        }
        return false;
    }
    hasAnyLoadedLayerUICtrl(layer) {
        const groups = this._uiGroupList;
        for (let i = 0; i < groups.length; i++) {
            const group = groups[i];
            if (group.uiCtrlCount <= 0) {
                continue;
            }
            const top = group.currentUICtrl;
            if (top && this.getUICtrlLayer(top) === layer) {
                return true;
            }
            if (group.uiCtrlCount > 1 && group.internalSomeUICtrl((ctrl) => this.getUICtrlLayer(ctrl) === layer)) {
                return true;
            }
        }
        return false;
    }
    clearLoadingTrackingForUIID(uiId) {
        this._uiCtrlBeingLoadedMap.delete(uiId);
        this._uiCtrlLoadingSourceMap.delete(uiId);
        this._uiCtrlLoadingSerialMap.delete(uiId);
        this._uiCtrlLoadingLayerMap.delete(uiId);
    }
    cancelQueuedPopupByUIID(uiId) {
        const index = this._popupQueue.findIndex((entry) => entry.runtimeUIID === uiId || entry.sourceUIID === uiId);
        if (index < 0) {
            return false;
        }
        const [entry] = this._popupQueue.splice(index, 1);
        this.rejectPopupQueueEntry(entry, new FlFrameworkException(`Queued popup ${entry.runtimeUIID} was cancelled.`), "ui.popup.cancelled");
        return true;
    }
    cancelQueuedPopupEntry(targetEntry, eventName) {
        const index = this._popupQueue.indexOf(targetEntry);
        if (index >= 0) {
            this._popupQueue.splice(index, 1);
        }
        this.rejectPopupQueueEntry(targetEntry, new FlFrameworkException(`Queued popup ${targetEntry.runtimeUIID} was cancelled.`), eventName);
    }
    dropExpiredPopupQueueEntries() {
        const len = this._popupQueue.length;
        if (len <= 0) {
            return;
        }
        let now = -1;
        let hasExpired = false;
        for (let i = 0; i < len; i += 1) {
            const exp = this._popupQueue[i].expiresAt;
            if (exp != null) {
                if (now < 0) {
                    now = Date.now();
                }
                if (exp <= now) {
                    hasExpired = true;
                    break;
                }
            }
        }
        if (!hasExpired) {
            return;
        }
        let writeIndex = 0;
        for (let i = 0; i < len; i += 1) {
            const entry = this._popupQueue[i];
            if (entry.expiresAt != null && entry.expiresAt <= now) {
                this.rejectPopupQueueEntry(entry, new FlFrameworkException(`Queued popup ${entry.runtimeUIID} expired.`), "ui.popup.expired");
            }
            else {
                this._popupQueue[writeIndex++] = entry;
            }
        }
        this._popupQueue.length = writeIndex;
    }
    processPopupQueue() {
        if (this._isShutdown || this._isProcessingPopupQueue || this._isInterruptingPopup || this._popupQueue.length <= 0) {
            return;
        }
        if (this.hasAnyLoadedLayerUICtrl(UILayerName.Popup) || this.hasLoadingPopupInLayer()) {
            return;
        }
        this.dropExpiredPopupQueueEntries();
        const entry = this._popupQueue.shift();
        if (!entry) {
            return;
        }
        this._isProcessingPopupQueue = true;
        this.startOpenUICtrlAsync(entry.runtimeUIID, entry.sourceUIID, entry.openOptions, entry)
            .then((uiCtrl) => {
            for (const listener of entry.listeners) {
                listener.resolve(uiCtrl);
            }
        })
            .catch((error) => {
            for (const listener of entry.listeners) {
                listener.reject(error);
            }
        })
            .finally(() => {
            this._isProcessingPopupQueue = false;
            this.processPopupQueue();
        });
    }
    rejectAndClearLoadingListeners(reason) {
        if (this._uiCtrlLoadingListenersMap.size <= 0) {
            return;
        }
        const error = new FlFrameworkException(reason);
        for (const listeners of this._uiCtrlLoadingListenersMap.values()) {
            for (const listener of listeners) {
                listener.reject(error);
            }
        }
        this._uiCtrlLoadingListenersMap.clear();
    }
    rejectAndClearPopupQueue(reason) {
        if (this._popupQueue.length <= 0) {
            return;
        }
        const error = new FlFrameworkException(`Popup queue cleared: ${reason}.`);
        for (const entry of this._popupQueue.splice(0)) {
            this.rejectPopupQueueEntry(entry, error, "ui.popup.queue_cleared");
        }
    }
    rejectPopupQueueEntry(entry, error, eventName) {
        this.traceUIEvent(eventName, {
            queueId: entry.queueId,
            reason: error instanceof Error ? error.message : String(error),
            sourceUIId: entry.sourceUIID,
            uiId: entry.runtimeUIID
        }, "warning");
        for (const listener of entry.listeners) {
            listener.reject(error);
        }
    }
    createDiagnosticsPopupQueueEntries() {
        this.dropExpiredPopupQueueEntries();
        return this._popupQueue
            .map((entry, index) => this.createDiagnosticsPopupQueueEntry(entry, index))
            .sort((a, b) => this.compareDiagnosticsNavigationEntries(a, b));
    }
    createDiagnosticsPopupQueueEntry(entry, index) {
        const showConfig = entry.openOptions.showConfig;
        const navigationPolicy = showConfig.navigationPolicy;
        const layer = resolveUILayerName(showConfig.layer, showConfig.uiKind) ?? null;
        const assetName = `${showConfig.bundleName || "resources"}_${showConfig.prefabPath}`;
        return {
            assetName,
            depthInGroup: -index - 1,
            duplicatePolicy: navigationPolicy?.duplicatePolicy ?? null,
            groupDepth: entry.openOptions.uiGroup.depth,
            groupName: entry.openOptions.uiGroup.name,
            intent: navigationPolicy?.intent ?? null,
            layer,
            openOrder: 0,
            popupEnqueuedAt: entry.enqueuedAt,
            popupExpiresAt: entry.expiresAt,
            popupInterruptLowerPriority: navigationPolicy?.popupInterruptLowerPriority === true,
            popupMergeKey: navigationPolicy?.popupMergeKey ?? null,
            popupMutexGroup: navigationPolicy?.popupMutexGroup ?? null,
            popupPriority: navigationPolicy?.popupPriority ?? null,
            popupQueueId: entry.queueId,
            popupQueued: true,
            routeKey: navigationPolicy?.routeKey ?? null,
            sourceUIId: entry.sourceUIID,
            topInGroup: false,
            uiId: entry.runtimeUIID,
            uiKind: showConfig.uiKind
        };
    }
    createRuntimeNavigationEntry(sourceUIID, policy, queueEntry) {
        return {
            duplicatePolicy: policy?.duplicatePolicy ?? null,
            intent: policy?.intent ?? null,
            openOrder: this._nextNavigationOpenOrder++,
            popupEnqueuedAt: queueEntry?.enqueuedAt ?? null,
            popupExpiresAt: queueEntry?.expiresAt ?? null,
            popupInterruptLowerPriority: policy?.popupInterruptLowerPriority === true,
            popupMergeKey: policy?.popupMergeKey ?? null,
            popupMutexGroup: policy?.popupMutexGroup ?? null,
            popupPriority: policy?.popupPriority ?? null,
            popupQueueId: queueEntry?.queueId ?? null,
            popupQueued: queueEntry != null,
            sourceUIID,
            routeKey: policy?.routeKey ?? null
        };
    }
    createDiagnosticsNavigationEntry(uiCtrl, uiGroup, depthInGroup) {
        const showConfig = this.resolveRuntimeShowConfig(uiCtrl);
        const navigationPolicy = showConfig?.navigationPolicy;
        const runtimeEntry = this._uiNavigationEntryMap.get(uiCtrl);
        const layer = resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup.name) ?? null;
        return {
            assetName: uiCtrl.uiCtrlAssetName,
            depthInGroup,
            duplicatePolicy: runtimeEntry?.duplicatePolicy ?? navigationPolicy?.duplicatePolicy ?? null,
            groupDepth: uiGroup.depth,
            groupName: uiGroup.name,
            intent: runtimeEntry?.intent ?? navigationPolicy?.intent ?? null,
            layer,
            openOrder: runtimeEntry?.openOrder ?? 0,
            popupEnqueuedAt: runtimeEntry?.popupEnqueuedAt ?? null,
            popupExpiresAt: runtimeEntry?.popupExpiresAt ?? null,
            popupInterruptLowerPriority: runtimeEntry?.popupInterruptLowerPriority ?? (navigationPolicy?.popupInterruptLowerPriority === true),
            popupMergeKey: runtimeEntry?.popupMergeKey ?? navigationPolicy?.popupMergeKey ?? null,
            popupMutexGroup: runtimeEntry?.popupMutexGroup ?? navigationPolicy?.popupMutexGroup ?? null,
            popupPriority: runtimeEntry?.popupPriority ?? navigationPolicy?.popupPriority ?? null,
            popupQueueId: runtimeEntry?.popupQueueId ?? null,
            popupQueued: runtimeEntry?.popupQueued ?? false,
            routeKey: runtimeEntry?.routeKey ?? navigationPolicy?.routeKey ?? null,
            sourceUIId: runtimeEntry?.sourceUIID ?? this.resolveSourceUIID(uiCtrl),
            topInGroup: uiGroup.currentUICtrl === uiCtrl,
            uiId: uiCtrl.UIID,
            uiKind: showConfig?.uiKind ?? null
        };
    }
    compareDiagnosticsNavigationEntries(a, b) {
        return this.getLayerSortOrder(b.layer) - this.getLayerSortOrder(a.layer)
            || b.groupDepth - a.groupDepth
            || b.depthInGroup - a.depthInGroup
            || b.openOrder - a.openOrder
            || a.uiId - b.uiId;
    }
    compareTopmostUICtrl(a, b) {
        const aSort = this.getUICtrlSortInfo(a);
        const bSort = this.getUICtrlSortInfo(b);
        return bSort.layerOrder - aSort.layerOrder
            || bSort.groupDepth - aSort.groupDepth
            || bSort.depthInGroup - aSort.depthInGroup
            || bSort.openOrder - aSort.openOrder
            || a.UIID - b.UIID;
    }
    getUICtrlSortInfo(uiCtrl) {
        const uiGroup = uiCtrl.uiGroup;
        const layer = this.getUICtrlLayer(uiCtrl);
        return {
            depthInGroup: uiCtrl.depthInGroup,
            groupDepth: uiGroup?.depth ?? 0,
            layerOrder: this.getLayerSortOrder(layer),
            openOrder: this._uiNavigationEntryMap.get(uiCtrl)?.openOrder ?? 0
        };
    }
    getUICtrlLayer(uiCtrl) {
        const uiGroup = uiCtrl.uiGroup;
        const showConfig = this.resolveRuntimeShowConfig(uiCtrl);
        return resolveUILayerName(showConfig?.layer, showConfig?.uiKind) ?? this.tryParseLayerName(uiGroup?.name);
    }
    getLayerSortOrder(layer) {
        return layer ?? 0;
    }
    isUserCloseAllowed(uiCtrl, trigger) {
        const closePolicy = this.resolveRuntimeShowConfig(uiCtrl)?.closePolicy;
        if (closePolicy?.allowUserClose === false) {
            return false;
        }
        switch (trigger) {
            case "mask":
                return closePolicy?.closeOnMaskTap === true;
            case "back":
                return closePolicy?.closeOnBackKey === true;
            case "escape":
                return closePolicy?.closeOnEscapeKey === true;
            case "button":
                return closePolicy != null;
            default:
                return false;
        }
    }
    createPageNavigationOpenOptions(options, intent) {
        return {
            ...options,
            targetLayer: UILayerName.Page,
            navigationPolicyOverride: {
                ...options?.navigationPolicyOverride,
                intent
            }
        };
    }
    getLayerUICtrlsTopFirst(layer) {
        return this.getAllLoadedUICtrls()
            .filter((uiCtrl) => this.getUICtrlLayer(uiCtrl) === layer)
            .sort((a, b) => this.compareTopmostUICtrl(a, b));
    }
    getTopmostLayerUICtrl(layer) {
        return this.getLayerUICtrlsTopFirst(layer)[0] ?? null;
    }
    popToPageByPredicate(predicate, userData) {
        const pages = this.getLayerUICtrlsTopFirst(UILayerName.Page);
        const targetIndex = pages.findIndex(predicate);
        if (targetIndex < 0) {
            return false;
        }
        this.closeLoadedUICtrls(pages.slice(0, targetIndex), userData);
        return true;
    }
    closeLoadedUICtrls(uiCtrls, userData) {
        for (const uiCtrl of uiCtrls) {
            if (this.hasUICtrl(uiCtrl.UIID)) {
                this.closeUICtrl(uiCtrl, userData);
            }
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
     * 清空回收队列，确保 onRecycle/unspawn 不会被跳过。
     */
    drainRecycleQueue() {
        if (this._recycleQueue.size <= 0) {
            return;
        }
        let firstError = null;
        while (this._recycleQueue.size > 0) {
            const uiCtrl = this._recycleQueue.dequeue();
            if (!uiCtrl) {
                continue;
            }
            try {
                uiCtrl.onRecycle();
            }
            catch (error) {
                firstError ??= error;
            }
            try {
                this._instancePool?.unspawn(uiCtrl.uiHandler);
            }
            catch (error) {
                firstError ??= error;
            }
        }
        if (firstError !== null) {
            throw firstError;
        }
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
    traceUIEvent(name, data, severity = "info") {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "ui",
            data,
            name,
            ownerId: String(data.uiId ?? data.groupName ?? data.assetName ?? name),
            ownerType: data.uiId != null ? "ui" : "ui-group",
            severity,
            source: "UIModule",
            tags: ["ui"]
        });
    }
}
function cloneMaskPolicy(policy) {
    return policy ? { ...policy } : undefined;
}
function cloneModalPolicy(policy) {
    return policy
        ? {
            ...policy,
            affectLayers: policy.affectLayers ? [...policy.affectLayers] : undefined
        }
        : undefined;
}
function cloneClosePolicy(policy) {
    return policy ? { ...policy } : undefined;
}
function contextToShowConfig(context) {
    return normalizeUIShowConfig({
        bundleName: context.bundleName || "resources",
        prefabPath: context.prefabPath || context.uiCtrlAssetName,
        uiKind: context.uiKind ?? UIKind.Page,
        layer: context.layer,
        maskPolicy: cloneMaskPolicy(context.maskPolicy),
        modalPolicy: cloneModalPolicy(context.modalPolicy),
        closePolicy: cloneClosePolicy(context.closePolicy),
        runtimeFeatures: context.runtimeFeatures ? { ...context.runtimeFeatures } : undefined,
        navigationPolicy: cloneUINavigationPolicy(context.navigationPolicy)
    });
}

function normalizePositiveSize(raw, fallback) {
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : fallback;
}
function normalizeNonNegative(raw) {
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 0;
}
function normalizeLayout(viewport) {
    const rawItemCount = Number.isFinite(viewport.itemCount) ? viewport.itemCount : 0;
    const rawOverscan = Number.isFinite(viewport.overscan) ? viewport.overscan : 1;
    const rawColumns = Number.isFinite(viewport.columns) ? viewport.columns : 1;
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
function buildVariableOffsets(itemCount, defaultSize, rowGap, paddingStart, resolver) {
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
function findFirstVisibleVariableIndex(offsets, sizes, targetScroll) {
    let low = 0;
    let high = offsets.length - 1;
    let answer = offsets.length - 1;
    while (low <= high) {
        const mid = (low + high) >>> 1;
        if (offsets[mid] + sizes[mid] > targetScroll) {
            answer = mid;
            high = mid - 1;
        }
        else {
            low = mid + 1;
        }
    }
    return answer;
}
function findLastVisibleVariableIndex(offsets, viewportEnd, minIndex) {
    let low = minIndex;
    let high = offsets.length - 1;
    let answer = minIndex;
    while (low <= high) {
        const mid = (low + high) >>> 1;
        if (offsets[mid] < viewportEnd) {
            answer = mid;
            low = mid + 1;
        }
        else {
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
function calculateVirtualListRange(viewport) {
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
    const rawEndRow = Math.min(rowCount - 1, Math.max(rawStartRow, Math.floor(viewportEnd / rowStride)));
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
class VirtualListController {
    _items = [];
    _getKey = (_, index) => index;
    _dataVersion = 0;
    _cachedMeasureVersion = -1;
    _cachedMeasureCount = -1;
    _cachedMeasureItemSize = -1;
    _cachedMeasureRowGap = -1;
    _cachedMeasurePaddingStart = -1;
    _cachedMeasureResolver;
    _cachedOffsets = null;
    _cachedSizes = null;
    _cachedContentEnd = 0;
    _cachedFrameVersion = -1;
    _cachedStartIndex = -1;
    _cachedEndIndex = -2;
    _cachedTotalSize = -1;
    _cachedOffsetBefore = -1;
    _cachedItemSize = -1;
    _cachedColumns = -1;
    _cachedRowGap = -1;
    _cachedColumnGap = -1;
    _cachedCrossItemSize = -1;
    _cachedPaddingStart = -1;
    _cachedFrameResolver;
    _cachedFrame = null;
    /**
     * 绑定或更新完整数据源（自动触发测量与渲染缓存失效）。
     * @param source 数据源描述。
     */
    setDataSource(source) {
        this._items = source.items;
        this._getKey = source.getKey ?? ((_, index) => index);
        this.invalidate();
    }
    /**
     * 当外部原地修改数组内容或不等高尺寸发生变化时，手动标记缓存失效。
     */
    invalidate() {
        this._dataVersion += 1;
        this._cachedOffsets = null;
        this._cachedSizes = null;
        this._cachedFrame = null;
    }
    /** 当前数据源总条数。 */
    get itemCount() {
        return this._items.length;
    }
    /**
     * 根据当前视口采样输出可见条目视图帧。
     * @param viewport 视口与布局配置。
     * @returns 可见范围与条目描述。
     */
    render(viewport) {
        const itemCount = this._items.length;
        const itemSize = normalizePositiveSize(viewport.itemSize, 1);
        const viewportSize = normalizeNonNegative(viewport.viewportSize);
        const scrollOffset = normalizeNonNegative(viewport.scrollOffset);
        const rawOverscan = Number.isFinite(viewport.overscan) ? viewport.overscan : 1;
        const overscan = Math.max(0, Math.floor(rawOverscan));
        const rawColumns = Number.isFinite(viewport.columns) ? viewport.columns : 1;
        const columns = Math.max(1, Math.floor(rawColumns));
        const rowGap = normalizeNonNegative(viewport.rowGap);
        const columnGap = normalizeNonNegative(viewport.columnGap);
        const crossItemSize = normalizeNonNegative(viewport.crossItemSize);
        const paddingStart = normalizeNonNegative(viewport.paddingStart);
        const paddingEnd = normalizeNonNegative(viewport.paddingEnd);
        const itemSizeResolver = typeof viewport.itemSizeResolver === "function" ? viewport.itemSizeResolver : undefined;
        let startIndex = 0;
        let endIndex = -1;
        let totalSize = paddingStart + paddingEnd;
        let offsetBefore = 0;
        let varOffsets = null;
        let varSizes = null;
        if (itemCount > 0) {
            if (columns === 1 && itemSizeResolver) {
                const resolved = this.ensureVariableMeasure(itemCount, itemSize, rowGap, paddingStart, itemSizeResolver);
                varOffsets = resolved.offsets;
                varSizes = resolved.sizes;
                totalSize = this._cachedContentEnd + paddingEnd;
                if (viewportSize > 0) {
                    const firstRaw = findFirstVisibleVariableIndex(varOffsets, varSizes, scrollOffset);
                    const lastRaw = findLastVisibleVariableIndex(varOffsets, scrollOffset + viewportSize, firstRaw);
                    startIndex = Math.max(0, firstRaw - overscan);
                    endIndex = Math.min(itemCount - 1, lastRaw + overscan);
                    offsetBefore = varOffsets[startIndex];
                }
            }
            else {
                const rowCount = Math.ceil(itemCount / columns);
                const rowStride = itemSize + rowGap;
                totalSize = paddingStart + rowCount * itemSize + Math.max(0, rowCount - 1) * rowGap + paddingEnd;
                if (viewportSize > 0) {
                    const adjustedScroll = Math.max(0, scrollOffset - paddingStart);
                    const rawStartRow = Math.min(rowCount - 1, Math.floor(adjustedScroll / rowStride));
                    const viewportEnd = Math.max(0, scrollOffset + viewportSize - paddingStart);
                    const rawEndRow = Math.min(rowCount - 1, Math.max(rawStartRow, Math.floor(viewportEnd / rowStride)));
                    const startRow = Math.max(0, rawStartRow - overscan);
                    const endRow = Math.min(rowCount - 1, rawEndRow + overscan);
                    startIndex = startRow * columns;
                    endIndex = Math.min(itemCount - 1, (endRow + 1) * columns - 1);
                    offsetBefore = startRow === 0 && paddingStart === 0 ? 0 : paddingStart + startRow * rowStride;
                }
            }
        }
        if (this._cachedFrame !== null &&
            this._cachedFrameVersion === this._dataVersion &&
            this._cachedStartIndex === startIndex &&
            this._cachedEndIndex === endIndex &&
            this._cachedTotalSize === totalSize &&
            this._cachedOffsetBefore === offsetBefore &&
            this._cachedItemSize === itemSize &&
            this._cachedColumns === columns &&
            this._cachedRowGap === rowGap &&
            this._cachedColumnGap === columnGap &&
            this._cachedCrossItemSize === crossItemSize &&
            this._cachedPaddingStart === paddingStart &&
            this._cachedFrameResolver === itemSizeResolver) {
            return this._cachedFrame;
        }
        const visibleCount = endIndex >= startIndex ? endIndex - startIndex + 1 : 0;
        const range = {
            startIndex,
            endIndex,
            visibleCount,
            totalSize,
            offsetBefore
        };
        const views = [];
        const rowStride = itemSize + rowGap;
        const colStride = crossItemSize + columnGap;
        for (let index = startIndex; index <= endIndex; index += 1) {
            const item = this._items[index];
            if (item === undefined) {
                continue;
            }
            const rowIndex = columns === 1 ? index : Math.floor(index / columns);
            const columnIndex = columns === 1 ? 0 : index % columns;
            const offset = varOffsets ? varOffsets[index] : paddingStart + rowIndex * rowStride;
            const size = varSizes ? varSizes[index] : itemSize;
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
        const frame = {
            range,
            items: views
        };
        this._cachedFrameVersion = this._dataVersion;
        this._cachedStartIndex = startIndex;
        this._cachedEndIndex = endIndex;
        this._cachedTotalSize = totalSize;
        this._cachedOffsetBefore = offsetBefore;
        this._cachedItemSize = itemSize;
        this._cachedColumns = columns;
        this._cachedRowGap = rowGap;
        this._cachedColumnGap = columnGap;
        this._cachedCrossItemSize = crossItemSize;
        this._cachedPaddingStart = paddingStart;
        this._cachedFrameResolver = itemSizeResolver;
        this._cachedFrame = frame;
        return frame;
    }
    /**
     * 计算滚动至指定数据下标所需的主轴偏移量。
     * @param index 目标数据下标。
     * @param itemSizeOrOptions 单条尺寸或完整布局参数（含 `columns` / `rowGap` / `itemSizeResolver`）。
     * @returns 目标滚动偏移量。
     */
    getScrollOffsetForIndex(index, itemSizeOrOptions) {
        const itemCount = this._items.length;
        if (itemCount === 0) {
            return 0;
        }
        const safeIndex = Number.isFinite(index) ? Math.floor(index) : 0;
        const normalizedIndex = Math.min(Math.max(0, safeIndex), itemCount - 1);
        if (typeof itemSizeOrOptions === "number") {
            const safeItemSize = normalizePositiveSize(itemSizeOrOptions, 1);
            return normalizedIndex * safeItemSize;
        }
        const itemSize = normalizePositiveSize(itemSizeOrOptions.itemSize, 1);
        const rawColumns = Number.isFinite(itemSizeOrOptions.columns) ? itemSizeOrOptions.columns : 1;
        const columns = Math.max(1, Math.floor(rawColumns));
        const rowGap = normalizeNonNegative(itemSizeOrOptions.rowGap);
        const paddingStart = normalizeNonNegative(itemSizeOrOptions.paddingStart);
        const itemSizeResolver = typeof itemSizeOrOptions.itemSizeResolver === "function" ? itemSizeOrOptions.itemSizeResolver : undefined;
        if (columns === 1 && itemSizeResolver) {
            const { offsets } = this.ensureVariableMeasure(itemCount, itemSize, rowGap, paddingStart, itemSizeResolver);
            return offsets[normalizedIndex];
        }
        const rowIndex = Math.floor(normalizedIndex / columns);
        return paddingStart + rowIndex * (itemSize + rowGap);
    }
    ensureVariableMeasure(itemCount, itemSize, rowGap, paddingStart, resolver) {
        if (this._cachedOffsets !== null &&
            this._cachedSizes !== null &&
            this._cachedMeasureVersion === this._dataVersion &&
            this._cachedMeasureCount === itemCount &&
            this._cachedMeasureItemSize === itemSize &&
            this._cachedMeasureRowGap === rowGap &&
            this._cachedMeasurePaddingStart === paddingStart &&
            this._cachedMeasureResolver === resolver) {
            return { offsets: this._cachedOffsets, sizes: this._cachedSizes };
        }
        const built = buildVariableOffsets(itemCount, itemSize, rowGap, paddingStart, resolver);
        this._cachedOffsets = built.offsets;
        this._cachedSizes = built.sizes;
        this._cachedContentEnd = built.contentEnd;
        this._cachedMeasureVersion = this._dataVersion;
        this._cachedMeasureCount = itemCount;
        this._cachedMeasureItemSize = itemSize;
        this._cachedMeasureRowGap = rowGap;
        this._cachedMeasurePaddingStart = paddingStart;
        this._cachedMeasureResolver = resolver;
        return { offsets: built.offsets, sizes: built.sizes };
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

var index$l = /*#__PURE__*/Object.freeze({
    __proto__: null,
    CloseUICtrlCompleteEventArgs: CloseUICtrlCompleteEventArgs,
    OpenUICtrlDependencyAssetEventArgs: OpenUICtrlDependencyAssetEventArgs,
    OpenUICtrlFailureEventArgs: OpenUICtrlFailureEventArgs,
    OpenUICtrlSuccessEventArgs: OpenUICtrlSuccessEventArgs,
    OpenUICtrlUpdateEventArgs: OpenUICtrlUpdateEventArgs,
    UICtrlInfo: UICtrlInfo,
    get UIDuplicateOpenPolicy () { return UIDuplicateOpenPolicy; },
    UIGroup: UIGroup,
    get UIKind () { return UIKind; },
    get UILayerName () { return UILayerName; },
    UIModalCoordinator: UIModalCoordinator,
    UIModule: UIModule,
    get UINavigationIntent () { return UINavigationIntent; },
    UI_LAYER_ORDER: UI_LAYER_ORDER,
    VirtualListController: VirtualListController,
    calculateVirtualListRange: calculateVirtualListRange,
    cloneUIClosePolicy: cloneUIClosePolicy,
    cloneUIMaskPolicy: cloneUIMaskPolicy,
    cloneUIModalPolicy: cloneUIModalPolicy,
    cloneUINavigationPolicy: cloneUINavigationPolicy,
    cloneUIRuntimeFeatures: cloneUIRuntimeFeatures,
    getDefaultUIClosePolicy: getDefaultUIClosePolicy,
    getDefaultUIMaskPolicy: getDefaultUIMaskPolicy,
    getDefaultUIModalPolicy: getDefaultUIModalPolicy,
    getDefaultUINavigationPolicy: getDefaultUINavigationPolicy,
    getDefaultUIRuntimeFeatures: getDefaultUIRuntimeFeatures,
    getUILayerGroupName: getUILayerGroupName,
    normalizeUIShowConfig: normalizeUIShowConfig,
    parseUILayerName: parseUILayerName,
    resolvePauseCoveredUICtrl: resolvePauseCoveredUICtrl,
    resolveUIKind: resolveUIKind,
    resolveUILayerName: resolveUILayerName
});

class EntityInstanceObject extends FLObjectBase {
    _entityAsset = null;
    _entityHelper = null;
    _instanceScope = null;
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
        const instanceObject = ReferencePool.acquire(EntityInstanceObject);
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
    _entityNodeByIdMap;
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
        const poolName = `Entity Instance Pool (${groupName})`;
        this._instancePool = objectPoolManager.hasObjectPool(EntityInstanceObject, poolName)
            ? objectPoolManager.getObjectPool(EntityInstanceObject, poolName)
            : objectPoolManager.createSingleSpawnObjectPool(EntityInstanceObject, poolName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority);
        this._entityList = new FLFrameworkLinkedList();
        this._entityNodeByIdMap = new Map();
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
            return this._entityNodeByIdMap.has(entityId);
        }
        for (let current = this._entityList.first; current != null; current = current.next) {
            if (current.value.entityAssetName === entityId) {
                return true;
            }
        }
        return false;
    }
    getEntity(entityId) {
        if (typeof entityId === "number") {
            return this._entityNodeByIdMap.get(entityId)?.value ?? null;
        }
        for (let current = this._entityList.first; current != null; current = current.next) {
            if (current.value.entityAssetName === entityId) {
                return current.value;
            }
        }
        return null;
    }
    getEntities(entityId, outList) {
        outList = outList || [];
        outList.length = 0;
        if (typeof entityId === "number") {
            const node = this._entityNodeByIdMap.get(entityId);
            if (node) {
                outList.push(node.value);
            }
        }
        else {
            for (let current = this._entityList.first; current != null; current = current.next) {
                if (current.value.entityAssetName === entityId) {
                    outList.push(current.value);
                }
            }
        }
        return outList;
    }
    getAllEntities(outList) {
        outList = outList || [];
        outList.length = 0;
        for (let current = this._entityList.first; current != null; current = current.next) {
            outList.push(current.value);
        }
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
        const node = this._entityList.addLast(entity);
        this._entityNodeByIdMap.set(entity.id, node);
    }
    /**
     * 从实体组移除实体。
     * @param entity 实体。
    */
    removeEntity(entity) {
        if (this._cachedNode && this._cachedNode.value === entity) {
            this._cachedNode = this._cachedNode.next;
        }
        const indexedNode = this._entityNodeByIdMap.get(entity.id);
        if (indexedNode && indexedNode.value === entity) {
            this._entityNodeByIdMap.delete(entity.id);
            this._entityList.remove(indexedNode);
            return;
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

class EntityInfo {
    _entity = null;
    _status = 0 /* EntityStatus.Unknown */;
    _parentEntity = null;
    _childEntities = [];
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

class HideEntityCompleteEventArgs extends FlFrameworkEventArgs {
    _entityId = 0;
    _entityAssetName = null;
    _entityGroup = null;
    _userData = null;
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
        const eventArgs = ReferencePool.acquire(HideEntityCompleteEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroup = entityGroup;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }
    clear() {
        this._entityId = 0;
        this._entityAssetName = null;
        this._entityGroup = null;
        this._userData = null;
    }
}

class ShowEntityDependencyAssetEventArgs extends FlFrameworkEventArgs {
    _entityId = 0;
    _entityAssetName = null;
    _entityGroupName = null;
    _dependencyAssetName = null;
    _loadedCount = 0;
    _totalCount = 0;
    _userData = null;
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
        const eventArgs = ReferencePool.acquire(ShowEntityDependencyAssetEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._dependencyAssetName = dependencyAssetName;
        eventArgs._loadedCount = loadedCount;
        eventArgs._totalCount = totalCount;
        eventArgs._userData = userData ?? null;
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

class ShowEntityFailureEventArgs extends FlFrameworkEventArgs {
    _entityId = 0;
    _entityAssetName = null;
    _entityGroupName = null;
    _userData = null;
    _errorMessage = null;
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
     * 创建显示实体失败事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体所属的实体组名称。
     * @param errorMessage 错误信息。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体失败事件。
     */
    static create(entityId, entityAssetName, entityGroupName, errorMessage, userData) {
        const eventArgs = ReferencePool.acquire(ShowEntityFailureEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._errorMessage = errorMessage;
        eventArgs._userData = userData ?? null;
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

class ShowEntitySuccessEventArgs extends FlFrameworkEventArgs {
    _entity = null;
    _duration = 0;
    _userData = null;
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
        const eventArgs = ReferencePool.acquire(ShowEntitySuccessEventArgs);
        eventArgs._entity = entity;
        eventArgs._duration = duration;
        eventArgs._userData = userData ?? null;
        return eventArgs;
    }
    clear() {
        this._entity = null;
        this._duration = 0;
        this._userData = null;
    }
}

class ShowEntityUpdateEventArgs extends FlFrameworkEventArgs {
    _entityId = 0;
    _entityAssetName = null;
    _entityGroupName = null;
    _userData = null;
    _progress = 0;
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
     * 创建显示实体进度更新事件。
     * @param entityId 实体编号。
     * @param entityAssetName 实体资源名称。
     * @param entityGroupName 实体所属的实体组名称。
     * @param progress 显示实体进度。
     * @param userData 用户自定义数据。
     * @returns 创建的显示实体进度更新事件。
     */
    static create(entityId, entityAssetName, entityGroupName, progress, userData) {
        const eventArgs = ReferencePool.acquire(ShowEntityUpdateEventArgs);
        eventArgs._entityId = entityId;
        eventArgs._entityAssetName = entityAssetName;
        eventArgs._entityGroupName = entityGroupName;
        eventArgs._progress = progress;
        eventArgs._userData = userData ?? null;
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
    _serialId = 0;
    _entityId = 0;
    _entityGroup = null;
    _userData = null;
    _entityAssetName = "";
    _prefabLoadConfig = null;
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
        info._userData = userData ?? null;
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
    _entityGroupList;
    _entityBeingLoadedMap;
    _entityToReleaseOnLoadSet;
    _entitySessionScopeMap;
    _showEntityAsyncPendingMap;
    _recycleQueue;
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
        this.priority = 20;
        this._entityInfoMap = new Map();
        this._entityGroupMap = new Map();
        this._entityGroupList = [];
        this._entityBeingLoadedMap = new Map();
        this._entityToReleaseOnLoadSet = new Set();
        this._entitySessionScopeMap = new Map();
        this._showEntityAsyncPendingMap = new Map();
        this._recycleQueue = new Queue();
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
    get diagnosticModuleId() {
        return "entity";
    }
    init() {
        this._isShutdown = false;
    }
    get entityCount() {
        return this._entityInfoMap.size;
    }
    get entityGroupCount() {
        return this._entityGroupMap.size;
    }
    showEntitySuccess = {
        add: (value) => {
            return this._showEntitySuccessEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntitySuccessEventHandler.unsubscribe(value);
        }
    };
    showEntityFailure = {
        add: (value) => {
            return this._showEntityFailureEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntityFailureEventHandler.unsubscribe(value);
        }
    };
    showEntityUpdate = {
        add: (value) => {
            return this._showEntityUpdateEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntityUpdateEventHandler.unsubscribe(value);
        }
    };
    showEntityDependencyAsset = {
        add: (value) => {
            return this._showEntityDependencyAssetEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._showEntityDependencyAssetEventHandler.unsubscribe(value);
        }
    };
    hideEntityComplete = {
        add: (value) => {
            return this._hideEntityCompleteEventHandler.subscribe(value);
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
        const groups = this._entityGroupList;
        for (let i = 0; i < groups.length; i++) {
            groups[i].update(elapseSeconds, realElapseSec);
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
            this._entityGroupList.length = 0;
            this._entityInfoMap.clear();
            this._entityBeingLoadedMap.clear();
            this._entityToReleaseOnLoadSet.clear();
            this._entitySessionScopeMap.clear();
            this.rejectAllShowEntityAsyncPending(new FlFrameworkException("Entity module destroyed."));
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
    setObjectPoolModule(objectPoolManager) {
        this.setObjectPoolManager(objectPoolManager);
    }
    setFLAssetManager(assetManager) {
        if (!assetManager) {
            throw new FlFrameworkException("FLAssetManager is invalid.");
        }
        this._assetManager = assetManager;
    }
    setAssetModule(assetManager) {
        this.setFLAssetManager(assetManager);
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
        return this._entityGroupMap.get(entityGroupName) ?? null;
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
        const createdGroup = new EntityGroup(entityGroupName, instanceAutoReleaseInterval, instanceCapacity, instanceExpireTime, instancePriority, entityGroupHelper, this._objectPoolManager);
        this._entityGroupMap.set(entityGroupName, createdGroup);
        this._entityGroupList.push(createdGroup);
        this.traceEntityEvent("entity.group.added", {
            entityGroupName,
            instanceAutoReleaseInterval,
            instanceCapacity,
            instanceExpireTime,
            instancePriority
        });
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
    dumpDiagnosticsSnapshot() {
        const groups = [];
        for (const entityGroup of this._entityGroupMap.values()) {
            groups.push({
                entityCount: entityGroup.entityCount,
                instanceAutoReleaseInterval: entityGroup.instanceAutoReleaseInterval,
                instanceCapacity: entityGroup.instanceCapacity,
                instanceExpireTime: entityGroup.instanceExpireTime,
                instancePriority: entityGroup.instancePriority,
                name: entityGroup.name
            });
        }
        groups.sort((a, b) => a.name.localeCompare(b.name));
        const entities = [];
        for (const entityInfo of this._entityInfoMap.values()) {
            const entity = entityInfo.entity;
            entities.push({
                assetName: entity.entityAssetName,
                bundleName: entity.bundleName,
                childEntityIds: entityInfo.getChildEntities().map((childEntity) => childEntity.id).sort((a, b) => a - b),
                entityId: entity.id,
                groupName: entity.entityGroup?.name ?? "",
                parentEntityId: entityInfo.parentEntity?.id ?? null,
                status: entityInfo.status
            });
        }
        entities.sort((a, b) => a.entityId - b.entityId);
        return {
            entities,
            entityCount: this._entityInfoMap.size,
            entityGroupCount: this._entityGroupMap.size,
            groups,
            loadingEntityCount: this._entityBeingLoadedMap.size,
            loadingEntityIds: Array.from(this._entityBeingLoadedMap.keys()).sort((a, b) => a - b),
            releaseOnLoadEntityCount: this._entityToReleaseOnLoadSet.size,
            releaseOnLoadEntityIds: Array.from(this._entityToReleaseOnLoadSet.values()).sort((a, b) => a - b)
        };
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
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceEntityEvent("entity.show.request", {
                bundleName: loadBundleName || "resources",
                entityAssetName,
                entityGroupName,
                entityId,
                prefabPath: loadPrefabPath
            });
        }
        const entityInstanceObject = entityGroup.spawnEntityInstanceObject(entityCacheAssetName);
        if (!entityInstanceObject) {
            //池子里没有，走资源加载逻辑
            let serialId = ++this._serialId;
            this._entityBeingLoadedMap.set(entityId, serialId);
            const pendingAsync = this._showEntityAsyncPendingMap.get(entityId);
            if (pendingAsync && pendingAsync.serialId === null) {
                pendingAsync.serialId = serialId;
            }
            const showEntityInfo = ShowEntityInfo.create(serialId, entityId, entityGroup, userData, entityAssetName, prefabLoadConfig);
            let loadCallbackInvoked = false;
            try {
                this._assetManager.loadPrefab(loadBundleName ?? "", loadPrefabPath, (handle) => {
                    loadCallbackInvoked = true;
                    const isSucceed = Boolean(handle?.isSucceed);
                    const loadedAsset = handle?.asset;
                    const loadedDuration = handle?.duration ?? 0;
                    const failStatus = handle?.status ?? 5 /* FLLoadAssetStatus.AssetError */;
                    const failMsg = handle?.error?.message ?? "Load entity failure.";
                    this.releaseAssetHandleSafely(handle);
                    if (isSucceed) {
                        this.loadAssetSuccessCallback(entityCacheAssetName, loadedAsset, loadedDuration, showEntityInfo);
                    }
                    else {
                        this.loadAssetFailureCallback(entityCacheAssetName, failStatus, failMsg, showEntityInfo);
                    }
                });
            }
            catch (error) {
                if (loadCallbackInvoked) {
                    throw error;
                }
                const errorMessage = error instanceof Error ? error.message : String(error);
                this.loadAssetFailureCallback(entityCacheAssetName, 5 /* FLLoadAssetStatus.AssetError */, errorMessage, showEntityInfo);
            }
            return;
        }
        this.internalShowEntity(entityId, entityAssetName, entityGroup, entityInstanceObject.target, false, 0, userData ?? null, prefabLoadConfig);
    }
    showEntityAsync(entityId, entityAssetName, entityGroupName, priority, userData) {
        return new Promise((resolve, reject) => {
            if (this._showEntityAsyncPendingMap.has(entityId)) {
                reject(new FlFrameworkException(`Entity id ${entityId} is already waiting for async show.`));
                return;
            }
            this._showEntityAsyncPendingMap.set(entityId, { serialId: null, reject, resolve });
            try {
                this.showEntity(entityId, entityAssetName, entityGroupName, priority, userData);
            }
            catch (error) {
                if (this._showEntityAsyncPendingMap.get(entityId)?.resolve === resolve) {
                    this._showEntityAsyncPendingMap.delete(entityId);
                }
                reject(error);
            }
        });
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
            const serialId = this._entityBeingLoadedMap.get(entityId);
            if (serialId != null) {
                this._entityToReleaseOnLoadSet.add(serialId);
            }
            this._entityBeingLoadedMap.delete(entityId);
            this.rejectShowEntityAsyncPending(entityId, new FlFrameworkException(`Entity id ${entityId} show was cancelled.`), serialId);
            this.traceEntityEvent("entity.load.cancelled", {
                entityId,
                serialId
            });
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
        for (const [entityId, serialId] of this._entityBeingLoadedMap.entries()) {
            this._entityToReleaseOnLoadSet.add(serialId);
            this.rejectShowEntityAsyncPending(entityId, new FlFrameworkException(`Entity id ${entityId} show was cancelled.`), serialId);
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
        let ancestorEntity = parentEntityInfo.parentEntity;
        while (ancestorEntity) {
            if (ancestorEntity.id === childEntityId) {
                throw new FlFrameworkException(`Can not attach child entity id ${childEntityId} to descendant entity id ${parentEntityId}.`);
            }
            ancestorEntity = this.getEntityInfo(ancestorEntity.id)?.parentEntity ?? null;
        }
        const _childEntity = childEntityInfo.entity;
        const _parentEntity = parentEntityInfo.entity;
        this.detachEntity(childEntity, userData);
        childEntityInfo.parentEntity = _parentEntity;
        parentEntityInfo.addChildEntity(_childEntity);
        _parentEntity.onAttached(_childEntity, userData);
        _childEntity.onAttachTo(_parentEntity, userData);
        this.traceEntityEvent("entity.attached", {
            childEntityId,
            parentEntityId
        });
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
        this.traceEntityEvent("entity.detached", {
            childEntityId,
            parentEntityId: parentEntity.id
        });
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
            const childEntity = parentEntityInfo.getChildEntity();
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
            entity.onShow(userData ?? undefined);
            entityInfo.status = 4 /* EntityStatus.Showed */;
            if (!this._showEntitySuccessEventHandler.isEmpty) {
                const showEntitySuccessEventArgs = ShowEntitySuccessEventArgs.create(entity, duration, userData);
                this._showEntitySuccessEventHandler.fire(this, showEntitySuccessEventArgs);
                ReferencePool.release(showEntitySuccessEventArgs);
            }
            this.resolveShowEntityAsyncPending(entityId, entity);
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceEntityEvent("entity.show.success", {
                    durationMs: duration,
                    entityAssetName,
                    entityGroupName: entityGroup.name,
                    entityId,
                    isNewInstance
                });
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
            this.rejectShowEntityAsyncPending(entityId, error);
            this.traceEntityEvent("entity.show.failure", {
                entityAssetName,
                entityGroupName: entityGroup.name,
                entityId,
                error: error instanceof Error ? error.message : String(error)
            }, "error");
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
            if (hasRuntimeProfilerTraceSinks()) {
                this.traceEntityEvent("entity.hide.complete", {
                    entityAssetName: entity.entityAssetName,
                    entityGroupName: entityGroup.name,
                    entityId: entity.id,
                    shutdown: this._isShutdown
                });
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
            if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
                this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
            }
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, new FlFrameworkException(`Entity id ${showEntityInfo.entityId} show was cancelled.`), showEntityInfo.serialId);
            this.traceEntityEvent("entity.load.cancelled", {
                assetName,
                entityAssetName: showEntityInfo.entityAssetName,
                entityGroupName: showEntityInfo.entityGroup.name,
                entityId: showEntityInfo.entityId,
                serialId: showEntityInfo.serialId
            });
            ReferencePool.release(showEntityInfo);
            this._entityHelper.releaseEntity(asset, null);
            return;
        }
        if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
            this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
        }
        this.traceEntityEvent("entity.load.success", {
            assetName,
            durationMs: duration,
            entityAssetName: showEntityInfo.entityAssetName,
            entityGroupName: showEntityInfo.entityGroup.name,
            entityId: showEntityInfo.entityId,
            serialId: showEntityInfo.serialId
        });
        let entityInstanceObject = null;
        let instanceScope = null;
        let rawEntityInstance = null;
        let instanceRegistered = false;
        try {
            instanceScope = this.createAssetScopeSafely(`entity-instance:${assetName}`);
            this.retainLoadedAssetSafely(asset, instanceScope);
            rawEntityInstance = this._entityHelper.instantiateEntity(asset);
            entityInstanceObject = EntityInstanceObject.create(assetName, asset, rawEntityInstance, this._entityHelper, instanceScope);
            if (!entityInstanceObject) {
                throw new FlFrameworkException(`Create entity instance object ${assetName} failed.`);
            }
            showEntityInfo.entityGroup.registerEntityInstanceObject(entityInstanceObject, true);
            instanceRegistered = true;
        }
        catch (error) {
            if (!instanceRegistered) {
                if (rawEntityInstance != null) {
                    try {
                        this._entityHelper.releaseEntity(asset, rawEntityInstance);
                    }
                    catch {
                    }
                }
                this.disposeAssetScopeSafely(instanceScope);
            }
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, error, showEntityInfo.serialId);
            ReferencePool.release(showEntityInfo);
            throw error;
        }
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
            if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
                this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
            }
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, new FlFrameworkException(`Entity id ${showEntityInfo.entityId} show was cancelled.`), showEntityInfo.serialId);
            ReferencePool.release(showEntityInfo);
            return;
        }
        if (this._entityBeingLoadedMap.get(showEntityInfo.entityId) === showEntityInfo.serialId) {
            this._entityBeingLoadedMap.delete(showEntityInfo.entityId);
        }
        const appendErrorMessage = `Load entity failure, asset name ${assetName}, status ${status}, error message ${errorMsg}.`;
        const failure = new FlFrameworkException(appendErrorMessage);
        this.traceEntityEvent("entity.load.failure", {
            assetName,
            entityAssetName: showEntityInfo.entityAssetName,
            entityGroupName: showEntityInfo.entityGroup.name,
            entityId: showEntityInfo.entityId,
            errorMsg,
            serialId: showEntityInfo.serialId,
            status
        }, "error");
        if (!this._showEntityFailureEventHandler.isEmpty) {
            const openUICtrlFailureEventArgs = ShowEntityFailureEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, appendErrorMessage, showEntityInfo.userData);
            this._showEntityFailureEventHandler.fire(this, openUICtrlFailureEventArgs);
            ReferencePool.release(openUICtrlFailureEventArgs);
            ReferencePool.release(showEntityInfo);
            this.rejectShowEntityAsyncPending(showEntityInfo.entityId, failure, showEntityInfo.serialId);
            return;
        }
        ReferencePool.release(showEntityInfo);
        this.rejectShowEntityAsyncPending(showEntityInfo.entityId, failure, showEntityInfo.serialId);
        throw failure;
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
            const showEntityDependencyAssetEventArgs = ShowEntityDependencyAssetEventArgs.create(showEntityInfo.entityId, assetName, showEntityInfo.entityGroup.name, dependencyAssetName, loadedCount, totalCount, showEntityInfo.userData);
            this._showEntityDependencyAssetEventHandler.fire(this, showEntityDependencyAssetEventArgs);
            ReferencePool.release(showEntityDependencyAssetEventArgs);
        }
    }
    drainRecycleQueue() {
        if (this._recycleQueue.size <= 0) {
            return;
        }
        let firstError = null;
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
            try {
                entity.onRecycle();
            }
            catch (error) {
                firstError ??= error;
            }
            entityInfo.status = 8 /* EntityStatus.Recycled */;
            try {
                entityGroup.unspawnEntity(entity);
            }
            catch (error) {
                firstError ??= error;
            }
            ReferencePool.release(entityInfo);
        }
        if (firstError !== null) {
            throw firstError;
        }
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
    resolveShowEntityAsyncPending(entityId, entity) {
        const pending = this._showEntityAsyncPendingMap.get(entityId);
        if (!pending) {
            return;
        }
        this._showEntityAsyncPendingMap.delete(entityId);
        pending.resolve(entity);
    }
    rejectShowEntityAsyncPending(entityId, reason, expectedSerialId) {
        const pending = this._showEntityAsyncPendingMap.get(entityId);
        if (!pending) {
            return;
        }
        if (expectedSerialId !== undefined && pending.serialId !== null && pending.serialId !== expectedSerialId) {
            return;
        }
        this._showEntityAsyncPendingMap.delete(entityId);
        pending.reject(reason);
    }
    rejectAllShowEntityAsyncPending(reason) {
        for (const entityId of Array.from(this._showEntityAsyncPendingMap.keys())) {
            this.rejectShowEntityAsyncPending(entityId, reason);
        }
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
    releaseAssetHandleSafely(handle) {
        if (!handle || typeof handle !== "object" || typeof handle.clear !== "function") {
            return;
        }
        try {
            ReferencePool.release(handle);
        }
        catch {
            // Custom test helpers may pass non-pooled handles.
        }
    }
    traceEntityEvent(name, data, severity = "info") {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "entity",
            data,
            name,
            ownerId: String(data.entityId ?? data.childEntityId ?? data.entityGroupName ?? name),
            ownerType: data.entityId != null || data.childEntityId != null ? "entity" : "entity-group",
            severity,
            source: "EntityModule",
            tags: ["entity"]
        });
    }
}

var index$k = /*#__PURE__*/Object.freeze({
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

var index$j = /*#__PURE__*/Object.freeze({
    __proto__: null,
    EntityGroup: EntityGroup,
    EntityInfo: EntityInfo,
    EntityInstanceObject: EntityInstanceObject,
    EntityModule: EntityModule,
    event: index$k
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
    get diagnosticModuleId() {
        return "procedure";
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
        FLLogger.info(`[framework][procedure] start ${procedureType.name}`);
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "procedure.start.request",
            ownerId: procedureType.name,
            ownerType: "procedure",
            source: "ProcedureModule",
            tags: ["procedure"],
            data: {
                procedureName: procedureType.name
            }
        });
        this._procedureFsm.start(procedureType);
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "procedure.started",
            ownerId: procedureType.name,
            ownerType: "procedure",
            source: "ProcedureModule",
            tags: ["procedure"],
            data: {
                procedureName: procedureType.name
            }
        });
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
     * @returns 流程实例，不存在时返回 `null`。
     */
    getProcedure(procedureType) {
        this.ensureInitialized();
        return this._procedureFsm.getState(procedureType) ?? null;
    }
    /**
     * 导出当前流程模块诊断快照。
     * 该方法只读取状态，不会触发流程初始化或状态切换。
     */
    dumpDiagnosticsSnapshot() {
        if (!this._procedureFsm) {
            return {
                currentProcedureName: null,
                currentProcedureStayTime: 0,
                initialized: false,
                procedureCount: 0,
                procedures: [],
                running: false
            };
        }
        const currentProcedure = this._procedureFsm.currentState;
        const currentProcedureName = currentProcedure?.constructor.name ?? null;
        const procedures = this._procedureFsm.getAllStates()
            .map((state) => ({
            current: state === currentProcedure,
            name: state.constructor.name
        }))
            .sort((a, b) => a.name.localeCompare(b.name));
        return {
            currentProcedureName,
            currentProcedureStayTime: this._procedureFsm.isRunning ? this._procedureFsm.currentStateTime : 0,
            initialized: true,
            procedureCount: procedures.length,
            procedures,
            running: this._procedureFsm.isRunning
        };
    }
    update(elapseSeconds, realElapseSec) {
        if (FLFrameworkLaunch.isUpdating && this._fsmManager && FLFrameworkLaunch.tryGetModule(FsmModule) === this._fsmManager) {
            // FsmModule 已在同一轮 FLFrameworkLaunch.update 中驱动过 _procedureFsm，避免每帧双倍轮询。
            return;
        }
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
        FLLogger.info(`[framework][procedure] initialize with ${procedures.map(procedure => procedure.constructor.name).join(", ")}`);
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
        recordRuntimeProfilerTimelineEvent({
            category: "procedure",
            name: "procedure.initialized",
            ownerId: "ProcedureModule",
            ownerType: "procedure-module",
            source: "ProcedureModule",
            tags: ["procedure"],
            data: {
                procedureCount: procedures.length,
                procedures: procedures.map((procedure) => procedure.constructor.name)
            }
        });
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

var index$i = /*#__PURE__*/Object.freeze({
    __proto__: null,
    ProcedureBase: ProcedureBase,
    ProcedureModule: ProcedureModule
});

/*
 * @Author: Feeling
 * @Date: 2025-06-17 17:02:34
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\http\http-base-result.ts
 * @Description: HTTP 结果引用池对象
 */
class HttpBaseResult {
    status = 0;
    httpStatus;
    statusText = "";
    data = null;
    headers = null;
    expire;
    static create(status, statusText, data, httpStatus) {
        const result = ReferencePool.acquire(HttpBaseResult);
        result.status = status;
        result.httpStatus = httpStatus;
        result.statusText = statusText;
        result.data = data;
        return result;
    }
    clear() {
        this.status = 0;
        this.httpStatus = undefined;
        this.statusText = null;
        this.data = null;
        this.headers = null;
        this.expire = undefined;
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
/*#__PURE__*/ (function (HttpCodeEnum) {
    HttpCodeEnum[HttpCodeEnum["SUCCESS"] = 0] = "SUCCESS";
    HttpCodeEnum[HttpCodeEnum["StatusError"] = 201] = "StatusError";
    /**
     * 响应或网络传输异常。
     */
    HttpCodeEnum[HttpCodeEnum["ResponseError"] = 301] = "ResponseError";
    /**
     * 响应异常（保留历史拼写兼容）。
     * @deprecated 请改用 `HttpCodeEnum.ResponseError`。
     */
    HttpCodeEnum[HttpCodeEnum["ResopnseError"] = 301] = "ResopnseError";
    HttpCodeEnum[HttpCodeEnum["TimeOutError"] = 302] = "TimeOutError";
    HttpCodeEnum[HttpCodeEnum["AbortError"] = 303] = "AbortError";
})(HttpCodeEnum || (HttpCodeEnum = {}));

/**
 * 基于宿主 `XMLHttpRequest` 的默认 HTTP 传输后端。
 * 若运行环境不存在全局 `XMLHttpRequest`（例如纯 GodotJS 或小游戏无适配层环境），不会在模块加载期崩溃，
 * 而是在发起请求时返回明确的 `HttpCodeEnum.ResopnseError` 错误结果。
 */
class XhrHttpTransportBackend {
    /**
     * 发送单次 XHR 请求。
     * @param request 传输请求参数。
     * @returns 支持 abort 的传输执行对象。
     */
    send(request) {
        const XhrCtor = globalThis.XMLHttpRequest;
        if (typeof XhrCtor !== "function") {
            return {
                promise: Promise.resolve({
                    status: HttpCodeEnum.ResponseError,
                    httpStatus: 0,
                    statusText: "XMLHttpRequest is not available in current runtime. Configure HttpModule.setTransportBackend() instead.",
                    headers: {},
                    data: null
                })
            };
        }
        let xhr = null;
        let finished = false;
        const promise = new Promise((resolve) => {
            const failRequest = (error) => {
                if (finished) {
                    return;
                }
                finished = true;
                resolve({
                    status: HttpCodeEnum.ResponseError,
                    httpStatus: 0,
                    statusText: error instanceof Error ? error.message : String(error),
                    headers: {},
                    data: null
                });
            };
            try {
                xhr = new XhrCtor();
                const requestMethod = request.method || "GET";
                const requestResponseType = request.responseType || "json";
                const requestHeaders = { ...(request.headers || {}) };
                const finishRequest = (status) => {
                    if (finished || !xhr) {
                        return;
                    }
                    try {
                        const { response: parsed, parseFailed } = this.parseXhrResponse(xhr, requestResponseType);
                        parsed.status = status === HttpCodeEnum.SUCCESS && parseFailed
                            ? HttpCodeEnum.ResponseError
                            : status;
                        if (status === HttpCodeEnum.SUCCESS && parseFailed) {
                            parsed.statusText = parsed.statusText || "Invalid JSON response.";
                        }
                        finished = true;
                        resolve(parsed);
                    }
                    catch (error) {
                        failRequest(error);
                    }
                };
                xhr.open(requestMethod, request.url, true);
                xhr.timeout = request.timeoutMs > 0 ? request.timeoutMs : 0;
                try {
                    xhr.responseType = requestResponseType === "document" ? "document"
                        : requestResponseType === "arraybuffer" ? "arraybuffer"
                            : requestResponseType === "blob" ? "blob" : "text";
                }
                catch {
                    xhr.responseType = "text";
                }
                const params = request.body;
                let payload = params;
                if (params != null) {
                    const isFormData = typeof FormData !== "undefined" && params instanceof FormData;
                    const isBlob = typeof Blob !== "undefined" && params instanceof Blob;
                    const isBinary = params instanceof ArrayBuffer || ArrayBuffer.isView(params);
                    if (isBinary) {
                        if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                            requestHeaders["Content-Type"] = "application/octet-stream";
                        }
                    }
                    else if (typeof params === "object" && !isFormData && !isBlob) {
                        if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                            requestHeaders["Content-Type"] = "application/json;charset=UTF-8";
                        }
                        payload = JSON.stringify(params);
                    }
                    else if (typeof params === "string" && !hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                        requestHeaders["Content-Type"] = "text/plain;charset=UTF-8";
                    }
                }
                for (const key of Object.keys(requestHeaders)) {
                    xhr.setRequestHeader(key, requestHeaders[key]);
                }
                xhr.onload = () => finishRequest(xhr.status >= 200 && xhr.status < 300 ? HttpCodeEnum.SUCCESS : HttpCodeEnum.StatusError);
                xhr.onerror = () => finishRequest(HttpCodeEnum.ResponseError);
                xhr.ontimeout = () => finishRequest(HttpCodeEnum.TimeOutError);
                xhr.onabort = () => finishRequest(HttpCodeEnum.AbortError);
                xhr.send(payload);
            }
            catch (error) {
                failRequest(error);
            }
        });
        return {
            promise,
            abort: () => {
                if (!finished && xhr) {
                    xhr.abort();
                }
            }
        };
    }
    parseXhrResponse(xhr, responseType) {
        const headers = {};
        const headerStr = xhr.getAllResponseHeaders();
        if (headerStr) {
            for (const line of headerStr.split(/\r?\n/)) {
                const index = line.indexOf(":");
                if (index > 0) {
                    headers[line.substring(0, index).trim()] = line.substring(index + 1).trim();
                }
            }
        }
        let data = null;
        let parseFailed = false;
        try {
            switch (responseType) {
                case "arraybuffer":
                    data = xhr.response;
                    break;
                case "blob":
                    data = typeof Blob !== "undefined"
                        ? new Blob([xhr.response], { type: headers["content-type"] || headers["Content-Type"] })
                        : xhr.response;
                    break;
                case "document":
                    data = xhr.responseXML;
                    break;
                case "text":
                    data = xhr.responseText;
                    break;
                default:
                    data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
                    break;
            }
        }
        catch {
            parseFailed = true;
            data = null;
        }
        return {
            parseFailed,
            response: {
                status: HttpCodeEnum.SUCCESS,
                httpStatus: xhr.status,
                statusText: xhr.statusText,
                headers,
                data
            }
        };
    }
}
function hasHeaderCaseInsensitive(headers, targetKey) {
    const normalized = targetKey.toLowerCase();
    return Object.keys(headers).some((key) => key.toLowerCase() === normalized);
}

class HttpModule extends FLFrameworkModule {
    _waitingQueue = new Queue();
    _responseCacheMap = new Map();
    _customCacheKeyMap = new Map();
    _pendingRequestMap = new Map();
    _activeAbortSet = new Set();
    _defaultTransportBackend = new XhrHttpTransportBackend();
    _transportBackend = null;
    _isDestroyed = false;
    _processingCount = 0;
    maxConnectionPerServer = 5;
    maxCacheEntries = 256;
    requestTimeout;
    init() {
        this._isDestroyed = false;
    }
    setTransportBackend(backend) {
        this._transportBackend = backend ?? null;
    }
    getTransportBackend() {
        return this._transportBackend ?? this._defaultTransportBackend;
    }
    onLowMemory(level) {
        if (level === "critical") {
            this.clearCache();
            return;
        }
        const now = Date.now();
        for (const [reqKey, snapshot] of Array.from(this._responseCacheMap.entries())) {
            if (snapshot.expire !== undefined && snapshot.expire <= now) {
                this.deleteCachedRequestKey(reqKey);
            }
        }
        const removeCount = Math.ceil(this._responseCacheMap.size / 2);
        for (let i = 0; i < removeCount; i++) {
            const oldestKey = this._responseCacheMap.keys().next().value;
            if (oldestKey === undefined) {
                break;
            }
            this.deleteCachedRequestKey(oldestKey);
        }
    }
    update(elapseSeconds, realElapseSec) {
        this.processQueue();
    }
    destroy() {
        this._isDestroyed = true;
        while (this._waitingQueue.size > 0) {
            const pending = this._waitingQueue.dequeue();
            if (pending && !pending.started) {
                pending.resolve(this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule destroyed before request started."));
            }
        }
        for (const abort of Array.from(this._activeAbortSet)) {
            try {
                abort();
            }
            catch {
                // Ignore transport abort failures during module teardown.
            }
        }
        this._activeAbortSet.clear();
        this._pendingRequestMap.clear();
        this.clearCache();
        this._processingCount = 0;
        this._transportBackend = null;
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
        this.deleteCachedRequestKey(key);
        const mappedKeys = this._customCacheKeyMap.get(key);
        if (mappedKeys) {
            for (const requestKey of mappedKeys) {
                this._responseCacheMap.delete(requestKey);
            }
            this._customCacheKeyMap.delete(key);
        }
    }
    clearCache() {
        this._responseCacheMap.clear();
        this._customCacheKeyMap.clear();
    }
    storeCachedSnapshot(requestKey, snapshot, cacheKey) {
        const maxEntries = Math.max(0, Math.floor(this.maxCacheEntries));
        if (maxEntries <= 0) {
            return;
        }
        if (this._responseCacheMap.has(requestKey)) {
            this._responseCacheMap.delete(requestKey);
        }
        this._responseCacheMap.set(requestKey, snapshot);
        if (cacheKey) {
            let mappedSet = this._customCacheKeyMap.get(cacheKey);
            if (!mappedSet) {
                mappedSet = new Set();
                this._customCacheKeyMap.set(cacheKey, mappedSet);
            }
            mappedSet.add(requestKey);
        }
        while (this._responseCacheMap.size > maxEntries) {
            const oldestKey = this._responseCacheMap.keys().next().value;
            if (oldestKey === undefined) {
                break;
            }
            this.deleteCachedRequestKey(oldestKey);
        }
    }
    deleteCachedRequestKey(requestKey) {
        if (!this._responseCacheMap.delete(requestKey)) {
            return;
        }
        for (const [customKey, keySet] of this._customCacheKeyMap) {
            if (keySet.delete(requestKey) && keySet.size === 0) {
                this._customCacheKeyMap.delete(customKey);
            }
        }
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
        const shouldDedupe = Boolean(dedupe);
        const existingPendingSnapshot = shouldDedupe ? this._pendingRequestMap.get(requestKey) : undefined;
        if (existingPendingSnapshot) {
            return existingPendingSnapshot.then(snapshot => this.snapshotToResult(snapshot));
        }
        if (cache) {
            const cached = this._responseCacheMap.get(requestKey);
            if (cached && cached.expire && cached.expire > Date.now()) {
                return Promise.resolve(this.snapshotToResult(cached));
            }
            if (cached) {
                this.deleteCachedRequestKey(requestKey);
            }
        }
        let resolveRequest;
        const requestPromise = new Promise((resolve) => {
            resolveRequest = resolve;
        });
        const pending = {
            deduped: shouldDedupe,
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
                    this.storeCachedSnapshot(requestKey, snapshot, cacheKey);
                }
                return snapshot;
            }
            finally {
                ReferencePool.release(result);
            }
        });
        pending.snapshotPromise = sharedSnapshotPromise;
        if (shouldDedupe) {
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
        }).catch((error) => {
            pending.resolve(this.createFailureResult(HttpCodeEnum.ResponseError, error instanceof Error ? error.message : String(error)));
        }).finally(() => {
            if (pending.deduped && this._pendingRequestMap.get(pending.key) === pending.snapshotPromise) {
                this._pendingRequestMap.delete(pending.key);
            }
            this._processingCount = Math.max(0, this._processingCount - 1);
            if (!this._isDestroyed) {
                this.processQueue();
            }
        });
    }
    async executeRequest(url, method, responseType, params, headers, timeout) {
        const backend = this.getTransportBackend();
        const requestMethod = method || "GET";
        const requestResponseType = responseType || "json";
        const requestHeaders = headers ? { ...headers } : {};
        const timeoutMs = timeout ?? this.requestTimeout ?? 0;
        let abortCallback;
        try {
            const rawExecution = backend.send({
                url,
                method: requestMethod,
                responseType: requestResponseType,
                body: params,
                headers: requestHeaders,
                timeoutMs
            });
            const execution = isTransportExecution(rawExecution)
                ? rawExecution
                : { promise: rawExecution };
            abortCallback = execution.abort;
            if (abortCallback) {
                if (this._isDestroyed) {
                    abortCallback();
                    return this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule has been destroyed.");
                }
                this._activeAbortSet.add(abortCallback);
            }
            const transportResponse = await execution.promise;
            return this.transportResponseToResult(transportResponse);
        }
        catch (error) {
            return this.createFailureResult(HttpCodeEnum.ResponseError, error instanceof Error ? error.message : String(error));
        }
        finally {
            if (abortCallback) {
                this._activeAbortSet.delete(abortCallback);
            }
        }
    }
    transportResponseToResult(response) {
        const result = HttpBaseResult.create(response.status, response.statusText ?? "", response.data, response.httpStatus);
        result.headers = response.headers ? { ...response.headers } : {};
        return result;
    }
    resultToSnapshot(result) {
        return {
            data: result.data,
            expire: result.expire,
            headers: result.headers ? { ...result.headers } : {},
            httpStatus: result.httpStatus,
            status: result.status,
            statusText: result.statusText
        };
    }
    snapshotToResult(snapshot) {
        const result = HttpBaseResult.create(snapshot.status, snapshot.statusText, snapshot.data, snapshot.httpStatus);
        result.headers = snapshot.headers ? { ...snapshot.headers } : {};
        result.expire = snapshot.expire;
        return result;
    }
    createFailureResult(status, statusText) {
        const result = HttpBaseResult.create(status, statusText, null, 0);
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
            return `ArrayBuffer:${value.byteLength}:${hashBytes(new Uint8Array(value))}`;
        }
        if (ArrayBuffer.isView(value)) {
            const viewBytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
            return `${value.constructor.name}:${value.byteOffset}:${value.byteLength}:${hashBytes(viewBytes)}`;
        }
        const entries = Object.keys(value)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${this.serializeKeyPart(value[key], seen)}`);
        return `{${entries.join(",")}}`;
    }
}
function hashBytes(bytes) {
    let hash = 0x811c9dc5;
    const limit = Math.min(bytes.byteLength, 4096);
    for (let i = 0; i < limit; i++) {
        hash ^= bytes[i];
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16);
}
function isTransportExecution(value) {
    return typeof value === "object"
        && value !== null
        && "promise" in value
        && typeof value.promise?.then === "function";
}

class HttpBaseRequest {
    method;
    headers;
    data;
    timeout;
    responseType;
    URL = "";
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
        this.method = undefined;
        this.headers = undefined;
        this.data = undefined;
        this.timeout = undefined;
        this.responseType = undefined;
    }
}

/*
 * @Author: Feeling
 * @Date: 2025-06-17 18:02:39
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\http\index.ts
 * @Description: HTTP 模块公开导出
 */

var index$h = /*#__PURE__*/Object.freeze({
    __proto__: null,
    HttpBaseRequest: HttpBaseRequest,
    HttpBaseResult: HttpBaseResult,
    get HttpCodeEnum () { return HttpCodeEnum; },
    HttpModule: HttpModule,
    XhrHttpTransportBackend: XhrHttpTransportBackend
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
/*#__PURE__*/ (function (NetMessageType) {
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

var index$g = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BaseMessageReceiveBodyHandler: BaseMessageReceiveBodyHandler,
    BaseMessageReceiveHeaderHandler: BaseMessageReceiveHeaderHandler,
    BaseMessageSendHandler: BaseMessageSendHandler
});

class BaseNetworkChannelHelper {
    _channel = null;
    get binaryType() {
        return "arraybuffer";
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
 * @Date: 2025-06-20 17:52:31
 * @LastEditTime: 2025-06-20 17:52:39
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\enum\address-family.ts
 * @Description: 网络地址类型。
 */
var AddressFamily;
/*#__PURE__*/ (function (AddressFamily) {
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
/*#__PURE__*/ (function (NetChannelCloseSource) {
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
/*#__PURE__*/ (function (NetChannelState) {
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
/*#__PURE__*/ (function (NetworkErrorCodeEnum) {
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

class NetMessageCMDHandler {
    static _constructorMapCache = null;
    static _messageMapCache = null;
    static get _constructorMap() {
        return (this._constructorMapCache ??= new Map());
    }
    static get _messageMap() {
        return (this._messageMapCache ??= new Map());
    }
    static addMessageCMDHandler(cmd, handler) {
        if (this._constructorMap.has(cmd)) {
            throw new FlFrameworkException(`请求协议Id重复==>当前ID:${cmd},已有ID类型:${handler.constructor.name}`);
        }
        this._constructorMap.set(cmd, handler);
        this._messageMap.set(handler, cmd);
    }
    static getMessageCMDByHandler(handler) {
        return this._messageMapCache?.get(handler.constructor);
    }
    static getMessageHandlerByCMD(cmd) {
        return this._constructorMapCache?.get(cmd);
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
    static _messageHandlerMapCache = null;
    static _constructorMapCache = null;
    static get _messageHandlerMap() {
        return (this._messageHandlerMapCache ??= new Map());
    }
    static get _constructorMap() {
        return (this._constructorMapCache ??= new Map());
    }
    static addHandler(handler) {
        if (!this._constructorMap.has(handler.constructor)) {
            this._constructorMap.set(handler.constructor, handler);
        }
    }
    static addMessageHandler(cmd, handler, funcName) {
        let funcList = this._messageHandlerMap.get(cmd);
        if (!funcList) {
            funcList = [];
            this._messageHandlerMap.set(cmd, funcList);
        }
        const alreadyExists = funcList.some((item) => item.target === handler && item.func === funcName);
        if (!alreadyExists) {
            funcList.push({ target: handler, func: funcName });
        }
    }
    static removeMessageHandler(cmd, handler, funcName) {
        const funcList = this._messageHandlerMap.get(cmd);
        if (!funcList || funcList.length === 0) {
            return false;
        }
        const beforeLength = funcList.length;
        for (let index = funcList.length - 1; index >= 0; index--) {
            const item = funcList[index];
            if (item.target === handler && (funcName === undefined || item.func === funcName)) {
                funcList.splice(index, 1);
            }
        }
        if (funcList.length === 0) {
            this._messageHandlerMap.delete(cmd);
        }
        return funcList.length !== beforeLength;
    }
    static removeHandlersByTarget(handler) {
        if (!handler) {
            return 0;
        }
        let removedCount = 0;
        for (const [cmd, funcList] of Array.from(this._messageHandlerMap.entries())) {
            for (let index = funcList.length - 1; index >= 0; index--) {
                if (funcList[index].target === handler) {
                    funcList.splice(index, 1);
                    removedCount++;
                }
            }
            if (funcList.length === 0) {
                this._messageHandlerMap.delete(cmd);
            }
        }
        if (this._constructorMap.get(handler.constructor) === handler) {
            this._constructorMap.delete(handler.constructor);
        }
        return removedCount;
    }
    static clear() {
        this._messageHandlerMap.clear();
        this._constructorMap.clear();
    }
    static getHandlerList(cmd, outList) {
        outList.length = 0;
        const list = this._messageHandlerMap.get(cmd);
        if (list) {
            for (let i = 0; i < list.length; i++) {
                outList.push(list[i]);
            }
        }
        return outList;
    }
}

/**
 * 网络层内部使用的 RPC 请求句柄实现。
 */
class NetRpcRequest {
    _task;
    _resolve = null;
    _reject = null;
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
        });
        if (timeout > 0 && typeof globalThis.setTimeout === "function") {
            this._timeoutTimer = globalThis.setTimeout(() => {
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
        const resolveFn = this._resolve;
        this._finalize();
        resolveFn?.(data);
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
        const rejectFn = this._reject;
        this._finalize();
        rejectFn?.(reason ?? new Error("Async task failed."));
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
    _finalize() {
        this._clearTimer();
        const cleanupFn = this._cleanup;
        this._cleanup = null;
        this._resolve = null;
        this._reject = null;
        cleanupFn?.();
    }
    _clearTimer() {
        if (this._timeoutTimer && typeof globalThis.clearTimeout === "function") {
            globalThis.clearTimeout(this._timeoutTimer);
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
            this._cleanupSocketBeforeReconnect();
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
     * 在发起新一轮连接前静默清理残留 socket，避免误标记为 Manual 关闭从而打断自动重连记录。
     */
    _cleanupSocketBeforeReconnect() {
        const previousSocket = this.socket;
        const wasActive = this.active;
        this.active = false;
        this.socket = null;
        if (previousSocket) {
            try {
                previousSocket.shutDown();
            }
            catch (error) {
                FLLogger.error("[framework][network] socket shutdown failed", error);
            }
            try {
                previousSocket.close();
            }
            catch (error) {
                FLLogger.error("[framework][network] socket close failed", error);
            }
        }
        this._resetChannelRuntimeState();
        this._releasePendingSendRequests();
        this._clearWaitRequests();
        this._releasePendingReceiveMessages();
        if (wasActive) {
            this._lastCloseSource = NetChannelCloseSource.Internal;
            this.setState(NetChannelState.Disconnected);
            this.onNetChannelClosed?.(this);
        }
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
            FLLogger.error("[framework][network] socket shutdown failed", error);
        }
        try {
            this.socket.close();
        }
        catch (error) {
            FLLogger.error("[framework][network] socket close failed", error);
        }
        finally {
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
     * 获取是否正在连接（当频道正在连接时为 `true`）。
     */
    isConnecting = false;
    _isDestroyed = false;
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
            const msg = this._sendMessagePoolQueue.dequeue();
            let serializeResult = false;
            try {
                serializeResult = this._processSendMessage(msg);
                if (!serializeResult) {
                    const serializeError = new FlFrameworkException("Serialized message failure.");
                    this._rejectWaitRequestForSendFailure(msg, serializeError);
                    if (!this.active) {
                        return;
                    }
                    if (this.onNetChannelError) {
                        this.onNetChannelError(this, NetworkErrorCodeEnum.SerializeError, "Serialized message failure.");
                        return;
                    }
                    throw serializeError;
                }
            }
            catch (error) {
                this._rejectWaitRequestForSendFailure(msg, error);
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
                const handlers = NetMessageHandler.getHandlerList(msg.messageId, this._messageHandlerList);
                try {
                    for (let i = 0; i < handlers.length; i++) {
                        const handler = handlers[i];
                        try {
                            handler.func.call(handler.target, msg.messageData);
                        }
                        catch (error) {
                            FLLogger.error(`_processReceive error:${handler.target.constructor.name}.${handler.func.name}`);
                        }
                    }
                }
                finally {
                    this._messageHandlerList.length = 0;
                }
                // 执行业务回调。
                // 已支持同步调用，这里不再额外提供回调包装形式，避免频繁创建匿名函数。
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                FLLogger.error(`_processReceive error:${errorMessage}`, error);
            }
            this._executionMessageLinkedList.removeFirst();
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
            const msg = this._executionMessageLinkedList.first.value;
            this._executionMessageLinkedList.removeFirst();
            if (msg) {
                ReferencePool.release(msg);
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
    destroy(isDestroy = true) {
        if (this._isDestroyed) {
            return;
        }
        if (isDestroy) {
            this.close();
            this._releasePendingSendRequests();
            this._networkChannelHelper?.shutDown();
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
        const maxSequence = 0x7fffffff;
        const maxAttempts = this._waitRequestMap.size + 2;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const sequence = this._nextRpcSequence;
            this._nextRpcSequence++;
            if (this._nextRpcSequence <= 0 || this._nextRpcSequence > maxSequence) {
                this._nextRpcSequence = 1;
            }
            if (!this._waitRequestMap.has(sequence)) {
                return sequence;
            }
        }
        return this._nextRpcSequence++;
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
    _rejectWaitRequestForSendFailure(request, reason) {
        if (!request || request.getMessageType() !== NetMessageType.Request) {
            return;
        }
        const sequence = request.getSequence();
        if (!sequence) {
            return;
        }
        const waitRequest = this._waitRequestMap.get(sequence);
        if (!waitRequest) {
            return;
        }
        this._waitRequestMap.delete(sequence);
        waitRequest.reject(reason ?? new FlFrameworkException("Send async message failure."));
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

const DEFAULT_HEADER_BYTES = 4;
const DEFAULT_MAX_FRAME_BYTES = 4 * 1024 * 1024;
const DEFAULT_INITIAL_BUFFER_BYTES = 4096;
/**
 * 纯 TypeScript 长度前缀流式拆包/封包器。
 * 具备自动紧凑化缓冲（避免高频 `slice` 分配）、粘包连续拆解、半包等待以及断线重连干净重置能力。
 */
class LengthPrefixedPacketFramer {
    _headerBytes;
    _littleEndian;
    _lengthIncludesHeader;
    _maxFrameBytes;
    _allowEmptyPayload;
    _initialBufferBytes;
    _buffer;
    _readOffset = 0;
    _writeOffset = 0;
    constructor(options = {}) {
        const headerBytes = options.headerBytes ?? DEFAULT_HEADER_BYTES;
        if (headerBytes !== 2 && headerBytes !== 4) {
            throw new FlFrameworkException(`Unsupported frame headerBytes: ${String(headerBytes)}. Expected 2 or 4.`);
        }
        const maxFrameBytes = options.maxFrameBytes ?? DEFAULT_MAX_FRAME_BYTES;
        if (!Number.isInteger(maxFrameBytes) || maxFrameBytes <= 0) {
            throw new FlFrameworkException(`Invalid maxFrameBytes: ${String(maxFrameBytes)}.`);
        }
        if (headerBytes === 2) {
            const maxUint16Payload = (options.lengthIncludesHeader ? 0xffff - 2 : 0xffff);
            this._maxFrameBytes = Math.min(maxFrameBytes, maxUint16Payload);
        }
        else {
            this._maxFrameBytes = maxFrameBytes;
        }
        const initialBufferBytes = Math.max(headerBytes * 2, options.initialBufferBytes ?? DEFAULT_INITIAL_BUFFER_BYTES);
        this._headerBytes = headerBytes;
        this._littleEndian = options.littleEndian === true;
        this._lengthIncludesHeader = options.lengthIncludesHeader === true;
        this._allowEmptyPayload = options.allowEmptyPayload === true;
        this._initialBufferBytes = initialBufferBytes;
        this._buffer = new Uint8Array(initialBufferBytes);
    }
    /** 当前尚未凑齐完整帧的缓存字节数。 */
    get pendingByteLength() {
        return this._writeOffset - this._readOffset;
    }
    /** 包头字节长度（2 或 4）。 */
    get headerBytes() {
        return this._headerBytes;
    }
    /**
     * 清空未完成的半包残留数据，并在经历峰值大包扩容后收缩回常规缓冲容量。
     */
    reset() {
        this._readOffset = 0;
        this._writeOffset = 0;
        if (this._buffer.byteLength > this._initialBufferBytes * 4) {
            this._buffer = new Uint8Array(this._initialBufferBytes);
        }
    }
    /**
     * 将单条业务数据包封装为带长度前缀的字节帧。
     * @param payload 待发送的原始消息负载。
     * @returns 包含长度包头与负载体的完整帧。
     */
    encodeFrame(payload) {
        const payloadBytes = toPayloadBytes(payload);
        const payloadLength = payloadBytes.byteLength;
        if (!this._allowEmptyPayload && payloadLength === 0) {
            throw new FlFrameworkException("Cannot encode empty network frame payload.");
        }
        if (payloadLength > this._maxFrameBytes) {
            throw new FlFrameworkException(`Outgoing frame payload (${payloadLength} bytes) exceeds maxFrameBytes (${this._maxFrameBytes}).`);
        }
        const declaredLength = this._lengthIncludesHeader
            ? payloadLength + this._headerBytes
            : payloadLength;
        const frame = new Uint8Array(this._headerBytes + payloadLength);
        if (this._headerBytes === 2) {
            if (this._littleEndian) {
                frame[0] = declaredLength & 0xff;
                frame[1] = (declaredLength >>> 8) & 0xff;
            }
            else {
                frame[0] = (declaredLength >>> 8) & 0xff;
                frame[1] = declaredLength & 0xff;
            }
        }
        else if (this._littleEndian) {
            frame[0] = declaredLength & 0xff;
            frame[1] = (declaredLength >>> 8) & 0xff;
            frame[2] = (declaredLength >>> 16) & 0xff;
            frame[3] = (declaredLength >>> 24) & 0xff;
        }
        else {
            frame[0] = (declaredLength >>> 24) & 0xff;
            frame[1] = (declaredLength >>> 16) & 0xff;
            frame[2] = (declaredLength >>> 8) & 0xff;
            frame[3] = declaredLength & 0xff;
        }
        frame.set(payloadBytes, this._headerBytes);
        return frame;
    }
    /**
     * 推入一段底层收到的字节流分片，并提取所有已就绪的完整业务负载帧。
     * @param chunk 底层 Socket 收到的字节流分片。
     * @param outFrames 可选复用的输出数组。
     * @returns 本次解出的完整业务负载帧列表（无完整帧时返回空数组）。
     */
    push(chunk, outFrames) {
        const frames = outFrames ?? [];
        frames.length = 0;
        const incoming = toPayloadBytes(chunk);
        const incomingLen = incoming.byteLength;
        if (incomingLen === 0) {
            return frames;
        }
        // Fast path: no pending bytes in internal buffer — decode complete frames directly from `incoming`
        // without copying complete frames into `this._buffer` first.
        if (this._readOffset === this._writeOffset) {
            this._readOffset = 0;
            this._writeOffset = 0;
            let cursor = 0;
            while (incomingLen - cursor >= this._headerBytes) {
                const declaredLength = this.readDeclaredLengthFrom(incoming, cursor);
                const payloadLength = this._lengthIncludesHeader
                    ? declaredLength - this._headerBytes
                    : declaredLength;
                if (payloadLength < 0 || (!this._allowEmptyPayload && payloadLength === 0)) {
                    this.reset();
                    throw new FlFrameworkException(`Invalid incoming frame length: declared=${declaredLength}, payload=${payloadLength}.`);
                }
                if (payloadLength > this._maxFrameBytes) {
                    this.reset();
                    throw new FlFrameworkException(`Incoming frame payload (${payloadLength} bytes) exceeds maxFrameBytes (${this._maxFrameBytes}).`);
                }
                const totalFrameBytes = this._headerBytes + payloadLength;
                if (incomingLen - cursor < totalFrameBytes) {
                    break;
                }
                const payloadStart = cursor + this._headerBytes;
                const payloadEnd = payloadStart + payloadLength;
                frames.push(incoming.slice(payloadStart, payloadEnd));
                cursor = payloadEnd;
            }
            if (cursor < incomingLen) {
                this.appendBytes(cursor === 0 ? incoming : incoming.subarray(cursor));
            }
            return frames;
        }
        this.appendBytes(incoming);
        while (this.pendingByteLength >= this._headerBytes) {
            const declaredLength = this.readDeclaredLengthFrom(this._buffer, this._readOffset);
            const payloadLength = this._lengthIncludesHeader
                ? declaredLength - this._headerBytes
                : declaredLength;
            if (payloadLength < 0 || (!this._allowEmptyPayload && payloadLength === 0)) {
                this.reset();
                throw new FlFrameworkException(`Invalid incoming frame length: declared=${declaredLength}, payload=${payloadLength}.`);
            }
            if (payloadLength > this._maxFrameBytes) {
                this.reset();
                throw new FlFrameworkException(`Incoming frame payload (${payloadLength} bytes) exceeds maxFrameBytes (${this._maxFrameBytes}).`);
            }
            const totalFrameBytes = this._headerBytes + payloadLength;
            if (this.pendingByteLength < totalFrameBytes) {
                break;
            }
            const payloadStart = this._readOffset + this._headerBytes;
            const payloadEnd = payloadStart + payloadLength;
            frames.push(this._buffer.slice(payloadStart, payloadEnd));
            this._readOffset = payloadEnd;
        }
        if (this._readOffset === this._writeOffset) {
            this._readOffset = 0;
            this._writeOffset = 0;
        }
        return frames;
    }
    readDeclaredLengthFrom(b, offset) {
        if (this._headerBytes === 2) {
            return this._littleEndian
                ? (b[offset] | (b[offset + 1] << 8))
                : ((b[offset] << 8) | b[offset + 1]);
        }
        return this._littleEndian
            ? ((b[offset] | (b[offset + 1] << 8) | (b[offset + 2] << 16) | (b[offset + 3] << 24)) >>> 0)
            : (((b[offset] << 24) | (b[offset + 1] << 16) | (b[offset + 2] << 8) | b[offset + 3]) >>> 0);
    }
    appendBytes(incoming) {
        if (this._readOffset === this._writeOffset) {
            this._readOffset = 0;
            this._writeOffset = 0;
        }
        const unread = this._writeOffset - this._readOffset;
        const requiredTotal = unread + incoming.byteLength;
        const tailSpace = this._buffer.byteLength - this._writeOffset;
        if (tailSpace < incoming.byteLength) {
            if (requiredTotal <= this._buffer.byteLength &&
                this._readOffset > 0 &&
                (unread === 0 || this._readOffset >= (this._buffer.byteLength >>> 1))) {
                this._buffer.copyWithin(0, this._readOffset, this._writeOffset);
                this._readOffset = 0;
                this._writeOffset = unread;
            }
            else {
                let nextCapacity = Math.max(this._buffer.byteLength, DEFAULT_INITIAL_BUFFER_BYTES);
                while (nextCapacity < requiredTotal) {
                    nextCapacity *= 2;
                }
                const nextBuffer = new Uint8Array(nextCapacity);
                if (unread > 0) {
                    nextBuffer.set(this._buffer.subarray(this._readOffset, this._writeOffset), 0);
                }
                this._buffer = nextBuffer;
                this._readOffset = 0;
                this._writeOffset = unread;
            }
        }
        this._buffer.set(incoming, this._writeOffset);
        this._writeOffset += incoming.byteLength;
    }
}
function toPayloadBytes(data) {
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
        return encodeUtf8(data);
    }
    throw new FlFrameworkException("Unsupported network frame payload type. Expected ArrayBuffer, ArrayBufferView, or string.");
}

/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:01:44
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\network\impl\websocket\web-net-socket.ts
 * @Description: 默认宿主 WebSocket 封装实现
 */
class WebNetSocket {
    _isConnecting = false;
    _socket;
    _connectTask = null;
    _address;
    _protocols;
    _isConnected = false;
    _binaryType = "arraybuffer";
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
        const WebSocketCtor = globalThis.WebSocket;
        if (typeof WebSocketCtor !== "function") {
            throw new FlFrameworkException("Global WebSocket is not available in current runtime. Configure NetworkModule.setSocketFactory() or pass socketFactory in createNetChannel options.");
        }
        this._isConnecting = true;
        this._connectTask = FLAsyncTask.create(false);
        this._socket = this._protocols !== undefined
            ? new WebSocketCtor(this._address, this._protocols)
            : new WebSocketCtor(this._address);
        this._socket.onopen = this.onOpen.bind(this);
        this._socket.onmessage = this.onMessage.bind(this);
        this._socket.onerror = this.onError.bind(this);
        this._socket.onclose = this.onClose.bind(this);
        try {
            this._socket.binaryType = this._binaryType;
        }
        catch {
            // Ignore custom socket implementations with read-only binaryType.
        }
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
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\network\impl\websocket\websocket-channel.ts
 * @Description: 面向完整数据帧（WebSocket / 小游戏 SocketTask 等）的网络通道实现。
 */
/**
 * 面向完整消息边界的数据包网络通道实现。
 * 默认使用 `WebNetSocket`，也可通过 `socketFactory` 注入微信/抖音小游戏 `SocketTask` 或自定义跨引擎传输层。
 */
class WebSocketChannel extends NetChannelBase {
    _socketFactory;
    constructor(channelId, networkChannelHelper, rpcTimeout = 5000, socketFactory) {
        super(channelId, networkChannelHelper, rpcTimeout);
        this._socketFactory = socketFactory ?? ((address, protocols) => new WebNetSocket(address, protocols));
    }
    /**
     * 连接到目标地址。
     * @param address 网络地址。
     * @param protocols 可选子协议。
     * @returns 连接是否成功建立。
     */
    async connect(address, protocols) {
        if (this.isConnecting) {
            return false;
        }
        this.isConnecting = true;
        const canConnect = await super.connect(address, protocols);
        if (this._isDestroyed || this.state === NetChannelState.Destroyed) {
            this.isConnecting = false;
            return false;
        }
        if (!canConnect) {
            this.isConnecting = false;
            this.setState(NetChannelState.Disconnected);
            return false;
        }
        try {
            this.socket = this._socketFactory(address, protocols);
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.setState(NetChannelState.Disconnected);
            this.isConnecting = false;
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SocketError, errorMessage);
                return false;
            }
            throw error;
        }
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
        this.socket.initHandler?.(undefined, this._onMessage.bind(this), this._onClose.bind(this));
        this._networkChannelHelper.prepareConnect();
        return this._connectAsync();
    }
    /**
     * 执行实际的异步连接流程。
     * @param userData 可选的连接附加数据。
     * @returns 连接是否成功。
     */
    async _connectAsync(userData) {
        const socket = this.socket;
        try {
            const connected = await socket.connectAsync();
            if (this._isDestroyed || this.state === NetChannelState.Destroyed) {
                this.isConnecting = false;
                if (socket) {
                    try {
                        socket.shutDown();
                    }
                    catch {
                    }
                    try {
                        socket.close();
                    }
                    catch {
                    }
                }
                if (this.socket === socket) {
                    this.socket = null;
                }
                return false;
            }
            if (!connected) {
                this.isConnecting = false;
                this.setState(NetChannelState.Disconnected);
                const isStillCurrentSocket = this.socket === socket;
                if (isStillCurrentSocket && socket) {
                    try {
                        socket.shutDown();
                    }
                    catch {
                    }
                    try {
                        socket.close();
                    }
                    catch {
                    }
                    this.socket = null;
                    this.onNetChannelError?.(this, NetworkErrorCodeEnum.ConnectError, "Connect failure.");
                }
                return false;
            }
            return this._onConnected(userData);
        }
        catch (error) {
            this.isConnecting = false;
            if (!this._isDestroyed && this.state !== NetChannelState.Destroyed) {
                this.setState(NetChannelState.Disconnected);
            }
            if (socket && (this.socket === socket || this._isDestroyed || this.state === NetChannelState.Destroyed)) {
                try {
                    socket.shutDown();
                }
                catch {
                }
                try {
                    socket.close();
                }
                catch {
                }
                if (this.socket === socket) {
                    this.socket = null;
                }
            }
            if (this._isDestroyed || this.state === NetChannelState.Destroyed) {
                return false;
            }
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
        this._releasePendingSendRequests();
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
            const data = this._transformOutgoingPacket(this._sendStream.getNetData());
            this.socket.send(data);
            return serializeResult;
        }
        finally {
            this._sendStream.reset();
        }
    }
    /**
     * 对序列化完成的单条逻辑包做传输层封装（子类如 `StreamNetChannel` 可在此添加长度包头）。
     * @param packetData 逻辑数据包。
     * @returns 交给底层 Socket 发送的数据。
     */
    _transformOutgoingPacket(packetData) {
        return packetData;
    }
    /**
     * 接收底层 Socket 回调的原始数据（子类如 `StreamNetChannel` 可覆写做粘包/半包拆帧）。
     * @param rawData 原始网络数据。
     */
    _onMessage(rawData) {
        this._dispatchCompletePacket(rawData);
    }
    /**
     * 处理一条已具备完整边界的逻辑数据包。
     * @param data 完整数据包字节或文本。
     */
    _dispatchCompletePacket(data) {
        let messageObject = null;
        let enqueued = false;
        try {
            this.receiveMsgCount++;
            let processSuccess = this._networkChannelHelper.deserializeMessageHeader(data);
            if (processSuccess) {
                let payloadData = data;
                if (this.messageReceiveHeaderHandler) {
                    payloadData = this.messageReceiveHeaderHandler.bodyData;
                    if (!this.messageReceiveHeaderHandler.errorCode && this.messageReceiveHeaderHandler.isCompressed && this.messageDecompressHandler) {
                        payloadData = this.messageDecompressHandler.handler(payloadData);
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
                    processSuccess = this._networkChannelHelper.deserializeMessageBody(payloadData, messageObject);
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
     * 处理底层连接关闭事件。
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
        if (wasConnecting || wasActive) {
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

/**
 * 面向字节流传输（TCP / KCP 流模式 / 原生 Socket 桥接）的长度前缀分帧网络通道。
 * 自动在发送端追加长度头，并在接收端处理粘包连续拆解、半包缓存等待、异常帧长度防护以及重连缓冲区清理。
 */
class StreamNetChannel extends WebSocketChannel {
    _framer;
    _reusableFrames = [];
    _reusableFramesInUse = false;
    constructor(channelId, networkChannelHelper, rpcTimeout = 5000, socketFactory, frameOptions) {
        super(channelId, networkChannelHelper, rpcTimeout, socketFactory);
        this._framer = new LengthPrefixedPacketFramer(frameOptions);
    }
    /** 当前流式拆包器中尚未凑齐完整帧的半包残留字节数。 */
    get pendingStreamByteLength() {
        return this._framer.pendingByteLength;
    }
    close() {
        this._framer.reset();
        super.close();
    }
    destroy(isDestroy = true) {
        if (isDestroy) {
            this._framer.reset();
        }
        super.destroy(isDestroy);
    }
    _onConnected(userData) {
        this._framer.reset();
        return super._onConnected(userData);
    }
    _onClose(ev) {
        this._framer.reset();
        super._onClose(ev);
    }
    _transformOutgoingPacket(packetData) {
        return this._framer.encodeFrame(packetData);
    }
    _onMessage(rawData) {
        const usePrimaryBuffer = !this._reusableFramesInUse;
        const targetFrames = usePrimaryBuffer ? this._reusableFrames : [];
        if (usePrimaryBuffer) {
            this._reusableFramesInUse = true;
        }
        try {
            const frames = this._framer.push(rawData, targetFrames);
            const count = frames.length;
            for (let i = 0; i < count; i++) {
                this._dispatchCompletePacket(frames[i]);
            }
        }
        catch (error) {
            this._framer.reset();
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, error instanceof Error ? error.message : String(error));
        }
        finally {
            targetFrames.length = 0;
            if (usePrimaryBuffer) {
                this._reusableFramesInUse = false;
            }
        }
    }
}

/**
 * 网络适配扩展层导出。
 * 该命名空间面向引擎适配器、协议扩展和高级接入代码，
 * 用于集中暴露网络子系统中偏底层但对适配层确实有价值的类型。
 */

var index$f = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BaseMessageReceiveBodyHandler: BaseMessageReceiveBodyHandler,
    BaseMessageReceiveHeaderHandler: BaseMessageReceiveHeaderHandler,
    BaseMessageSendHandler: BaseMessageSendHandler,
    BaseNetworkChannelHelper: BaseNetworkChannelHelper,
    LengthPrefixedPacketFramer: LengthPrefixedPacketFramer,
    NetChannelBase: NetChannelBase,
    NetMessageCMDHandler: NetMessageCMDHandler,
    NetMessageHandler: NetMessageHandler,
    NetRequestObject: NetRequestObject,
    NetResponseObject: NetResponseObject,
    NetSendStream: NetSendStream,
    StreamNetChannel: StreamNetChannel,
    StringNetworkChannelHelper: StringNetworkChannelHelper,
    WebNetSocket: WebNetSocket,
    WebSocketChannel: WebSocketChannel
});

var index$e = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BaseNetworkChannelHelper: BaseNetworkChannelHelper,
    StringNetworkChannelHelper: StringNetworkChannelHelper
});

/**
 * 网络消息基类。
 * 所有请求消息、推送消息和响应消息都可以围绕该抽象基类建立引用池生命周期。
 */
class IMessage {
}

class NetworkClosedEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    networkChannel = null;
    clear() {
        this.networkChannel = null;
    }
    constructor() {
        super();
        this.clear();
    }
    /**
     * 创建网络连接关闭事件。
     * @param networkChannel 网络频道。
     * @returns 网络连接关闭事件。
     */
    static create(networkChannel) {
        const eventArgs = ReferencePool.acquire(NetworkClosedEventArgs);
        eventArgs.networkChannel = networkChannel;
        return eventArgs;
    }
}

class NetworkConnectedEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    networkChannel = null;
    /**
     * 用户自定义数据。
     */
    userData = null;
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
     * @returns 网络连接事件。
     */
    static create(networkChannel, userData) {
        const eventArgs = ReferencePool.acquire(NetworkConnectedEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.userData = userData ?? null;
        return eventArgs;
    }
}

class NetworkErrorEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    networkChannel = null;
    errorCode = NetworkErrorCodeEnum.SocketError;
    errorMsg = null;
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
     * 创建网络错误事件。
     * @param networkChannel 网络频道。
     * @param errorCode 错误码。
     * @param message 错误信息。
     * @returns 网络错误事件。
     */
    static create(networkChannel, errorCode, message) {
        const eventArgs = ReferencePool.acquire(NetworkErrorEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.errorCode = errorCode;
        eventArgs.errorMsg = message;
        return eventArgs;
    }
}

class NetworkMissHeartBeatEventArgs extends GameEventArgs {
    /**
     * 网络频道。
     */
    networkChannel = null;
    /**
     * 丢失心跳的次数。
     */
    missCount = 0;
    clear() {
        this.networkChannel = null;
        this.missCount = 0;
    }
    constructor() {
        super();
        this.clear();
    }
    /**
     * 创建网络丢失心跳事件。
     * @param networkChannel 网络频道。
     * @param missCount 心跳包已丢失次数。
     * @returns 网络丢失心跳事件。
     */
    static create(networkChannel, missCount) {
        const eventArgs = ReferencePool.acquire(NetworkMissHeartBeatEventArgs);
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

var index$d = /*#__PURE__*/Object.freeze({
    __proto__: null,
    NetworkClosedEventArgs: NetworkClosedEventArgs,
    NetworkConnectedEventArgs: NetworkConnectedEventArgs,
    NetworkErrorEventArgs: NetworkErrorEventArgs,
    NetworkMissHeartBeatEventArgs: NetworkMissHeartBeatEventArgs
});

/*
 * @Author: Feeling
 * @Date: 2025-07-17 10:52:55
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\network\impl\network-module.ts
 * @Description: 网络模块实现。
 */
class NetworkModule extends FLFrameworkModule {
    _channelMap = new Map();
    _channelList = [];
    _pendingReconnectMap = new Map();
    _channelErrorMap = new Map();
    _reconnectGenerationMap = new Map();
    _networkConnectedEventHandler;
    _networkClosedEventHandler;
    _networkMissHeartBeatEventHandler;
    _networkErrorEventHandler;
    _reconnectPolicy = null;
    _socketFactory = null;
    get channelCount() {
        return this._channelMap.size;
    }
    get diagnosticModuleId() {
        return "network";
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
    setSocketFactory(socketFactory) {
        this._socketFactory = socketFactory ?? null;
    }
    getSocketFactory() {
        return this._socketFactory;
    }
    networkConnectedEvent = {
        add: (value) => {
            return this._networkConnectedEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkConnectedEventHandler.unsubscribe(value);
        }
    };
    networkClosedEvent = {
        add: (value) => {
            return this._networkClosedEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkClosedEventHandler.unsubscribe(value);
        }
    };
    networkMissHeartBeatEvent = {
        add: (value) => {
            return this._networkMissHeartBeatEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkMissHeartBeatEventHandler.unsubscribe(value);
        }
    };
    networkErrorEvent = {
        add: (value) => {
            return this._networkErrorEventHandler.subscribe(value);
        },
        remove: (value) => {
            this._networkErrorEventHandler.unsubscribe(value);
        }
    };
    update(elapseSeconds, realElapseSec) {
        const channels = this._channelList;
        for (let i = 0; i < channels.length; i++) {
            channels[i].update(elapseSeconds, realElapseSec);
        }
        if (this._pendingReconnectMap.size > 0) {
            this._updateReconnects(realElapseSec);
        }
    }
    destroy() {
        this.shutdown();
    }
    shutdown() {
        for (let i = 0; i < this._channelList.length; i++) {
            const channel = this._channelList[i];
            channel.onNetChannelConnected = undefined;
            channel.onNetChannelClosed = undefined;
            channel.onNetChannelMissedHeartBeat = undefined;
            channel.onNetChannelError = undefined;
            channel.destroy(true);
        }
        this._channelMap.clear();
        this._channelList.length = 0;
        this._pendingReconnectMap.clear();
        this._channelErrorMap.clear();
        this._reconnectGenerationMap.clear();
        this._networkConnectedEventHandler.clear();
        this._networkClosedEventHandler.clear();
        this._networkMissHeartBeatEventHandler.clear();
        this._networkErrorEventHandler.clear();
        this._socketFactory = null;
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
    dumpDiagnosticsSnapshot() {
        const pendingReconnects = Array.from(this._pendingReconnectMap.entries())
            .map(([channelId, record]) => this.createPendingReconnectDiagnosticsInfo(channelId, record))
            .sort((a, b) => a.channelId - b.channelId);
        const pendingReconnectMap = new Map();
        for (const item of pendingReconnects) {
            pendingReconnectMap.set(item.channelId, item);
        }
        const channels = Array.from(this._channelMap.values())
            .map((channel) => {
            const lastError = this._channelErrorMap.get(channel.channelId);
            const protocols = Array.isArray(channel.lastConnectProtocols)
                ? [...channel.lastConnectProtocols]
                : channel.lastConnectProtocols;
            return {
                active: channel.active,
                addressFamily: channel.addressFamily,
                channelId: channel.channelId,
                heartBeatIntervalSeconds: channel.heartBeatIntervalSeconds,
                heartBeatTimeoutSeconds: channel.heartBeatTimeoutSeconds,
                isConnected: channel.isConnected,
                isConnecting: channel.isConnecting,
                lastCloseSource: channel.lastCloseSource,
                lastConnectAddress: channel.lastConnectAddress,
                lastConnectProtocols: protocols,
                lastErrorCode: lastError?.errorCode ?? null,
                lastErrorMessage: lastError?.errorMsg ?? null,
                missedHeartBeatCount: channel.missedHeartBeatCount,
                pendingReconnect: pendingReconnectMap.get(channel.channelId) ?? null,
                pendingSendMsgCount: channel.hasSendMsgCount,
                receiveMsgCount: channel.receiveMsgCount,
                sendMsgCount: channel.sendMsgCount,
                state: channel.state
            };
        })
            .sort((a, b) => a.channelId - b.channelId);
        return {
            channelCount: this._channelMap.size,
            channels,
            pendingReconnectCount: pendingReconnects.length,
            pendingReconnects,
            reconnectPolicyEnabled: this._reconnectPolicy != null
        };
    }
    destroyNetChannel(channelId) {
        if (channelId == null) {
            return false;
        }
        const channel = this._channelMap.get(channelId);
        if (channel) {
            channel.onNetChannelConnected = undefined;
            channel.onNetChannelClosed = undefined;
            channel.onNetChannelMissedHeartBeat = undefined;
            channel.onNetChannelError = undefined;
            channel.destroy(true);
            const idx = this._channelList.indexOf(channel);
            if (idx >= 0) {
                this._channelList.splice(idx, 1);
            }
        }
        this._pendingReconnectMap.delete(channelId);
        this._channelErrorMap.delete(channelId);
        this._reconnectGenerationMap.delete(channelId);
        const removed = this._channelMap.delete(channelId);
        if (removed) {
            this.traceNetworkEvent("network.channel.destroyed", {
                channelId
            });
        }
        return removed;
    }
    createNetChannel(channelId, networkChannelHelper, rpcTimeout, options) {
        if (channelId == null) {
            throw new FlFrameworkException("channelId can not be null.");
        }
        if (!networkChannelHelper) {
            throw new FlFrameworkException("networkChannelHelper can not be null.");
        }
        if (this.hasNetChannel(channelId)) {
            throw new FlFrameworkException(`NetChannel ${channelId} already exists.`);
        }
        const channel = this.createNetChannelInstance(channelId, networkChannelHelper, rpcTimeout, options);
        channel.onNetChannelConnected = this._onNetChannelConnected.bind(this);
        channel.onNetChannelClosed = this._onNetChannelClosed.bind(this);
        channel.onNetChannelMissedHeartBeat = this._onNetChannelMissedHeartBeat.bind(this);
        channel.onNetChannelError = this._onNetChannelError.bind(this);
        this._channelMap.set(channelId, channel);
        this._channelList.push(channel);
        this.traceNetworkEvent("network.channel.created", {
            channelId,
            rpcTimeout,
            transportMode: options?.transportMode ?? "packet"
        });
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
     * 子类可覆写该方法，或通过 `options` / `setSocketFactory` 注入自定义传输与流式分帧模式。
     * @param channelId 通道编号。
     * @param networkChannelHelper 通道辅助器。
     * @param rpcTimeout RPC 超时时间。
     * @param options 可选传输层配置。
     * @returns 网络通道实例。
     */
    createNetChannelInstance(channelId, networkChannelHelper, rpcTimeout, options) {
        const socketFactory = options?.socketFactory ?? this._socketFactory ?? undefined;
        if (options?.transportMode === "stream") {
            return new StreamNetChannel(channelId, networkChannelHelper, rpcTimeout, socketFactory, options.frameOptions);
        }
        return new WebSocketChannel(channelId, networkChannelHelper, rpcTimeout, socketFactory);
    }
    _onNetChannelConnected(channel) {
        this._pendingReconnectMap.delete(channel.channelId);
        this._channelErrorMap.delete(channel.channelId);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.channel.connected", this.createChannelTraceData(channel));
        }
        const eventArgs = NetworkConnectedEventArgs.create(channel);
        this._networkConnectedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _onNetChannelClosed(channel) {
        this._scheduleReconnect(channel);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.channel.closed", this.createChannelTraceData(channel));
        }
        const eventArgs = NetworkClosedEventArgs.create(channel);
        this._networkClosedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _onNetChannelMissedHeartBeat(channel, missCount) {
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.heartbeat.missed", {
                ...this.createChannelTraceData(channel),
                missCount
            }, "warning");
        }
        const eventArgs = NetworkMissHeartBeatEventArgs.create(channel, missCount);
        this._networkMissHeartBeatEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _onNetChannelError(channel, errorCode, errorMsg) {
        this._channelErrorMap.set(channel.channelId, {
            errorCode,
            errorMsg: errorMsg ?? null
        });
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.channel.error", {
                ...this.createChannelTraceData(channel),
                errorCode,
                errorMsg
            }, "error");
        }
        const eventArgs = NetworkErrorEventArgs.create(channel, errorCode, errorMsg);
        this._networkErrorEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }
    _updateReconnects(realElapseSec) {
        if (!this._reconnectPolicy || this._pendingReconnectMap.size <= 0) {
            return;
        }
        let readyList = null;
        for (const [channelId, record] of this._pendingReconnectMap) {
            if (record.isConnecting) {
                continue;
            }
            record.remainingDelaySeconds -= realElapseSec;
            if (record.remainingDelaySeconds > 0) {
                continue;
            }
            readyList ??= [];
            readyList.push([channelId, record]);
        }
        if (readyList) {
            for (let i = 0; i < readyList.length; i++) {
                const [channelId, record] = readyList[i];
                void this._tryReconnect(channelId, record);
            }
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
            const currentGeneration = this._reconnectGenerationMap.get(channelId) ?? 0;
            if (!this._channelMap.has(channelId) || currentGeneration !== record.generation) {
                if (result) {
                    channel.close();
                }
                return;
            }
            if (result) {
                this._pendingReconnectMap.delete(channelId);
                return;
            }
            const currentRecord = this._pendingReconnectMap.get(channelId);
            if (currentRecord !== record) {
                return;
            }
            currentRecord.isConnecting = false;
            this._scheduleReconnect(channel, currentRecord.attempt + 1);
        }
        catch (error) {
            const currentGeneration = this._reconnectGenerationMap.get(channelId) ?? 0;
            const currentRecord = this._pendingReconnectMap.get(channelId);
            if (!this._channelMap.has(channelId) || currentGeneration !== record.generation || currentRecord !== record) {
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
        this.traceNetworkEvent("network.reconnect.scheduled", {
            ...this.createChannelTraceData(channel),
            attempt: nextAttempt,
            delaySeconds: delay
        }, nextAttempt > 1 ? "warning" : "info");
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
    createPendingReconnectDiagnosticsInfo(channelId, record) {
        return {
            attempt: record.attempt,
            channelId,
            generation: record.generation,
            isConnecting: record.isConnecting,
            remainingDelaySeconds: record.remainingDelaySeconds
        };
    }
    createChannelTraceData(channel) {
        return {
            active: channel.active,
            channelId: channel.channelId,
            closeSource: channel.lastCloseSource,
            isConnected: channel.isConnected,
            isConnecting: channel.isConnecting,
            pendingSendMsgCount: channel.hasSendMsgCount,
            receiveMsgCount: channel.receiveMsgCount,
            sendMsgCount: channel.sendMsgCount,
            state: channel.state
        };
    }
    traceNetworkEvent(name, data, severity = "info") {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "network",
            data,
            name,
            ownerId: String(data.channelId ?? name),
            ownerType: "network-channel",
            severity,
            source: "NetworkModule",
            tags: ["network"]
        });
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

var index$c = /*#__PURE__*/Object.freeze({
    __proto__: null,
    get AddressFamily () { return AddressFamily; },
    BaseMessageReceiveBodyHandler: BaseMessageReceiveBodyHandler,
    BaseMessageReceiveHeaderHandler: BaseMessageReceiveHeaderHandler,
    BaseMessageSendHandler: BaseMessageSendHandler,
    IMessage: IMessage,
    LengthPrefixedPacketFramer: LengthPrefixedPacketFramer,
    NetChannelBase: NetChannelBase,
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
    StreamNetChannel: StreamNetChannel,
    WebNetSocket: WebNetSocket,
    WebSocketChannel: WebSocketChannel,
    adapter: index$f,
    cmd: cmd,
    event: index$d,
    handler: index$g,
    helper: index$e,
    message: message,
    netDecorator: netDecorator,
    resolveNetMessageSequence: resolveNetMessageSequence,
    resolveNetMessageType: resolveNetMessageType
});

/** 本地化语言类型枚举。 */
var LanguageType;
/*#__PURE__*/ (function (LanguageType) {
    /** 未指定语言类型。 */
    LanguageType[LanguageType["Unspecified"] = 0] = "Unspecified";
    /** 南非荷兰语。 */
    LanguageType[LanguageType["Afrikaans"] = 1] = "Afrikaans";
    /** 阿尔巴尼亚语。 */
    LanguageType[LanguageType["Albanian"] = 2] = "Albanian";
    /** 阿拉伯语。 */
    LanguageType[LanguageType["Arabic"] = 3] = "Arabic";
    /** 巴斯克语。 */
    LanguageType[LanguageType["Basque"] = 4] = "Basque";
    /** 白俄罗斯语。 */
    LanguageType[LanguageType["Belarusian"] = 5] = "Belarusian";
    /** 保加利亚语。 */
    LanguageType[LanguageType["Bulgarian"] = 6] = "Bulgarian";
    /** 加泰罗尼亚语。 */
    LanguageType[LanguageType["Catalan"] = 7] = "Catalan";
    /** 简体中文。 */
    LanguageType[LanguageType["ChineseSimplified"] = 8] = "ChineseSimplified";
    /** 繁体中文。 */
    LanguageType[LanguageType["ChineseTraditional"] = 9] = "ChineseTraditional";
    /** 克罗地亚语。 */
    LanguageType[LanguageType["Croatian"] = 10] = "Croatian";
    /** 捷克语。 */
    LanguageType[LanguageType["Czech"] = 11] = "Czech";
    /** 丹麦语。 */
    LanguageType[LanguageType["Danish"] = 12] = "Danish";
    /** 荷兰语。 */
    LanguageType[LanguageType["Dutch"] = 13] = "Dutch";
    /** 英语。 */
    LanguageType[LanguageType["English"] = 14] = "English";
    /** 爱沙尼亚语。 */
    LanguageType[LanguageType["Estonian"] = 15] = "Estonian";
    /** 法罗语。 */
    LanguageType[LanguageType["Faroese"] = 16] = "Faroese";
    /** 芬兰语。 */
    LanguageType[LanguageType["Finnish"] = 17] = "Finnish";
    /** 法语。 */
    LanguageType[LanguageType["French"] = 18] = "French";
    /** 格鲁吉亚语。 */
    LanguageType[LanguageType["Georgian"] = 19] = "Georgian";
    /** 德语。 */
    LanguageType[LanguageType["German"] = 20] = "German";
    /** 希腊语。 */
    LanguageType[LanguageType["Greek"] = 21] = "Greek";
    /** 希伯来语。 */
    LanguageType[LanguageType["Hebrew"] = 22] = "Hebrew";
    /** 匈牙利语。 */
    LanguageType[LanguageType["Hungarian"] = 23] = "Hungarian";
    /** 冰岛语。 */
    LanguageType[LanguageType["Icelandic"] = 24] = "Icelandic";
    /** 印度尼西亚语。 */
    LanguageType[LanguageType["Indonesian"] = 25] = "Indonesian";
    /** 意大利语。 */
    LanguageType[LanguageType["Italian"] = 26] = "Italian";
    /** 日语。 */
    LanguageType[LanguageType["Japanese"] = 27] = "Japanese";
    /** 韩语。 */
    LanguageType[LanguageType["Korean"] = 28] = "Korean";
    /** 拉脱维亚语。 */
    LanguageType[LanguageType["Latvian"] = 29] = "Latvian";
    /** 立陶宛语。 */
    LanguageType[LanguageType["Lithuanian"] = 30] = "Lithuanian";
    /** 马其顿语。 */
    LanguageType[LanguageType["Macedonian"] = 31] = "Macedonian";
    /** 马拉雅拉姆语。 */
    LanguageType[LanguageType["Malayalam"] = 32] = "Malayalam";
    /** 挪威语。 */
    LanguageType[LanguageType["Norwegian"] = 33] = "Norwegian";
    /** 波斯语。 */
    LanguageType[LanguageType["Persian"] = 34] = "Persian";
    /** 波兰语。 */
    LanguageType[LanguageType["Polish"] = 35] = "Polish";
    /** 巴西葡萄牙语。 */
    LanguageType[LanguageType["PortugueseBrazil"] = 36] = "PortugueseBrazil";
    /** 葡萄牙葡萄牙语。 */
    LanguageType[LanguageType["PortuguesePortugal"] = 37] = "PortuguesePortugal";
    /** 罗马尼亚语。 */
    LanguageType[LanguageType["Romanian"] = 38] = "Romanian";
    /** 俄语。 */
    LanguageType[LanguageType["Russian"] = 39] = "Russian";
    /** 塞尔维亚-克罗地亚语。 */
    LanguageType[LanguageType["SerboCroatian"] = 40] = "SerboCroatian";
    /** 塞尔维亚西里尔字母。 */
    LanguageType[LanguageType["SerbianCyrillic"] = 41] = "SerbianCyrillic";
    /** 塞尔维亚拉丁字母。 */
    LanguageType[LanguageType["SerbianLatin"] = 42] = "SerbianLatin";
    /** 斯洛伐克语。 */
    LanguageType[LanguageType["Slovak"] = 43] = "Slovak";
    /** 斯洛文尼亚语。 */
    LanguageType[LanguageType["Slovenian"] = 44] = "Slovenian";
    /** 西班牙语。 */
    LanguageType[LanguageType["Spanish"] = 45] = "Spanish";
    /** 瑞典语。 */
    LanguageType[LanguageType["Swedish"] = 46] = "Swedish";
    /** 泰语。 */
    LanguageType[LanguageType["Thai"] = 47] = "Thai";
    /** 土耳其语。 */
    LanguageType[LanguageType["Turkish"] = 48] = "Turkish";
    /** 乌克兰语。 */
    LanguageType[LanguageType["Ukrainian"] = 49] = "Ukrainian";
    /** 越南语。 */
    LanguageType[LanguageType["Vietnamese"] = 50] = "Vietnamese";
})(LanguageType || (LanguageType = {}));

class LocalizationLanguageChangedEventArgs extends FlFrameworkEventArgs {
    _previousLanguage = LanguageType.Unspecified;
    _currentLanguage = LanguageType.Unspecified;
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
        this._previousLanguage = LanguageType.Unspecified;
        this._currentLanguage = LanguageType.Unspecified;
    }
}

const VALID_LANGUAGE_VALUES = /*#__PURE__*/ new Set(Object.values(LanguageType).filter((value) => typeof value === "number"));
const POSITIONAL_PLACEHOLDER_RE = /\{(\d+)\}/g;
const NAMED_PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;
class LocalizationModule extends FLFrameworkModule {
    _textMap = new Map();
    _languageChangedEventHandler = new FCEventHandler();
    _helper = null;
    _source = null;
    _storage = null;
    _language = LanguageType.Unspecified;
    _fallbackLanguage = LanguageType.English;
    _lifecycleEpoch = 0;
    languageChangedEvent = {
        add: (value) => {
            return this._languageChangedEventHandler.subscribe(value);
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
    get needsUpdate() {
        return false;
    }
    update(elapseSeconds, realElapseSec) {
    }
    destroy() {
        this._lifecycleEpoch++;
        this._textMap.clear();
        this._languageChangedEventHandler.clear();
        this._helper = null;
        this._source = null;
        this._storage = null;
        this._language = LanguageType.Unspecified;
        this._fallbackLanguage = LanguageType.English;
    }
    setLocalizationHelper(helper) {
        this._helper = helper;
        if (this._language === LanguageType.Unspecified) {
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
        const systemLanguage = this._helper?.systemLanguageType ?? LanguageType.Unspecified;
        if (systemLanguage !== LanguageType.Unspecified) {
            this._language = systemLanguage;
        }
        else if (defaultLanguage !== undefined) {
            this._language = defaultLanguage;
        }
        else if (this._language === LanguageType.Unspecified) {
            this._language = this._fallbackLanguage;
        }
        this.emitLanguageChanged(previousLanguage, this._language);
        return this._language;
    }
    setLanguage(language) {
        if (language === LanguageType.Unspecified) {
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
        if (this._language === LanguageType.Unspecified) {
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
        const epoch = this._lifecycleEpoch;
        const resolvedLanguage = this.resolveLanguage(language);
        const texts = await Promise.resolve(this._source.loadTexts(resolvedLanguage));
        if (texts != null && !this.isLocalizationTextMap(texts)) {
            throw new FlFrameworkException("Localization texts must be a plain object map.");
        }
        const normalizedTexts = texts ?? {};
        if (epoch === this._lifecycleEpoch) {
            this.addTexts(resolvedLanguage, normalizedTexts, replace);
        }
        return normalizedTexts;
    }
    reloadCurrentLanguageTextsAsync(replace = true) {
        return this.loadTextsAsync(this._language, replace);
    }
    async restoreLanguageAsync(defaultLanguage) {
        const epoch = this._lifecycleEpoch;
        const storedLanguage = await Promise.resolve(this._storage?.loadLanguage() ?? null);
        if (epoch !== this._lifecycleEpoch) {
            return this._language;
        }
        if (storedLanguage != null && this.isLanguageValue(storedLanguage) && storedLanguage !== LanguageType.Unspecified) {
            this.setLanguage(storedLanguage);
            return this._language;
        }
        this.useSystemLanguage(defaultLanguage ?? this._fallbackLanguage);
        return this._language;
    }
    async persistLanguageAsync() {
        if (!this._storage || this._language === LanguageType.Unspecified) {
            return;
        }
        await Promise.resolve(this._storage.saveLanguage(this._language));
    }
    resolveLanguage(language) {
        if (language !== undefined && language !== LanguageType.Unspecified) {
            return language;
        }
        if (this._language !== LanguageType.Unspecified) {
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
        if (!args || text.indexOf("{") === -1) {
            return text;
        }
        if (Array.isArray(args)) {
            return text.replace(POSITIONAL_PLACEHOLDER_RE, (match, index) => {
                const argIndex = Number(index);
                return argIndex < args.length ? String(args[argIndex] ?? "") : match;
            });
        }
        return text.replace(NAMED_PLACEHOLDER_RE, (match, key) => {
            return Object.prototype.hasOwnProperty.call(args, key) ? String(args[key] ?? "") : match;
        });
    }
    ensureLanguage(language) {
        if (!this.isLanguageValue(language) || language === LanguageType.Unspecified) {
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
        return VALID_LANGUAGE_VALUES.has(language);
    }
    isLocalizationTextMap(texts) {
        if (typeof texts !== "object" || texts == null || Array.isArray(texts)) {
            return false;
        }
        for (const key in texts) {
            if (Object.prototype.hasOwnProperty.call(texts, key)) {
                const value = texts[key];
                if (value != null && typeof value !== "string") {
                    return false;
                }
            }
        }
        return true;
    }
}

var index$b = /*#__PURE__*/Object.freeze({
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
    _httpModule;
    _httpBackend;
    _headers;
    _timeoutMs;
    constructor(options) {
        if (!options?.urlBuilder) {
            throw new FlFrameworkException("Localization remote urlBuilder is invalid.");
        }
        this._urlBuilder = options.urlBuilder;
        this._transform = options.transform ?? ((data) => data);
        this._requestInit = options.requestInit;
        this._httpModule = options.httpModule;
        this._httpBackend = options.httpBackend;
        this._headers = options.headers;
        this._timeoutMs = options.timeoutMs;
        if (!this._httpModule && !this._httpBackend) {
            this._fetcher = options.fetcher ?? this.resolveDefaultFetcher();
        }
        else {
            this._fetcher = options.fetcher;
        }
    }
    async loadTexts(language) {
        const url = this._urlBuilder(language);
        const data = await this.fetchRawData(url);
        const texts = this._transform(data, language) ?? null;
        if (texts != null && (typeof texts !== "object" || Array.isArray(texts))) {
            throw new FlFrameworkException("Localization remote texts are invalid.");
        }
        return texts;
    }
    async fetchRawData(url) {
        if (this._httpModule) {
            const result = await this._httpModule.getResult(url, "json", this._headers, this._timeoutMs);
            try {
                if (result.status !== HttpCodeEnum.SUCCESS) {
                    throw new FlFrameworkException(`Localization request failed: ${result.httpStatus ?? result.status} ${result.statusText}`);
                }
                return result.data;
            }
            finally {
                ReferencePool.release(result);
            }
        }
        if (this._httpBackend) {
            const rawExecution = this._httpBackend.send({
                url,
                method: "GET",
                responseType: "json",
                headers: this._headers ? { ...this._headers } : {},
                timeoutMs: this._timeoutMs ?? 0
            });
            const response = isExecution(rawExecution)
                ? await rawExecution.promise
                : await rawExecution;
            if (response.status !== HttpCodeEnum.SUCCESS) {
                throw new FlFrameworkException(`Localization request failed: ${response.httpStatus ?? response.status} ${response.statusText}`);
            }
            return response.data;
        }
        const fetcher = this._fetcher ?? this.resolveDefaultFetcher();
        const response = await fetcher(url, this._requestInit);
        if (!response.ok) {
            throw new FlFrameworkException(`Localization request failed: ${response.status} ${response.statusText}`);
        }
        return response.json();
    }
    resolveDefaultFetcher() {
        const globalFetch = globalThis.fetch;
        if (typeof globalFetch !== "function") {
            throw new FlFrameworkException("Localization fetcher is invalid.");
        }
        return globalFetch.bind(globalThis);
    }
}
function isExecution(value) {
    return typeof value === "object"
        && value !== null
        && "promise" in value
        && typeof value.promise?.then === "function";
}

var index$a = /*#__PURE__*/Object.freeze({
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
        try {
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
            if (language < LanguageType.Unspecified || language > LanguageType.Vietnamese) {
                return null;
            }
            return language;
        }
        catch {
            return null;
        }
    }
    saveLanguage(language) {
        try {
            if (typeof localStorage === "undefined") {
                return;
            }
            localStorage.setItem(this._storageKey, String(language));
        }
        catch {
            // Ignore storage access errors in restricted/sandboxed environments.
        }
    }
}

var index$9 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BrowserLocalizationStorage: BrowserLocalizationStorage
});

/**
 * 本地化模块公共导出。
 * 包含语言枚举、本地化模块、事件参数以及数据源和存储扩展点。
 */

var index$8 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BrowserLocalizationStorage: BrowserLocalizationStorage,
    JsonLocalizationSource: JsonLocalizationSource,
    get LanguageType () { return LanguageType; },
    LocalizationLanguageChangedEventArgs: LocalizationLanguageChangedEventArgs,
    LocalizationModule: LocalizationModule,
    RemoteLocalizationSource: RemoteLocalizationSource,
    event: index$b,
    sources: index$a,
    storage: index$9
});

function createMissingModuleSection(context, id, title, moduleName) {
    return {
        capturedAt: context.capturedAt,
        data: {
            initialized: false,
            moduleName
        },
        id,
        metrics: [
            { label: "已初始化", name: "initialized", value: false }
        ],
        title
    };
}
function createSection(context, id, title, metrics, data, issues = []) {
    return {
        capturedAt: context.capturedAt,
        data,
        id,
        issues: issues.length > 0 ? issues : undefined,
        metrics,
        title
    };
}
function createIssue(context, id, source, severity, message, details) {
    return {
        details,
        id,
        message,
        severity,
        source,
        timestamp: context.capturedAt
    };
}
function createFrameworkDiagnosticsProvider() {
    return {
        id: "framework",
        title: "Framework",
        capture(context) {
            const snapshot = FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot();
            return createSection(context, "framework", "Framework", [
                { label: "模块数量", name: "moduleCount", value: snapshot.moduleCount }
            ], snapshot);
        }
    };
}
function createAssetDiagnosticsProvider() {
    return {
        id: "asset",
        title: "Asset",
        capture(context) {
            const assetModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("asset");
            if (!assetModule) {
                return createMissingModuleSection(context, "asset", "Asset", "FLAssetModule");
            }
            const snapshot = assetModule.dumpDiagnosticsSnapshot({
                activeOnly: context.options.activeAssetsOnly,
                includeHistorySummary: true,
                includeReleasedHistory: context.options.includeAssetHistory
            });
            const issues = [];
            if (snapshot.backendRetainedIdleAssetKeys.length > 0) {
                issues.push(createIssue(context, "asset.backend_retained_idle", "Asset", "warning", "Some assets have no logical owners but are still retained by the engine backend.", { assetKeys: snapshot.backendRetainedIdleAssetKeys.slice(0, 16), count: snapshot.backendRetainedIdleAssetKeys.length }));
            }
            if (snapshot.unloadBlockedBundleNames.length > 0) {
                issues.push(createIssue(context, "asset.bundle_unload_blocked", "Asset", "warning", "Some loaded bundles cannot be unloaded because retained asset records still exist.", { bundleNames: snapshot.unloadBlockedBundleNames.slice(0, 16), count: snapshot.unloadBlockedBundleNames.length }));
            }
            return createSection(context, "asset", "Asset", [
                { label: "资源记录", name: "assetCount", value: snapshot.summary.assetCount },
                { label: "当前记录", name: "currentRecordCount", value: snapshot.summary.currentRecordCount },
                { label: "历史记录", name: "historyRecordCount", value: snapshot.summary.historyRecordCount },
                { label: "持有资源", name: "retainedAssetCount", value: snapshot.summary.retainedAssetCount },
                { label: "空闲资源", name: "idleAssetCount", value: snapshot.summary.idleAssetCount },
                { label: "Bundle", name: "bundleCount", value: snapshot.summary.bundleCount },
                { label: "作用域", name: "scopeCount", value: snapshot.summary.scopeCount },
                { label: "卸载阻塞 Bundle", name: "unloadBlockedBundleCount", value: snapshot.unloadBlockedBundleNames.length }
            ], snapshot, issues);
        }
    };
}
function createUIDiagnosticsProvider() {
    return {
        id: "ui",
        title: "UI",
        capture(context) {
            const uiModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("ui");
            if (!uiModule) {
                return createMissingModuleSection(context, "ui", "UI", "UIModule");
            }
            const snapshot = uiModule.dumpDiagnosticsSnapshot();
            const issues = [];
            if (snapshot.releaseOnLoadUICtrlCount > 0) {
                issues.push(createIssue(context, "ui.release_on_load_pending", "UI", "warning", "Some UI controls are queued to close immediately after their async load completes.", { uiIds: snapshot.releaseOnLoadUIIds.slice(0, 16), count: snapshot.releaseOnLoadUICtrlCount }));
            }
            return createSection(context, "ui", "UI", [
                { label: "UI 分组", name: "uiGroupCount", value: snapshot.uiGroupCount },
                { label: "已加载 UI", name: "loadedUICtrlCount", value: snapshot.loadedUICtrlCount },
                { label: "加载中 UI", name: "loadingUICtrlCount", value: snapshot.loadingUICtrlCount },
                { label: "待加载后关闭", name: "releaseOnLoadUICtrlCount", value: snapshot.releaseOnLoadUICtrlCount },
                { label: "Freeze 后端", name: "freezeBackendReady", value: snapshot.freezeBackendReady }
            ], snapshot, issues);
        }
    };
}
function createEntityDiagnosticsProvider() {
    return {
        id: "entity",
        title: "Entity",
        capture(context) {
            const entityModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("entity");
            if (!entityModule) {
                return createMissingModuleSection(context, "entity", "Entity", "EntityModule");
            }
            const snapshot = entityModule.dumpDiagnosticsSnapshot();
            const issues = [];
            if (snapshot.releaseOnLoadEntityCount > 0) {
                issues.push(createIssue(context, "entity.release_on_load_pending", "Entity", "warning", "Some entities are queued to hide immediately after their async load completes.", { entityIds: snapshot.releaseOnLoadEntityIds.slice(0, 16), count: snapshot.releaseOnLoadEntityCount }));
            }
            const entityIdSet = new Set(snapshot.entities.map((entity) => entity.entityId));
            const orphanEntityIds = snapshot.entities
                .filter((entity) => entity.parentEntityId != null && !entityIdSet.has(entity.parentEntityId))
                .map((entity) => entity.entityId);
            const brokenChildEntityIds = snapshot.entities
                .filter((entity) => entity.childEntityIds.some((childId) => !entityIdSet.has(childId)))
                .map((entity) => entity.entityId);
            if (orphanEntityIds.length > 0) {
                issues.push(createIssue(context, "entity.parent_missing", "Entity", "warning", "Some entities reference a parent entity that is not loaded.", { entityIds: orphanEntityIds.slice(0, 16), count: orphanEntityIds.length }));
            }
            if (brokenChildEntityIds.length > 0) {
                issues.push(createIssue(context, "entity.child_missing", "Entity", "warning", "Some entities reference child entities that are not loaded.", { entityIds: brokenChildEntityIds.slice(0, 16), count: brokenChildEntityIds.length }));
            }
            return createSection(context, "entity", "Entity", [
                { label: "实体分组", name: "entityGroupCount", value: snapshot.entityGroupCount },
                { label: "已加载实体", name: "entityCount", value: snapshot.entityCount },
                { label: "加载中实体", name: "loadingEntityCount", value: snapshot.loadingEntityCount },
                { label: "待加载后隐藏", name: "releaseOnLoadEntityCount", value: snapshot.releaseOnLoadEntityCount }
            ], snapshot, issues);
        }
    };
}
function createProcedureDiagnosticsProvider() {
    return {
        id: "procedure",
        title: "Procedure",
        capture(context) {
            const procedureModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("procedure");
            if (!procedureModule) {
                return createMissingModuleSection(context, "procedure", "Procedure", "ProcedureModule");
            }
            const snapshot = procedureModule.dumpDiagnosticsSnapshot();
            const issues = [];
            if (!snapshot.initialized) {
                issues.push(createIssue(context, "procedure.not_initialized", "Procedure", "warning", "ProcedureModule is created but has not been initialized with any procedure states."));
            }
            else if (!snapshot.running) {
                issues.push(createIssue(context, "procedure.not_running", "Procedure", "warning", "ProcedureModule is initialized but the procedure FSM is not running."));
            }
            else if (!snapshot.currentProcedureName) {
                issues.push(createIssue(context, "procedure.current_missing", "Procedure", "error", "ProcedureModule is running but no current procedure is reported."));
            }
            return createSection(context, "procedure", "Procedure", [
                { label: "已初始化", name: "initialized", value: snapshot.initialized },
                { label: "运行中", name: "running", value: snapshot.running },
                { label: "流程数量", name: "procedureCount", value: snapshot.procedureCount },
                { label: "当前流程", name: "currentProcedureName", value: snapshot.currentProcedureName ?? "-" },
                { label: "停留时间", name: "currentProcedureStayTime", unit: "s", value: Number(snapshot.currentProcedureStayTime.toFixed(2)) }
            ], snapshot, issues);
        }
    };
}
function createNetworkDiagnosticsProvider() {
    return {
        id: "network",
        title: "Network",
        capture(context) {
            const networkModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("network");
            if (!networkModule) {
                return createMissingModuleSection(context, "network", "Network", "NetworkModule");
            }
            const snapshot = networkModule.dumpDiagnosticsSnapshot();
            const issues = [];
            if (snapshot.pendingReconnectCount > 0) {
                issues.push(createIssue(context, "network.pending_reconnect", "Network", "warning", "Some network channels are waiting for reconnect.", { reconnects: snapshot.pendingReconnects.slice(0, 8), count: snapshot.pendingReconnectCount }));
            }
            const erroredChannels = snapshot.channels.filter((channel) => channel.lastErrorCode != null);
            if (erroredChannels.length > 0) {
                issues.push(createIssue(context, "network.channel_error", "Network", "warning", "Some network channels have recorded errors.", {
                    channels: erroredChannels.slice(0, 8).map((channel) => ({
                        channelId: channel.channelId,
                        errorCode: channel.lastErrorCode,
                        errorMessage: channel.lastErrorMessage
                    })),
                    count: erroredChannels.length
                }));
            }
            const inactiveActiveChannels = snapshot.channels
                .filter((channel) => channel.active && !channel.isConnected && !channel.isConnecting && !channel.pendingReconnect)
                .map((channel) => channel.channelId);
            if (inactiveActiveChannels.length > 0) {
                issues.push(createIssue(context, "network.active_channel_disconnected", "Network", "warning", "Some active network channels are disconnected and not currently reconnecting.", { channelIds: inactiveActiveChannels.slice(0, 16), count: inactiveActiveChannels.length }));
            }
            return createSection(context, "network", "Network", [
                { label: "通道数量", name: "channelCount", value: snapshot.channelCount },
                { label: "待重连", name: "pendingReconnectCount", value: snapshot.pendingReconnectCount },
                { label: "重连策略", name: "reconnectPolicyEnabled", value: snapshot.reconnectPolicyEnabled }
            ], snapshot, issues);
        }
    };
}
function createObjectPoolDiagnosticsProvider() {
    return {
        id: "objectPool",
        title: "Object Pool",
        capture(context) {
            const objectPoolModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("objectPool");
            if (!objectPoolModule) {
                return createMissingModuleSection(context, "objectPool", "Object Pool", "FLObjectPoolModule");
            }
            const snapshot = objectPoolModule.dumpDiagnosticsSnapshot();
            const issues = [];
            const overCapacityPools = snapshot.pools.filter((pool) => pool.capacity > 0 && pool.count > pool.capacity);
            if (overCapacityPools.length > 0) {
                issues.push(createIssue(context, "object_pool.over_capacity", "ObjectPool", "warning", "Some object pools contain more objects than their configured capacity.", {
                    pools: overCapacityPools.slice(0, 8).map((pool) => ({
                        capacity: pool.capacity,
                        count: pool.count,
                        fullName: pool.fullName
                    })),
                    count: overCapacityPools.length
                }));
            }
            return createSection(context, "objectPool", "Object Pool", [
                { label: "对象池", name: "poolCount", value: snapshot.poolCount },
                { label: "对象总数", name: "objectCount", value: snapshot.objectCount },
                { label: "可释放对象", name: "canReleaseObjectCount", value: snapshot.canReleaseObjectCount }
            ], snapshot, issues);
        }
    };
}
function createTimerDiagnosticsProvider() {
    return {
        id: "timer",
        title: "Timer",
        capture(context) {
            const timerModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("timer");
            if (!timerModule) {
                return createMissingModuleSection(context, "timer", "Timer", "TimerModule");
            }
            const snapshot = timerModule.dumpDiagnosticsSnapshot();
            return createSection(context, "timer", "Timer", [
                { label: "活动定时器", name: "activeCount", value: snapshot.activeCount },
                { label: "对象池节点", name: "pooledNodeCount", value: snapshot.pooledNodeCount },
                { label: "全局暂停", name: "isPaused", value: snapshot.isPaused },
                { label: "全局倍率", name: "timeScale", value: snapshot.timeScale }
            ], snapshot);
        }
    };
}
function createAudioDiagnosticsProvider() {
    return {
        id: "audio",
        title: "Audio",
        capture(context) {
            const audioModule = FLFrameworkLaunch.tryGetModuleByDiagnosticId("audio");
            if (!audioModule) {
                return createMissingModuleSection(context, "audio", "Audio", "AudioModule");
            }
            const snapshot = audioModule.dumpDiagnosticsSnapshot();
            return createSection(context, "audio", "Audio", [
                { label: "后端", name: "backendName", value: snapshot.backendName },
                { label: "活动实例", name: "activeInstanceCount", value: snapshot.activeInstanceCount },
                { label: "当前 BGM", name: "activeBgmKey", value: snapshot.activeBgmKey ?? "-" },
                { label: "BGM 栈深", name: "bgmStackDepth", value: snapshot.bgmStackDepth }
            ], snapshot);
        }
    };
}
function createDefaultRuntimeDiagnosticsProviders() {
    return [
        createFrameworkDiagnosticsProvider(),
        createAssetDiagnosticsProvider(),
        createUIDiagnosticsProvider(),
        createEntityDiagnosticsProvider(),
        createProcedureDiagnosticsProvider(),
        createNetworkDiagnosticsProvider(),
        createObjectPoolDiagnosticsProvider()
    ];
}

function captureRuntimeMemorySnapshot() {
    const performanceWithMemory = globalThis.performance;
    const browserMemory = performanceWithMemory?.memory;
    if (browserMemory) {
        return {
            jsHeapSizeLimit: browserMemory.jsHeapSizeLimit,
            source: "performance.memory",
            supported: true,
            totalJSHeapSize: browserMemory.totalJSHeapSize,
            usedJSHeapSize: browserMemory.usedJSHeapSize
        };
    }
    const processLike = globalThis.process;
    const memoryUsage = processLike?.memoryUsage;
    if (typeof memoryUsage === "function") {
        const memory = memoryUsage();
        return {
            arrayBuffers: memory.arrayBuffers,
            external: memory.external,
            heapTotal: memory.heapTotal,
            heapUsed: memory.heapUsed,
            rss: memory.rss,
            source: "process.memoryUsage",
            supported: true
        };
    }
    return {
        source: "unsupported",
        supported: false
    };
}

/**
 * 运行时诊断模块。
 * 负责无副作用采集框架、资源、UI、实体、网络、对象池与内存等运行态快照。
 */
class RuntimeDiagnosticsModule extends FLFrameworkModule {
    _providerMap = new Map();
    _sequence = 0;
    _startTime = Date.now();
    get providerCount() {
        return this._providerMap.size;
    }
    init() {
        this._providerMap.clear();
        this._sequence = 0;
        this._startTime = Date.now();
        for (const provider of createDefaultRuntimeDiagnosticsProviders()) {
            this.registerProvider(provider);
        }
    }
    destroy() {
        this._providerMap.clear();
    }
    get needsUpdate() {
        return false;
    }
    update(_elapseSeconds, _realElapseSec) { }
    registerProvider(provider) {
        if (!provider?.id) {
            throw new FlFrameworkException("Runtime diagnostics provider is invalid.");
        }
        if (this._providerMap.has(provider.id)) {
            return false;
        }
        this._providerMap.set(provider.id, provider);
        return true;
    }
    unregisterProvider(providerId) {
        if (!providerId) {
            throw new FlFrameworkException("Runtime diagnostics provider id is invalid.");
        }
        return this._providerMap.delete(providerId);
    }
    getProviderIds(outList) {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._providerMap.keys());
        outList.sort((a, b) => a.localeCompare(b));
        return outList;
    }
    captureSnapshot(options) {
        const capturedAt = Date.now();
        const sequence = ++this._sequence;
        const context = {
            capturedAt,
            options: {
                activeAssetsOnly: options?.activeAssetsOnly ?? false,
                includeAssetHistory: options?.includeAssetHistory ?? true
            },
            sequence,
            uptimeMs: Math.max(0, capturedAt - this._startTime)
        };
        const sections = [];
        const issues = [];
        for (const provider of this._providerMap.values()) {
            try {
                const section = provider.capture(context);
                if (!section) {
                    continue;
                }
                sections.push(section);
                if (section.issues?.length) {
                    issues.push(...section.issues);
                }
            }
            catch (error) {
                issues.push(this.createProviderErrorIssue(provider.id, capturedAt, error));
            }
        }
        return {
            capturedAt,
            framework: FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot(),
            issues,
            memory: captureRuntimeMemorySnapshot(),
            sections,
            sequence,
            uptimeMs: context.uptimeMs
        };
    }
    createProviderErrorIssue(providerId, timestamp, error) {
        return {
            details: error,
            id: `diagnostics.provider.${providerId}.capture_failed`,
            message: error instanceof Error ? error.message : String(error),
            severity: "error",
            source: providerId,
            timestamp
        };
    }
}

var index$7 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    RuntimeDiagnosticsModule: RuntimeDiagnosticsModule,
    captureRuntimeMemorySnapshot: captureRuntimeMemorySnapshot,
    createAssetDiagnosticsProvider: createAssetDiagnosticsProvider,
    createAudioDiagnosticsProvider: createAudioDiagnosticsProvider,
    createDefaultRuntimeDiagnosticsProviders: createDefaultRuntimeDiagnosticsProviders,
    createEntityDiagnosticsProvider: createEntityDiagnosticsProvider,
    createFrameworkDiagnosticsProvider: createFrameworkDiagnosticsProvider,
    createNetworkDiagnosticsProvider: createNetworkDiagnosticsProvider,
    createObjectPoolDiagnosticsProvider: createObjectPoolDiagnosticsProvider,
    createProcedureDiagnosticsProvider: createProcedureDiagnosticsProvider,
    createTimerDiagnosticsProvider: createTimerDiagnosticsProvider,
    createUIDiagnosticsProvider: createUIDiagnosticsProvider
});

/**
 * 存储层级类型。
 */
var StorageScopeType;
/*#__PURE__*/ (function (StorageScopeType) {
    /** 全局级，适合设备设置、画质、音量等不绑定账号的数据。 */
    StorageScopeType["Global"] = "global";
    /** 账号级，适合登录令牌、账号偏好、服务器列表等数据。 */
    StorageScopeType["Account"] = "account";
    /** 角色级，适合角色设置、存档快照、玩法进度等数据。 */
    StorageScopeType["Character"] = "character";
    /** 会话级，适合一次运行或一次登录周期内的临时数据。 */
    StorageScopeType["Session"] = "session";
    /** 自定义级，适合项目侧扩展分区。 */
    StorageScopeType["Custom"] = "custom";
})(StorageScopeType || (StorageScopeType = {}));
/**
 * 存储层级便捷工厂。
 */
const StorageScopes = /*#__PURE__*/ Object.freeze({
    /**
     * 创建全局级上下文。
     *
     * @param options 附加层级参数。
     * @returns 全局级上下文。
     */
    global(options = {}) {
        return { ...options, scope: StorageScopeType.Global };
    },
    /**
     * 创建账号级上下文。
     *
     * @param accountId 账号编号。
     * @param options 附加层级参数。
     * @returns 账号级上下文。
     */
    account(accountId, options = {}) {
        return { ...options, scope: StorageScopeType.Account, accountId };
    },
    /**
     * 创建角色级上下文。
     *
     * @param accountId 账号编号。
     * @param characterId 角色编号。
     * @param options 附加层级参数。
     * @returns 角色级上下文。
     */
    character(accountId, characterId, options = {}) {
        return { ...options, scope: StorageScopeType.Character, accountId, characterId };
    },
    /**
     * 创建角色级上下文，使用 roleId 命名。
     *
     * @param accountId 账号编号。
     * @param roleId 角色编号。
     * @param options 附加层级参数。
     * @returns 角色级上下文。
     */
    role(accountId, roleId, options = {}) {
        return { ...options, scope: StorageScopeType.Character, accountId, roleId };
    },
    /**
     * 创建会话级上下文。
     *
     * @param sessionId 会话编号。
     * @param options 附加层级参数。
     * @returns 会话级上下文。
     */
    session(sessionId, options = {}) {
        return { ...options, scope: StorageScopeType.Session, sessionId };
    },
    /**
     * 创建自定义层级上下文。
     *
     * @param segments 自定义层级分段。
     * @param options 附加层级参数。
     * @returns 自定义层级上下文。
     */
    custom(segments = [], options = {}) {
        return { ...options, scope: StorageScopeType.Custom, segments };
    },
    /**
     * 创建命名层级上下文。
     *
     * @param scope 自定义层级名称。
     * @param options 附加层级参数。
     * @returns 命名层级上下文。
     */
    named(scope, options = {}) {
        return { ...options, scope };
    }
});

/**
 * 内存键值存储后端。
 */
class MemoryStorageBackend {
    _items = new Map();
    /**
     * 读取内存存储中的字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 `null`。
     */
    getItem(key) {
        return this._items.get(key) ?? null;
    }
    /**
     * 写入内存存储的字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key, value) {
        this._items.set(key, value);
    }
    /**
     * 删除内存存储中的指定键。
     * @param key 完整后端键。
     */
    removeItem(key) {
        this._items.delete(key);
    }
    /**
     * 清空内存存储的全部键值对。
     */
    clear() {
        this._items.clear();
    }
    /**
     * 获取内存存储中的全部键名。
     * @returns 完整后端键名数组。
     */
    getAllKeys() {
        return Array.from(this._items.keys());
    }
}

/**
 * 浏览器 localStorage 键值存储后端。
 */
class BrowserLocalStorageBackend {
    _options;
    _memory = new MemoryStorageBackend();
    constructor(_options = {}) {
        this._options = _options;
    }
    /**
     * 读取指定键的字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 `null`。
     */
    getItem(key) {
        const storage = this.resolveStorage();
        return storage ? storage.getItem(key) : this.resolveMemory()?.getItem(key) ?? null;
    }
    /**
     * 写入指定键的字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key, value) {
        const storage = this.resolveStorage();
        if (storage) {
            storage.setItem(key, value);
            return;
        }
        this.resolveMemory()?.setItem(key, value);
    }
    /**
     * 删除指定键的存储项。
     * @param key 完整后端键。
     */
    removeItem(key) {
        const storage = this.resolveStorage();
        if (storage) {
            storage.removeItem(key);
            return;
        }
        this.resolveMemory()?.removeItem(key);
    }
    /**
     * 清空全部存储项。
     */
    clear() {
        const storage = this.resolveStorage();
        if (storage) {
            storage.clear?.();
            return;
        }
        this.resolveMemory()?.clear();
    }
    /**
     * 获取当前存储后端中的全部键名。
     * @returns 完整后端键名数组。
     */
    getAllKeys() {
        const storage = this.resolveStorage();
        if (!storage) {
            return this.resolveMemory()?.getAllKeys() ?? [];
        }
        const keys = [];
        if (typeof storage.key === "function") {
            const length = storage.length ?? 0;
            for (let i = 0; i < length; i++) {
                const key = storage.key(i);
                if (key != null) {
                    keys.push(key);
                }
            }
            return keys;
        }
        const reserved = new Set(["length", "key", "getItem", "setItem", "removeItem", "clear"]);
        for (const prop of Object.keys(storage)) {
            if (!reserved.has(prop) && typeof storage[prop] !== "function") {
                keys.push(prop);
            }
        }
        return keys;
    }
    resolveStorage() {
        if (this._options.storage) {
            return this._options.storage;
        }
        try {
            const storage = globalThis.localStorage;
            if (storage) {
                return storage;
            }
        }
        catch {
            // Some hosts throw when localStorage is probed.
        }
        return null;
    }
    resolveMemory() {
        return this._options.fallbackToMemory === false ? null : this._memory;
    }
}

/**
 * 基于宿主 hook 的键值存储后端。
 */
class HookStorageBackend {
    _hooks;
    _name;
    constructor(_hooks, options = {}) {
        this._hooks = _hooks;
        this._name = options.name ?? "HookStorageBackend";
    }
    /**
     * 通过宿主 hook 读取指定键的字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 `null`。
     */
    getItem(key) {
        this.ensureHook("getItem", this._hooks.getItem);
        return this._hooks.getItem(key);
    }
    /**
     * 通过宿主 hook 写入指定键的字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key, value) {
        this.ensureHook("setItem", this._hooks.setItem);
        this._hooks.setItem(key, value);
    }
    /**
     * 通过宿主 hook 删除指定键的存储项。
     * @param key 完整后端键。
     */
    removeItem(key) {
        this.ensureHook("removeItem", this._hooks.removeItem);
        this._hooks.removeItem(key);
    }
    /**
     * 通过宿主 hook 清空全部存储项。
     */
    clear() {
        this.ensureHook("clear", this._hooks.clear);
        this._hooks.clear();
    }
    /**
     * 通过宿主 hook 获取全部后端键名。
     * @returns 完整后端键名数组。
     */
    getAllKeys() {
        this.ensureHook("getAllKeys", this._hooks.getAllKeys);
        return this._hooks.getAllKeys();
    }
    ensureHook(name, hook) {
        if (typeof hook !== "function") {
            throw new FlFrameworkException(`${this._name} missing ${name} hook.`);
        }
    }
}

const DEFAULT_BACKUP_SUFFIX = ".__fl_bak";
const ENVELOPE_VERSION = 1;
const ENVELOPE_PREFIX = "{\"__fls\":1,";
const SHA256_K = /*#__PURE__*/ new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
const SHA256_W = /*#__PURE__*/ new Uint32Array(64);
function sha256Raw(bytes) {
    const bitLenHi = Math.floor(bytes.byteLength / 0x20000000) >>> 0;
    const bitLenLo = (bytes.byteLength << 3) >>> 0;
    const paddedLength = (((bytes.byteLength + 8) >>> 6) + 1) << 6;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.byteLength] = 0x80;
    const lenPos = paddedLength - 8;
    padded[lenPos] = (bitLenHi >>> 24) & 0xff;
    padded[lenPos + 1] = (bitLenHi >>> 16) & 0xff;
    padded[lenPos + 2] = (bitLenHi >>> 8) & 0xff;
    padded[lenPos + 3] = bitLenHi & 0xff;
    padded[lenPos + 4] = (bitLenLo >>> 24) & 0xff;
    padded[lenPos + 5] = (bitLenLo >>> 16) & 0xff;
    padded[lenPos + 6] = (bitLenLo >>> 8) & 0xff;
    padded[lenPos + 7] = bitLenLo & 0xff;
    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;
    for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let i = 0; i < 16; i++) {
            const p = offset + (i << 2);
            SHA256_W[i] = ((padded[p] << 24)
                | (padded[p + 1] << 16)
                | (padded[p + 2] << 8)
                | padded[p + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
            const w15 = SHA256_W[i - 15];
            const w2 = SHA256_W[i - 2];
            const s0 = (((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3)) >>> 0;
            const s1 = (((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10)) >>> 0;
            SHA256_W[i] = (SHA256_W[i - 16] + s0 + SHA256_W[i - 7] + s1) >>> 0;
        }
        let a = h0;
        let b = h1;
        let c = h2;
        let d = h3;
        let e = h4;
        let f = h5;
        let g = h6;
        let h = h7;
        for (let i = 0; i < 64; i++) {
            const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
            const ch = ((e & f) ^ (~e & g)) >>> 0;
            const temp1 = (h + S1 + ch + SHA256_K[i] + SHA256_W[i]) >>> 0;
            const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
            const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
            const temp2 = (S0 + maj) >>> 0;
            h = g;
            g = f;
            f = e;
            e = (d + temp1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (temp1 + temp2) >>> 0;
        }
        h0 = (h0 + a) >>> 0;
        h1 = (h1 + b) >>> 0;
        h2 = (h2 + c) >>> 0;
        h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0;
        h5 = (h5 + f) >>> 0;
        h6 = (h6 + g) >>> 0;
        h7 = (h7 + h) >>> 0;
    }
    const digest = new Uint8Array(32);
    const words = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (let i = 0; i < 8; i++) {
        const w = words[i];
        const pos = i << 2;
        digest[pos] = (w >>> 24) & 0xff;
        digest[pos + 1] = (w >>> 16) & 0xff;
        digest[pos + 2] = (w >>> 8) & 0xff;
        digest[pos + 3] = w & 0xff;
    }
    return digest;
}
function bytesToHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.byteLength; i++) {
        const b = bytes[i];
        out += b < 16 ? `0${b.toString(16)}` : b.toString(16);
    }
    return out;
}
function timingSafeHexEqual(left, right) {
    if (left.length !== right.length) {
        return false;
    }
    let diff = 0;
    for (let i = 0; i < left.length; i++) {
        diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
    }
    return diff === 0;
}
/**
 * 计算 UTF-8 文本或字节的纯 TypeScript SHA-256 十六进制摘要（跨全端零原生依赖）。
 * @param input 待计算摘要的字符串或字节数组。
 * @returns 64 位小写十六进制 SHA-256 摘要字符串。
 */
function computeStorageSha256Hex(input) {
    const bytes = typeof input === "string" ? encodeUtf8(input) : input;
    return bytesToHex(sha256Raw(bytes));
}
/**
 * 计算基于 RFC 2104 的纯 TypeScript HMAC-SHA256 十六进制签名。
 * @param secret 签名密钥文本或字节数组。
 * @param message 待签名消息文本或字节数组。
 * @returns 64 位小写十六进制 HMAC-SHA256 签名字符串。
 */
function computeStorageHmacSha256Hex(secret, message) {
    const rawKey = typeof secret === "string" ? encodeUtf8(secret) : secret;
    const msgBytes = typeof message === "string" ? encodeUtf8(message) : message;
    const keyBlock = new Uint8Array(64);
    if (rawKey.byteLength > 64) {
        keyBlock.set(sha256Raw(rawKey));
    }
    else {
        keyBlock.set(rawKey);
    }
    const inner = new Uint8Array(64 + msgBytes.byteLength);
    const outer = new Uint8Array(64 + 32);
    for (let i = 0; i < 64; i++) {
        inner[i] = keyBlock[i] ^ 0x36;
        outer[i] = keyBlock[i] ^ 0x5c;
    }
    inner.set(msgBytes, 64);
    const innerDigest = sha256Raw(inner);
    outer.set(innerDigest, 64);
    return bytesToHex(sha256Raw(outer));
}
/**
 * 具备 A/B 双槽防坏档自动自愈与键值绑定 HMAC-SHA256 防篡改能力的装饰器存储后端。
 * 可直接包装任意 `IStorageBackend`（如 Cocos、Godot、Unity、小游戏或浏览器后端）传入 `StorageModule.setBackend(...)`。
 */
class ResilientStorageBackend {
    _inner;
    _secretBytes;
    _enableBackup;
    _backupSuffix;
    _allowPlaintext;
    _throwOnUnrecoverable;
    _onIntegrityFailure;
    _now;
    /**
     * 创建高可靠防篡改存储后端包装器。
     * @param inner 底层真实键值存储后端。
     * @param options 双槽备份与签名校验配置。
     */
    constructor(inner, options = {}) {
        if (!inner) {
            throw new FlFrameworkException("[ResilientStorageBackend] Inner storage backend is required.");
        }
        const suffix = options.backupKeySuffix ?? DEFAULT_BACKUP_SUFFIX;
        if (!suffix) {
            throw new FlFrameworkException("[ResilientStorageBackend] backupKeySuffix must be non-empty.");
        }
        this._inner = inner;
        this._secretBytes = options.secret ? encodeUtf8(options.secret) : null;
        this._enableBackup = options.enableDualSlotBackup !== false;
        this._backupSuffix = suffix;
        this._allowPlaintext = options.allowLegacyPlaintext === true;
        this._throwOnUnrecoverable = options.throwOnUnrecoverableTamper === true;
        this._onIntegrityFailure = options.onIntegrityFailure;
        this._now = options.now ?? (() => Date.now());
    }
    /**
     * 获取被包装的底层存储后端。
     * @returns 底层 `IStorageBackend` 实例。
     */
    get innerBackend() {
        return this._inner;
    }
    /**
     * 读取并校验指定键的值；若主槽损坏或被篡改，自动尝试从健康备份槽自愈恢复。
     * @param key 完整后端键。
     * @returns 校验通过的业务字符串值；不存在或无法恢复时返回 `null`。
     */
    getItem(key) {
        const primaryRaw = this._inner.getItem(key);
        const backupKey = `${key}${this._backupSuffix}`;
        if (primaryRaw === null) {
            if (!this._enableBackup) {
                return null;
            }
            const backupRaw = this._inner.getItem(backupKey);
            if (backupRaw === null) {
                return null;
            }
            const backupCheck = this.verifyRawEnvelope(key, backupRaw);
            if (backupCheck.ok && backupCheck.envelope) {
                this._inner.setItem(key, backupRaw);
                this.reportFailure({
                    key,
                    slot: "primary",
                    reason: "primary_missing_recovered_backup",
                    recoveredFromBackup: true
                });
                return backupCheck.envelope.val;
            }
            return null;
        }
        const primaryCheck = this.verifyRawEnvelope(key, primaryRaw);
        if (primaryCheck.ok && primaryCheck.envelope) {
            return primaryCheck.envelope.val;
        }
        if (primaryCheck.isPlaintext && this._allowPlaintext) {
            // 平滑升级迁移：首次读到旧版明文时立即就地封装签名信封
            const migrated = this.packEnvelope(key, primaryRaw, 1);
            this._inner.setItem(key, migrated);
            if (this._enableBackup) {
                this._inner.setItem(backupKey, migrated);
            }
            return primaryRaw;
        }
        const reason = primaryCheck.failureReason ?? "corrupted_envelope";
        if (this._enableBackup) {
            const backupRaw = this._inner.getItem(backupKey);
            if (backupRaw !== null) {
                const backupCheck = this.verifyRawEnvelope(key, backupRaw);
                if (backupCheck.ok && backupCheck.envelope) {
                    // 用通过验签的健康备槽自动修复被破坏的主槽
                    this._inner.setItem(key, backupRaw);
                    this.reportFailure({
                        key,
                        slot: "primary",
                        reason,
                        recoveredFromBackup: true
                    });
                    return backupCheck.envelope.val;
                }
                this.reportFailure({
                    key,
                    slot: "backup",
                    reason: backupCheck.failureReason ?? "corrupted_envelope",
                    recoveredFromBackup: false
                });
            }
        }
        this.reportFailure({
            key,
            slot: "primary",
            reason,
            recoveredFromBackup: false
        });
        if (this._throwOnUnrecoverable) {
            throw new FlFrameworkException(`[ResilientStorageBackend] Unrecoverable storage integrity failure (${reason}) on key "${key}".`);
        }
        return null;
    }
    /**
     * 将值封装为绑定键名的签名信封写入主槽，并在覆盖前把已验证通过的旧主槽自动轮换至备份槽。
     * @param key 完整后端键。
     * @param value 待保存业务字符串值。
     */
    setItem(key, value) {
        const backupKey = `${key}${this._backupSuffix}`;
        let nextSeq = 1;
        const existingPrimary = this._inner.getItem(key);
        if (existingPrimary !== null) {
            const verified = this.verifyRawEnvelope(key, existingPrimary);
            if (verified.ok && verified.envelope) {
                nextSeq = verified.envelope.seq + 1;
                if (this._enableBackup) {
                    this._inner.setItem(backupKey, existingPrimary);
                }
            }
        }
        const packed = this.packEnvelope(key, String(value), nextSeq);
        this._inner.setItem(key, packed);
        // 首次写入无历史主槽时，同步初始化备份槽以抵御首次运行后的主槽丢失
        if (this._enableBackup && nextSeq === 1 && this._inner.getItem(backupKey) === null) {
            this._inner.setItem(backupKey, packed);
        }
    }
    /**
     * 同时删除主槽与关联的备份槽。
     * @param key 完整后端键。
     */
    removeItem(key) {
        this._inner.removeItem(key);
        if (this._enableBackup) {
            this._inner.removeItem(`${key}${this._backupSuffix}`);
        }
    }
    /**
     * 清空底层存储后端。
     */
    clear() {
        this._inner.clear?.();
    }
    /**
     * 枚举全部逻辑存储键（自动过滤并归并备份槽后缀，确保 `StorageModule.clearScope` 完整清理主备双槽）。
     * @returns 去重后的逻辑键名数组。
     */
    getAllKeys() {
        if (!this._inner.getAllKeys) {
            return [];
        }
        const rawKeys = this._inner.getAllKeys();
        const logicalSet = new Set();
        for (let i = 0; i < rawKeys.length; i++) {
            const rawKey = rawKeys[i];
            if (this._enableBackup && rawKey.endsWith(this._backupSuffix)) {
                const baseKey = rawKey.slice(0, -this._backupSuffix.length);
                if (baseKey) {
                    logicalSet.add(baseKey);
                }
            }
            else {
                logicalSet.add(rawKey);
            }
        }
        return Array.from(logicalSet);
    }
    packEnvelope(key, val, seq) {
        const ts = this._now();
        const sig = this.computeSignature(key, seq, ts, val);
        const envelope = {
            __fls: ENVELOPE_VERSION,
            seq,
            ts,
            sig,
            val
        };
        return JSON.stringify(envelope);
    }
    verifyRawEnvelope(key, raw) {
        if (!raw.startsWith(ENVELOPE_PREFIX)) {
            return {
                ok: false,
                failureReason: "corrupted_envelope",
                isPlaintext: true
            };
        }
        let parsed;
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            return {
                ok: false,
                failureReason: "corrupted_envelope"
            };
        }
        if (!parsed
            || parsed.__fls !== ENVELOPE_VERSION
            || typeof parsed.seq !== "number"
            || typeof parsed.ts !== "number"
            || typeof parsed.sig !== "string"
            || typeof parsed.val !== "string") {
            return {
                ok: false,
                failureReason: "corrupted_envelope"
            };
        }
        const expectedSig = this.computeSignature(key, parsed.seq, parsed.ts, parsed.val);
        if (!timingSafeHexEqual(parsed.sig, expectedSig)) {
            return {
                ok: false,
                failureReason: "signature_mismatch"
            };
        }
        return {
            ok: true,
            envelope: parsed
        };
    }
    computeSignature(key, seq, ts, val) {
        const message = `${key}\u0000${seq}\u0000${ts}\u0000${val}`;
        if (this._secretBytes) {
            return computeStorageHmacSha256Hex(this._secretBytes, message);
        }
        return computeStorageSha256Hex(message);
    }
    reportFailure(event) {
        FLLogger.warn(`[framework][storage] Integrity failure on "${event.key}" (slot=${event.slot}, reason=${event.reason}, recovered=${event.recoveredFromBackup}).`);
        this._onIntegrityFailure?.(event);
    }
}

/**
 * 分级键值存储模块。
 */
class StorageModule extends FLFrameworkModule {
    _backend = new MemoryStorageBackend();
    _namespace = "fl-framework";
    _defaultScope = { scope: StorageScopeType.Global };
    /**
     * 当前默认命名空间。
     *
     * @returns 命名空间。
     */
    get namespace() {
        return this._namespace;
    }
    /**
     * 当前存储后端。
     *
     * @returns 存储后端。
     */
    get backend() {
        return this._backend;
    }
    /**
     * 存储模块不参与每帧轮询。
     * @returns 固定返回 `false`。
     */
    get needsUpdate() {
        return false;
    }
    /**
     * 更新存储模块。
     *
     * @param _elapseSeconds 逻辑帧间隔。
     * @param _realElapseSec 真实帧间隔。
     */
    update(_elapseSeconds, _realElapseSec) {
    }
    /**
     * 销毁模块并恢复默认内存后端。
     */
    destroy() {
        this._backend = new MemoryStorageBackend();
        this._namespace = "fl-framework";
        this._defaultScope = { scope: StorageScopeType.Global };
    }
    /**
     * 设置存储后端。
     * @param backend 存储后端。
     */
    setBackend(backend) {
        if (!backend) {
            throw new FlFrameworkException("Storage backend is invalid.");
        }
        this._backend = backend;
    }
    /**
     * 设置默认命名空间。
     * @param namespace 命名空间。
     */
    setNamespace(namespace) {
        this._namespace = this.normalizePart(namespace, "Storage namespace is invalid.");
    }
    /**
     * 设置默认层级上下文。
     * @param context 默认层级上下文。
     */
    setDefaultScope(context) {
        this._defaultScope = { ...this.toScopeContext(context) };
    }
    /**
     * 解析完整后端键。
     * @param key 业务键。
     * @param context 层级上下文。
     * @returns 完整后端键信息。
     */
    resolveKey(key, context) {
        const sourceKey = this.normalizePart(key, "Storage key is invalid.");
        const mergedContext = this.mergeContext(context);
        const namespace = this.normalizePart(mergedContext.namespace ?? this._namespace, "Storage namespace is invalid.");
        const scopeParts = this.resolveScopeParts(mergedContext);
        const scopePrefix = `${namespace}:${scopeParts.map((part) => this.encodePart(part)).join(":")}`;
        return {
            fullKey: `${scopePrefix}:${this.encodePart(sourceKey)}`,
            namespace,
            scopePrefix: `${scopePrefix}:`,
            sourceKey,
            scopeParts
        };
    }
    /**
     * 读取字符串值。
     * @param key 业务键。
     * @param context 层级上下文。
     * @returns 字符串值；不存在时返回 null。
     */
    getString(key, context) {
        return this._backend.getItem(this.resolveKey(key, context).fullKey);
    }
    /**
     * 写入字符串值。
     * @param key 业务键。
     * @param value 字符串值。
     * @param context 层级上下文。
     */
    setString(key, value, context) {
        this._backend.setItem(this.resolveKey(key, context).fullKey, String(value));
    }
    /**
     * 读取 JSON 值。
     * @param key 业务键。
     * @param context 层级上下文。
     * @param defaultValue 默认值。
     * @returns JSON 值或默认值。
     */
    getJson(key, context, defaultValue) {
        const value = this.getString(key, context);
        if (value == null) {
            return defaultValue ?? null;
        }
        try {
            return JSON.parse(value);
        }
        catch (error) {
            throw new FlFrameworkException(`Storage JSON parse failed for ${key}: ${error.message}`);
        }
    }
    /**
     * 写入 JSON 值。
     * @param key 业务键。
     * @param value JSON 值。
     * @param context 层级上下文。
     */
    setJson(key, value, context) {
        if (value === undefined) {
            this.removeItem(key, context);
            return;
        }
        const serialized = JSON.stringify(value);
        if (serialized === undefined) {
            this.removeItem(key, context);
            return;
        }
        this.setString(key, serialized, context);
    }
    /**
     * 判断键是否存在。
     * @param key 业务键。
     * @param context 层级上下文。
     * @returns 是否存在。
     */
    hasItem(key, context) {
        return this.getString(key, context) != null;
    }
    /**
     * 删除单个键。
     * @param key 业务键。
     * @param context 层级上下文。
     */
    removeItem(key, context) {
        this._backend.removeItem(this.resolveKey(key, context).fullKey);
    }
    /**
     * 清空指定层级下的全部键。
     * @param context 层级上下文。
     * @returns 删除数量。
     */
    clearScope(context) {
        const prefix = this.resolveScopePrefix(context);
        return this.removeKeysByPrefix(prefix);
    }
    /**
     * 清空指定命名空间下的全部键。
     * @param namespace 命名空间；未传时使用默认命名空间。
     * @returns 删除数量。
     */
    clearNamespace(namespace = this._namespace) {
        const normalizedNamespace = this.normalizePart(namespace, "Storage namespace is invalid.");
        return this.removeKeysByPrefix(`${normalizedNamespace}:`);
    }
    /**
     * 清空整个后端。
     */
    clearAll() {
        if (!this._backend.clear) {
            throw new FlFrameworkException("Storage backend does not support clear.");
        }
        this._backend.clear();
    }
    resolveScopePrefix(context) {
        const probeKey = "__scope_probe__";
        return this.resolveKey(probeKey, context).scopePrefix;
    }
    removeKeysByPrefix(prefix) {
        if (!this._backend.getAllKeys) {
            throw new FlFrameworkException("Storage backend does not support key enumeration.");
        }
        const keys = this._backend.getAllKeys();
        let removed = 0;
        for (const key of keys) {
            if (key.startsWith(prefix)) {
                this._backend.removeItem(key);
                removed++;
            }
        }
        return removed;
    }
    mergeContext(context) {
        const scopeContext = this.toScopeContext(context);
        const merged = {
            ...this._defaultScope,
            ...scopeContext,
            segments: scopeContext ? scopeContext.segments : this._defaultScope.segments
        };
        if (scopeContext) {
            if (scopeContext.characterId !== undefined && scopeContext.roleId === undefined) {
                delete merged.roleId;
            }
            else if (scopeContext.roleId !== undefined && scopeContext.characterId === undefined) {
                delete merged.characterId;
            }
        }
        return merged;
    }
    toScopeContext(context) {
        if (context == null) {
            return undefined;
        }
        if (typeof context === "string") {
            return { scope: context };
        }
        return context;
    }
    resolveScopeParts(context) {
        const scope = context.scope ?? StorageScopeType.Global;
        const parts = [];
        switch (scope) {
            case StorageScopeType.Global:
                parts.push(StorageScopeType.Global);
                break;
            case StorageScopeType.Account:
                parts.push(StorageScopeType.Account, this.requirePart(context.accountId, "Storage accountId is required for account scope."), "data");
                break;
            case StorageScopeType.Character: {
                const characterId = context.characterId ?? context.roleId;
                if (context.accountId != null && String(context.accountId).length > 0) {
                    parts.push(StorageScopeType.Account, this.requirePart(context.accountId, "Storage accountId is invalid for character scope."));
                }
                parts.push(StorageScopeType.Character, this.requirePart(characterId, "Storage characterId/roleId is required for character scope."));
                break;
            }
            case StorageScopeType.Session:
                parts.push(StorageScopeType.Session, this.requirePart(context.sessionId, "Storage sessionId is required for session scope."));
                break;
            case StorageScopeType.Custom:
                parts.push(StorageScopeType.Custom);
                break;
            default:
                parts.push(this.normalizePart(scope, "Storage custom scope is invalid."));
                break;
        }
        for (const segment of context.segments ?? []) {
            parts.push(this.requirePart(segment, "Storage scope segment is invalid."));
        }
        return parts;
    }
    requirePart(value, message) {
        if (value == null) {
            throw new FlFrameworkException(message);
        }
        return this.normalizePart(String(value), message);
    }
    normalizePart(value, message) {
        const text = String(value).trim();
        if (!text) {
            throw new FlFrameworkException(message);
        }
        return text;
    }
    encodePart(value) {
        return encodeURIComponent(value);
    }
}

/**
 * 分级本地存储模块公共导出。
 */

var index$6 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    BrowserLocalStorageBackend: BrowserLocalStorageBackend,
    HookStorageBackend: HookStorageBackend,
    MemoryStorageBackend: MemoryStorageBackend,
    ResilientStorageBackend: ResilientStorageBackend,
    StorageModule: StorageModule,
    get StorageScopeType () { return StorageScopeType; },
    StorageScopes: StorageScopes,
    computeStorageHmacSha256Hex: computeStorageHmacSha256Hex,
    computeStorageSha256Hex: computeStorageSha256Hex
});

const KEY_FIELDS$1 = new Set(["__redDotKeyBrand", "id", "namespace", "path", "segments"]);
/**
 * 创建单个红点 key。
 *
 * @param namespace 红点命名空间。
 * @param path 命名空间内路径。
 * @returns 红点 key 对象。
 */
function defineRedDotKey(namespace, path) {
    const normalizedNamespace = normalizeRedDotPart(namespace, "RedDot namespace is invalid.");
    const segments = typeof path === "string"
        ? normalizeRedDotPath(path)
        : path.map((segment) => normalizeRedDotPart(segment, "RedDot key segment is invalid."));
    return createRedDotKey(normalizedNamespace, segments);
}
/**
 * 创建声明式红点树。
 *
 * @param namespace 红点命名空间。
 * @param schema 红点树结构。
 * @returns 带对象 key 的红点树。
 */
function defineRedDotTree(namespace, schema) {
    const normalizedNamespace = normalizeRedDotPart(namespace, "RedDot namespace is invalid.");
    return buildTreeNode$1(normalizedNamespace, [], schema);
}
/**
 * 判断值是否为红点 key。
 *
 * @param value 待判断值。
 * @returns 是否为红点 key。
 */
function isRedDotKey(value) {
    const probe = value;
    return !!probe
        && typeof probe === "object"
        && probe.__redDotKeyBrand === "RedDotKey"
        && typeof probe.id === "string"
        && typeof probe.namespace === "string"
        && typeof probe.path === "string"
        && Array.isArray(probe.segments);
}
/**
 * 遍历红点树中的全部 key。
 *
 * @param root 红点树根节点。
 * @returns 红点 key 列表。
 */
function collectRedDotKeys(root) {
    const result = [];
    const visited = new Set();
    collectKeys$1(root, result, visited);
    return result;
}
/**
 * 获取红点父节点 id。
 *
 * @param key 红点 key。
 * @returns 父节点 id；根节点返回 null。
 */
function getRedDotParentId(key) {
    if (key.segments.length <= 0) {
        return null;
    }
    return buildRedDotId(key.namespace, key.segments.slice(0, key.segments.length - 1));
}
/**
 * 获取红点祖先节点 id 列表。
 *
 * @param key 红点 key。
 * @returns 从父节点到根节点的 id 列表。
 */
function getRedDotAncestorIds(key) {
    const result = [];
    for (let length = key.segments.length - 1; length >= 0; length--) {
        result.push(buildRedDotId(key.namespace, key.segments.slice(0, length)));
    }
    return result;
}
/**
 * 构建红点 id。
 *
 * @param namespace 红点命名空间。
 * @param segments 路径分段。
 * @returns 稳定红点 id。
 */
function buildRedDotId(namespace, segments) {
    return segments.length > 0 ? `${namespace}:${segments.join(".")}` : namespace;
}
function buildTreeNode$1(namespace, segments, schema) {
    const node = createRedDotKey(namespace, segments, false);
    for (const childName of Object.keys(schema)) {
        validateTreePropertyName$1(childName);
        const childValue = schema[childName];
        const childSegments = segments.concat(normalizeRedDotPart(childName, "RedDot tree key is invalid."));
        Object.defineProperty(node, childName, {
            enumerable: true,
            value: childValue && typeof childValue === "object"
                ? buildTreeNode$1(namespace, childSegments, childValue)
                : createRedDotKey(namespace, childSegments)
        });
    }
    return /*#__PURE__*/ Object.freeze(node);
}
function createRedDotKey(namespace, segments, freeze = true) {
    const normalizedSegments = segments.map((segment) => normalizeRedDotPart(segment, "RedDot key segment is invalid."));
    const path = normalizedSegments.join(".");
    const key = {
        __redDotKeyBrand: "RedDotKey",
        id: buildRedDotId(namespace, normalizedSegments),
        namespace,
        path,
        segments: /*#__PURE__*/ Object.freeze(normalizedSegments.slice())
    };
    return freeze ? /*#__PURE__*/ Object.freeze(key) : key;
}
function collectKeys$1(key, result, visited) {
    if (visited.has(key.id)) {
        return;
    }
    visited.add(key.id);
    result.push(key);
    for (const propertyName of Object.keys(key)) {
        if (KEY_FIELDS$1.has(propertyName)) {
            continue;
        }
        const child = key[propertyName];
        if (isRedDotKey(child)) {
            collectKeys$1(child, result, visited);
        }
    }
}
function normalizeRedDotPath(path) {
    const trimmed = path.trim();
    if (!trimmed) {
        return [];
    }
    return trimmed.split(".").map((part) => normalizeRedDotPart(part, "RedDot key path is invalid."));
}
function normalizeRedDotPart(value, message) {
    const text = String(value).trim();
    if (!text || text.includes(":") || text.includes(".")) {
        throw new FlFrameworkException(message);
    }
    return text;
}
function validateTreePropertyName$1(name) {
    if (KEY_FIELDS$1.has(name)) {
        throw new FlFrameworkException(`RedDot tree property ${name} is reserved.`);
    }
}

/**
 * 红点状态运行时模块。
 */
class RedDotModule extends FLFrameworkModule {
    _nodes = new Map();
    _dirtyNodeIds = new Set();
    _tagRuleIds = new Map();
    _loginRuleIds = new Set();
    _rules = new Map();
    _schedules = new Map();
    _version = 0;
    _autoRuleId = 0;
    _nowProvider = () => Date.now();
    /**
     * 更新红点定时器并刷新脏节点。
     *
     * @param elapseSeconds 逻辑帧间隔。
     * @param realElapseSec 真实帧间隔。
     */
    update(elapseSeconds, realElapseSec) {
        this.updateSchedules(realElapseSec || elapseSeconds);
        this.flush();
    }
    /**
     * 销毁模块并清空所有红点状态。
     */
    destroy() {
        this._nodes.clear();
        this._dirtyNodeIds.clear();
        this._tagRuleIds.clear();
        this._loginRuleIds.clear();
        this._rules.clear();
        this._schedules.clear();
        this._version = 0;
        this._autoRuleId = 0;
        this._nowProvider = () => Date.now();
    }
    /**
     * 设置当前时间提供器。
     *
     * @param provider 时间戳提供函数。
     */
    setNowProvider(provider) {
        if (!provider) {
            throw new FlFrameworkException("RedDot now provider is invalid.");
        }
        this._nowProvider = provider;
        for (const schedule of this._schedules.values()) {
            if (schedule.dailyAt) {
                schedule.nextTimestamp = this.resolveNextDailyTimestamp(schedule.dailyAt);
            }
        }
    }
    /**
     * 注册一棵红点 key 树。
     *
     * @param root 红点树根 key。
     */
    registerTree(root) {
        this.assertRedDotKey(root);
        for (const key of collectRedDotKeys(root)) {
            this.registerNode(key);
        }
    }
    /**
     * 注册单个红点节点。
     *
     * @param key 红点 key。
     * @param options 节点配置。
     */
    registerNode(key, options = {}) {
        const node = this.ensureNode(key, true);
        node.aggregate = options.aggregate ?? node.aggregate;
        if (options.initialValue != null) {
            node.hasManualValue = true;
            node.manualValue = options.initialValue;
            this.markDirty(key);
        }
    }
    /**
     * 注册红点规则。
     *
     * @param key 红点 key。
     * @param rule 红点规则。
     * @returns 取消注册函数。
     */
    registerRule(key, rule) {
        this.assertRedDotKey(key);
        if (!rule || typeof rule.evaluate !== "function") {
            throw new FlFrameworkException("RedDot rule is invalid.");
        }
        const node = this.ensureNode(key);
        const localRuleId = rule.id ? this.normalizeId(rule.id, "RedDot rule id is invalid.") : `auto-${++this._autoRuleId}`;
        const ruleRecordId = `${node.key.id}#${localRuleId}`;
        if (node.rules.has(ruleRecordId)) {
            throw new FlFrameworkException(`RedDot rule ${ruleRecordId} is already registered.`);
        }
        const record = { id: ruleRecordId, keyId: node.key.id, rule };
        node.rules.set(ruleRecordId, record);
        this._rules.set(ruleRecordId, record);
        for (const tag of rule.tags ?? []) {
            const normalizedTag = this.normalizeId(tag, "RedDot rule tag is invalid.");
            let ruleIds = this._tagRuleIds.get(normalizedTag);
            if (!ruleIds) {
                ruleIds = new Set();
                this._tagRuleIds.set(normalizedTag, ruleIds);
            }
            ruleIds.add(ruleRecordId);
        }
        if (rule.refreshOnLogin) {
            this._loginRuleIds.add(ruleRecordId);
        }
        this.markDirty(key);
        return () => this.removeRule(ruleRecordId);
    }
    /**
     * 移除指定规则。
     *
     * @param ruleId 规则 id。
     */
    removeRule(ruleId) {
        const record = this._rules.get(ruleId);
        if (!record) {
            return;
        }
        this._rules.delete(ruleId);
        this._loginRuleIds.delete(ruleId);
        for (const ruleIds of this._tagRuleIds.values()) {
            ruleIds.delete(ruleId);
        }
        const node = this._nodes.get(record.keyId);
        if (node) {
            node.rules.delete(ruleId);
            node.ruleValues.delete(ruleId);
            this.markDirty(node.key);
        }
    }
    /**
     * 设置红点手动值。
     *
     * @param key 红点 key。
     * @param value 红点值。
     */
    setValue(key, value) {
        const node = this.ensureNode(key);
        node.hasManualValue = true;
        node.manualValue = value;
        this.markDirty(key);
    }
    /**
     * 应用服务端推送的红点状态。
     *
     * @param key 红点 key。
     * @param value 服务端红点值。
     */
    applyServerState(key, value) {
        this.setValue(key, value);
    }
    /**
     * 清除红点手动值。
     *
     * @param key 红点 key。
     */
    clearValue(key) {
        const node = this.ensureNode(key);
        if (!node.hasManualValue) {
            return;
        }
        node.hasManualValue = false;
        node.manualValue = false;
        this.markDirty(key);
    }
    /**
     * 标记指定红点节点为脏。
     *
     * @param key 红点 key。
     */
    markDirty(key) {
        this._dirtyNodeIds.add(this.ensureNode(key).key.id);
    }
    /**
     * 按数据标签标记相关规则节点为脏。
     *
     * @param tag 数据标签。
     */
    markDirtyByTag(tag) {
        const ruleIds = this._tagRuleIds.get(this.normalizeId(tag, "RedDot dirty tag is invalid."));
        if (!ruleIds) {
            return;
        }
        for (const ruleId of ruleIds) {
            const record = this._rules.get(ruleId);
            if (record) {
                this._dirtyNodeIds.add(record.keyId);
            }
        }
    }
    /**
     * 触发登录周期刷新。
     */
    notifyLogin() {
        for (const ruleId of this._loginRuleIds) {
            const record = this._rules.get(ruleId);
            if (record) {
                this._dirtyNodeIds.add(record.keyId);
            }
        }
    }
    /**
     * 注册定时刷新规则。
     *
     * @param options 定时刷新配置。
     * @returns 取消定时刷新函数。
     */
    registerSchedule(options) {
        if (!options || !options.id) {
            throw new FlFrameworkException("RedDot schedule id is invalid.");
        }
        if (!options.keys || options.keys.length <= 0) {
            throw new FlFrameworkException("RedDot schedule keys are invalid.");
        }
        const id = this.normalizeId(options.id, "RedDot schedule id is invalid.");
        if (this._schedules.has(id)) {
            throw new FlFrameworkException(`RedDot schedule ${id} is already registered.`);
        }
        const keys = options.keys.map((key) => {
            this.ensureNode(key);
            return key;
        });
        const intervalSeconds = options.intervalSeconds ?? 0;
        if (intervalSeconds < 0) {
            throw new FlFrameworkException("RedDot schedule interval is invalid.");
        }
        const dailyAt = options.dailyAt
            ? {
                hour: this.validateTimePart(options.dailyAt.hour, 0, 23, "RedDot daily hour is invalid."),
                minute: this.validateTimePart(options.dailyAt.minute ?? 0, 0, 59, "RedDot daily minute is invalid."),
                second: this.validateTimePart(options.dailyAt.second ?? 0, 0, 59, "RedDot daily second is invalid.")
            }
            : null;
        const schedule = {
            id,
            keys,
            intervalSeconds,
            elapsedSeconds: 0,
            dailyAt,
            nextTimestamp: dailyAt ? this.resolveNextDailyTimestamp(dailyAt) : 0
        };
        this._schedules.set(id, schedule);
        return () => {
            this._schedules.delete(id);
        };
    }
    /**
     * 注册首次查看红点规则。
     *
     * @param key 红点 key。
     * @param options 首次查看配置。
     * @returns 首次查看控制句柄。
     */
    registerFirstSeen(key, options) {
        if (!options || typeof options.readSeen !== "function" || typeof options.writeSeen !== "function") {
            throw new FlFrameworkException("RedDot first seen options are invalid.");
        }
        const disposeRule = this.registerRule(key, {
            id: "first-seen",
            tags: options.tags,
            refreshOnLogin: options.refreshOnLogin,
            evaluate: () => !options.readSeen()
        });
        return {
            markSeen: () => {
                options.writeSeen(true);
                this.markDirty(key);
            },
            resetSeen: () => {
                options.writeSeen(false);
                this.markDirty(key);
            },
            dispose: disposeRule
        };
    }
    /**
     * 订阅红点状态变化。
     *
     * @param key 红点 key。
     * @param listener 状态监听器。
     * @param emitImmediately 是否立即推送当前状态。
     * @returns 取消订阅函数。
     */
    bind(key, listener, emitImmediately = true) {
        if (!listener) {
            throw new FlFrameworkException("RedDot listener is invalid.");
        }
        const node = this.ensureNode(key);
        node.listeners.add(listener);
        if (emitImmediately) {
            this.safeNotify(listener, node.state);
        }
        return () => {
            node.listeners.delete(listener);
        };
    }
    /**
     * 获取红点状态。
     *
     * @param key 红点 key。
     * @returns 红点状态。
     */
    getState(key) {
        return this.ensureNode(key).state;
    }
    /**
     * 根据 id 解析已注册红点 key。
     *
     * @param id 红点 id。
     * @returns 已注册 key；不存在时返回 null。
     */
    resolveKey(id) {
        return this._nodes.get(this.normalizeId(id, "RedDot id is invalid."))?.key ?? null;
    }
    /**
     * 立即刷新所有脏红点节点（按树深度自底向上分层单趟归并，避免祖先节点在同一轮刷新中被重复重算与重复通知）。
     */
    flush() {
        if (this._dirtyNodeIds.size === 0) {
            return;
        }
        let guard = 0;
        while (this._dirtyNodeIds.size > 0) {
            if (++guard > 10000) {
                throw new FlFrameworkException("RedDot dirty flush exceeded safety limit.");
            }
            const buckets = [];
            let maxDepth = 0;
            for (const id of this._dirtyNodeIds) {
                const node = this._nodes.get(id);
                if (!node) {
                    continue;
                }
                const depth = node.key.segments.length;
                if (depth > maxDepth) {
                    maxDepth = depth;
                }
                let bucket = buckets[depth];
                if (!bucket) {
                    bucket = [];
                    buckets[depth] = bucket;
                }
                bucket.push(id);
            }
            this._dirtyNodeIds.clear();
            const queuedInPass = new Set();
            for (let depth = maxDepth; depth >= 0; depth--) {
                const bucket = buckets[depth];
                if (!bucket) {
                    continue;
                }
                for (let i = 0; i < bucket.length; i++) {
                    const id = bucket[i];
                    const node = this._nodes.get(id);
                    if (!node) {
                        continue;
                    }
                    this.evaluateNodeRules(node);
                    const result = this.recomputeNode(node);
                    if (result.stateChanged) {
                        this.notifyNode(node);
                    }
                    if (result.semanticChanged && node.parentId) {
                        const parentNode = this._nodes.get(node.parentId);
                        const parentDepth = parentNode ? parentNode.key.segments.length : -1;
                        if (parentNode && parentDepth >= 0 && parentDepth < depth) {
                            if (!queuedInPass.has(node.parentId)) {
                                queuedInPass.add(node.parentId);
                                let parentBucket = buckets[parentDepth];
                                if (!parentBucket) {
                                    parentBucket = [];
                                    buckets[parentDepth] = parentBucket;
                                }
                                else if (parentBucket.includes(node.parentId)) {
                                    continue;
                                }
                                parentBucket.push(node.parentId);
                            }
                        }
                        else {
                            this._dirtyNodeIds.add(node.parentId);
                        }
                    }
                }
            }
        }
    }
    ensureNode(key, registerConcreteKey = false) {
        this.assertRedDotKey(key);
        let node = this._nodes.get(key.id);
        if (node) {
            if (registerConcreteKey && node.registered && node.key !== key) {
                throw new FlFrameworkException(`RedDot key ${key.id} is already registered by another key object.`);
            }
            if (registerConcreteKey && !node.registered) {
                node.key = key;
                node.registered = true;
                node.state = this.createState(key, node.state.value, node.state.count, node.state.source, node.state.error);
                if (node.children.size > 0 || node.rules.size > 0 || node.hasManualValue) {
                    this._dirtyNodeIds.add(key.id);
                }
            }
            return node;
        }
        const parentId = getRedDotParentId(key);
        node = {
            key,
            registered: registerConcreteKey,
            aggregate: "sum",
            parentId,
            children: new Set(),
            listeners: new Set(),
            rules: new Map(),
            ruleValues: new Map(),
            hasManualValue: false,
            manualValue: false,
            ruleError: null,
            state: this.createState(key, false, 0, "init", null)
        };
        this._nodes.set(key.id, node);
        if (parentId) {
            const parentKey = defineRedDotKey(key.namespace, key.segments.slice(0, key.segments.length - 1));
            const parent = this.ensureNode(parentKey);
            parent.children.add(key.id);
        }
        return node;
    }
    evaluateNodeRules(node) {
        let ruleError = null;
        for (const record of node.rules.values()) {
            try {
                const value = record.rule.evaluate({
                    key: node.key,
                    state: node.state,
                    module: this
                });
                node.ruleValues.set(record.id, value);
            }
            catch (error) {
                node.ruleValues.set(record.id, false);
                ruleError = error;
            }
        }
        node.ruleError = ruleError;
    }
    recomputeNode(node) {
        const mode = node.aggregate;
        let count = 0;
        let hasPositive = false;
        const foldCount = (c) => {
            if (c > 0) {
                hasPositive = true;
                if (mode === "any") {
                    count = c;
                    return true;
                }
                if (mode === "max") {
                    if (c > count) {
                        count = c;
                    }
                    return false;
                }
                count += c;
            }
            return false;
        };
        let shortCircuited = false;
        if (node.hasManualValue) {
            shortCircuited = foldCount(this.toCount(node.manualValue));
        }
        if (!shortCircuited && node.ruleValues.size > 0) {
            for (const value of node.ruleValues.values()) {
                if (foldCount(this.toCount(value))) {
                    shortCircuited = true;
                    break;
                }
            }
        }
        if (!shortCircuited && mode !== "self" && node.children.size > 0) {
            for (const childId of node.children) {
                const child = this._nodes.get(childId);
                if (child && foldCount(child.state.count)) {
                    break;
                }
            }
        }
        const value = count > 0 ? count : false;
        const source = node.ruleError
            ? "rule-error"
            : !hasPositive
                ? "empty"
                : node.hasManualValue
                    ? "manual"
                    : node.ruleValues.size > 0
                        ? "rule"
                        : "children";
        const semanticChanged = node.state.count !== count
            || node.state.active !== (count > 0)
            || node.state.error !== node.ruleError;
        const stateChanged = semanticChanged
            || node.state.value !== value
            || node.state.source !== source;
        if (stateChanged) {
            node.state = this.createState(node.key, value, count, source, node.ruleError);
        }
        return { stateChanged, semanticChanged };
    }
    notifyNode(node) {
        const size = node.listeners.size;
        if (size === 0) {
            return;
        }
        if (size === 1) {
            const single = node.listeners.values().next().value;
            if (single) {
                this.safeNotify(single, node.state);
            }
            return;
        }
        for (const listener of Array.from(node.listeners)) {
            this.safeNotify(listener, node.state);
        }
    }
    safeNotify(listener, state) {
        try {
            listener(state);
        }
        catch {
            // Listener errors belong to the view layer; keep red-dot state propagation alive.
        }
    }
    updateSchedules(elapseSeconds) {
        if (this._schedules.size === 0) {
            return;
        }
        const now = this._nowProvider();
        for (const schedule of this._schedules.values()) {
            let triggered = false;
            if (schedule.intervalSeconds > 0) {
                schedule.elapsedSeconds += Math.max(0, elapseSeconds);
                if (schedule.elapsedSeconds >= schedule.intervalSeconds) {
                    schedule.elapsedSeconds = 0;
                    triggered = true;
                }
            }
            if (schedule.dailyAt && now >= schedule.nextTimestamp) {
                schedule.nextTimestamp = this.resolveNextDailyTimestamp(schedule.dailyAt);
                triggered = true;
            }
            if (triggered) {
                for (const key of schedule.keys) {
                    this.markDirty(key);
                }
            }
        }
    }
    resolveNextDailyTimestamp(dailyAt) {
        const now = new Date(this._nowProvider());
        const next = new Date(now.getTime());
        next.setHours(dailyAt.hour, dailyAt.minute, dailyAt.second, 0);
        if (next.getTime() <= now.getTime()) {
            next.setDate(next.getDate() + 1);
        }
        return next.getTime();
    }
    createState(key, value, count, source, error) {
        return /*#__PURE__*/ Object.freeze({
            key,
            id: key.id,
            active: count > 0,
            count,
            value,
            version: ++this._version,
            updatedAt: this._nowProvider(),
            source,
            error
        });
    }
    toCount(value) {
        if (typeof value === "boolean") {
            return value ? 1 : 0;
        }
        if (!Number.isFinite(value) || value <= 0) {
            return 0;
        }
        return value;
    }
    assertRedDotKey(key) {
        if (!isRedDotKey(key)) {
            throw new FlFrameworkException("RedDot key is invalid.");
        }
    }
    normalizeId(value, message) {
        const text = String(value).trim();
        if (!text) {
            throw new FlFrameworkException(message);
        }
        return text;
    }
    validateTimePart(value, min, max, message) {
        if (!Number.isInteger(value) || value < min || value > max) {
            throw new FlFrameworkException(message);
        }
        return value;
    }
}

var index$5 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    RedDotModule: RedDotModule,
    buildRedDotId: buildRedDotId,
    collectRedDotKeys: collectRedDotKeys,
    defineRedDotKey: defineRedDotKey,
    defineRedDotTree: defineRedDotTree,
    getRedDotAncestorIds: getRedDotAncestorIds,
    getRedDotParentId: getRedDotParentId,
    isRedDotKey: isRedDotKey
});

const KEY_FIELDS = new Set(["__guideKeyBrand", "id", "namespace", "path", "segments"]);
/**
 * 创建单个引导 key。
 *
 * @param namespace 引导命名空间。
 * @param path 命名空间内路径。
 * @returns 引导 key 对象。
 */
function defineGuideKey(namespace, path) {
    const normalizedNamespace = normalizeGuidePart(namespace, "Guide namespace is invalid.");
    const segments = typeof path === "string"
        ? normalizeGuidePath(path)
        : path.map((segment) => normalizeGuidePart(segment, "Guide key segment is invalid."));
    return createGuideKey(normalizedNamespace, segments);
}
/**
 * 创建声明式引导树。
 *
 * @param namespace 引导命名空间。
 * @param schema 引导树结构。
 * @returns 带对象 key 的引导树。
 */
function defineGuideTree(namespace, schema) {
    const normalizedNamespace = normalizeGuidePart(namespace, "Guide namespace is invalid.");
    return buildTreeNode(normalizedNamespace, [], schema);
}
/**
 * 判断值是否为引导 key。
 *
 * @param value 待判断值。
 * @returns 是否为引导 key。
 */
function isGuideKey(value) {
    const probe = value;
    return !!probe
        && typeof probe === "object"
        && probe.__guideKeyBrand === "GuideKey"
        && typeof probe.id === "string"
        && typeof probe.namespace === "string"
        && typeof probe.path === "string"
        && Array.isArray(probe.segments);
}
/**
 * 遍历引导树中的全部 key。
 *
 * @param root 引导树根节点。
 * @returns 引导 key 列表。
 */
function collectGuideKeys(root) {
    const result = [];
    const visited = new Set();
    collectKeys(root, result, visited);
    return result;
}
/**
 * 构建引导 id。
 *
 * @param namespace 引导命名空间。
 * @param segments 路径分段。
 * @returns 稳定引导 id。
 */
function buildGuideId(namespace, segments) {
    return segments.length > 0 ? `${namespace}:${segments.join(".")}` : namespace;
}
function buildTreeNode(namespace, segments, schema) {
    const node = createGuideKey(namespace, segments, false);
    for (const childName of Object.keys(schema)) {
        validateTreePropertyName(childName);
        const childValue = schema[childName];
        const childSegments = segments.concat(normalizeGuidePart(childName, "Guide tree key is invalid."));
        Object.defineProperty(node, childName, {
            enumerable: true,
            value: childValue && typeof childValue === "object"
                ? buildTreeNode(namespace, childSegments, childValue)
                : createGuideKey(namespace, childSegments)
        });
    }
    return /*#__PURE__*/ Object.freeze(node);
}
function createGuideKey(namespace, segments, freeze = true) {
    const normalizedSegments = segments.map((segment) => normalizeGuidePart(segment, "Guide key segment is invalid."));
    const path = normalizedSegments.join(".");
    const key = {
        __guideKeyBrand: "GuideKey",
        id: buildGuideId(namespace, normalizedSegments),
        namespace,
        path,
        segments: /*#__PURE__*/ Object.freeze(normalizedSegments.slice())
    };
    return freeze ? /*#__PURE__*/ Object.freeze(key) : key;
}
function collectKeys(key, result, visited) {
    if (visited.has(key.id)) {
        return;
    }
    visited.add(key.id);
    result.push(key);
    for (const propertyName of Object.keys(key)) {
        if (KEY_FIELDS.has(propertyName)) {
            continue;
        }
        const child = key[propertyName];
        if (isGuideKey(child)) {
            collectKeys(child, result, visited);
        }
    }
}
function normalizeGuidePath(path) {
    const trimmed = path.trim();
    if (!trimmed) {
        return [];
    }
    return trimmed.split(".").map((part) => normalizeGuidePart(part, "Guide key path is invalid."));
}
function normalizeGuidePart(value, message) {
    const text = String(value).trim();
    if (!text || text.includes(":") || text.includes(".")) {
        throw new FlFrameworkException(message);
    }
    return text;
}
function validateTreePropertyName(name) {
    if (KEY_FIELDS.has(name)) {
        throw new FlFrameworkException(`Guide tree property ${name} is reserved.`);
    }
}

/**
 * 引导运行时模块。
 */
class GuideModule extends FLFrameworkModule {
    _registeredKeys = new Map();
    _flows = new Map();
    _listeners = new Set();
    _hostAdapter = null;
    _progressAdapter = null;
    _configConditionResolver = null;
    _sortedFlowCache = [];
    _eventFlowCache = new Map();
    _sortedFlowCacheDirty = true;
    _currentFlow = null;
    _currentStep = null;
    _currentStepIndex = -1;
    _activeLocks = [];
    _running = false;
    _activeFlowToken = null;
    _activeStepCompletionToken = null;
    _isFinishing = false;
    _finishResolver = null;
    _finishPromise = null;
    _pendingEvents = [];
    _pendingEventLimit = 32;
    _drainingPendingEvents = false;
    _version = 0;
    _nowProvider = () => Date.now();
    _state = this.createState("idle", null, null, -1, [], null);
    /**
     * 引导模块为事件驱动，不参与每帧轮询。
     * @returns 固定返回 `false`。
     */
    get needsUpdate() {
        return false;
    }
    /**
     * 更新引导模块。
     *
     * @param _elapseSeconds 逻辑帧间隔。
     * @param _realElapseSec 真实帧间隔。
     */
    update(_elapseSeconds, _realElapseSec) {
        // GuideModule is event driven; update is reserved for future time-based guide triggers.
    }
    /**
     * 销毁模块并释放所有引导锁。
     */
    destroy() {
        const finishInProgress = this._isFinishing;
        this.releaseAllLocks();
        this._registeredKeys.clear();
        this._flows.clear();
        this._listeners.clear();
        this._hostAdapter = null;
        this._progressAdapter = null;
        this._configConditionResolver = null;
        this._sortedFlowCache.length = 0;
        this._eventFlowCache.clear();
        this._sortedFlowCacheDirty = true;
        this._currentFlow = null;
        this._currentStep = null;
        this._currentStepIndex = -1;
        this._running = false;
        this._activeFlowToken = null;
        this._activeStepCompletionToken = null;
        this._pendingEvents.length = 0;
        this._drainingPendingEvents = false;
        if (!finishInProgress) {
            this._isFinishing = false;
            this._finishPromise = null;
        }
        if (!finishInProgress && this._finishResolver && this._state.flowKey) {
            this._finishResolver({ reason: "cancelled", flowKey: this._state.flowKey });
        }
        if (!finishInProgress) {
            this._finishResolver = null;
        }
        this._state = this.createState("idle", null, null, -1, [], null);
    }
    /**
     * 设置当前时间提供器。
     *
     * @param provider 时间戳提供函数。
     */
    setNowProvider(provider) {
        if (!provider) {
            throw new FlFrameworkException("Guide now provider is invalid.");
        }
        this._nowProvider = provider;
        this.emitState(this._state.status, this._currentFlow?.key ?? null, this._currentStep?.key ?? null, this._currentStepIndex, this._state.waitingFor, this._state.error);
    }
    /**
     * 设置宿主表现适配器。
     *
     * @param adapter 宿主适配器；传 null 可清除适配器。
     */
    setHostAdapter(adapter) {
        this._hostAdapter = adapter;
    }
    /**
     * 设置引导进度适配器。
     *
     * @param adapter 进度适配器；传 null 可清除适配器。
     */
    setProgressAdapter(adapter) {
        this._progressAdapter = adapter;
    }
    /**
     * 设置引导配表条件解析器。
     *
     * @param resolver 条件解析器；传 null 可清除解析器。
     */
    setConfigConditionResolver(resolver) {
        this._configConditionResolver = resolver;
    }
    /**
     * 设置运行中事件队列上限。
     *
     * @param limit 队列容量；0 表示禁用运行中事件缓存。
     */
    setPendingEventLimit(limit) {
        if (!Number.isInteger(limit) || limit < 0) {
            throw new FlFrameworkException("Guide pending event limit is invalid.");
        }
        this._pendingEventLimit = limit;
        while (this._pendingEvents.length > this._pendingEventLimit) {
            this._pendingEvents.shift();
        }
    }
    /**
     * 获取当前等待重放的事件数量。
     *
     * @returns pending event 数量。
     */
    getPendingEventCount() {
        return this._pendingEvents.length;
    }
    /**
     * 清空运行中缓存的待重放事件。
     */
    clearPendingEvents() {
        this._pendingEvents.length = 0;
    }
    /**
     * 注册一棵引导 key 树。
     *
     * @param root 引导树根 key。
     */
    registerTree(root) {
        this.assertGuideKey(root);
        for (const key of collectGuideKeys(root)) {
            this.registerKey(key);
        }
    }
    /**
     * 注册单个引导 key。
     *
     * @param key 引导 key。
     */
    registerKey(key) {
        this.assertGuideKey(key);
        const existing = this._registeredKeys.get(key.id);
        if (existing && existing !== key) {
            throw new FlFrameworkException(`Guide key ${key.id} is already registered by another key object.`);
        }
        this._registeredKeys.set(key.id, key);
    }
    /**
     * 注册引导流程。
     *
     * @param flow 引导流程配置。
     */
    registerFlow(flow) {
        this.validateFlow(flow);
        if (this._flows.has(flow.key.id)) {
            throw new FlFrameworkException(`Guide flow ${flow.key.id} is already registered.`);
        }
        this._flows.set(flow.key.id, { flow });
        this.invalidateFlowCache();
    }
    /**
     * 从策划配表注册引导流程。
     *
     * @param namespace 引导命名空间。
     * @param config 引导流程配表。
     * @returns 注册后的流程 key。
     */
    registerFlowConfig(namespace, config) {
        const flow = this.createFlowFromConfig(namespace, config);
        this.registerFlow(flow);
        return flow.key;
    }
    /**
     * 校验一条策划配表 flow，不注册、不启动、不执行 condition。
     *
     * @param namespace 引导命名空间。
     * @param config 引导流程配表。
     * @param options 校验选项。
     * @returns 校验结果。
     */
    validateFlowConfig(namespace, config, options = {}) {
        const issues = [];
        let normalizedNamespace = "";
        try {
            normalizedNamespace = this.normalizeId(namespace, "Guide config namespace is invalid.");
        }
        catch {
            issues.push({
                code: "guide-config-namespace-invalid",
                message: "Guide config namespace is invalid.",
                severity: "error"
            });
        }
        if (!config || !config.steps || config.steps.length <= 0) {
            issues.push({
                code: "guide-flow-steps-invalid",
                message: "Guide flow config must contain at least one step.",
                severity: "error"
            });
            return this.createValidationResult(issues);
        }
        const flowKey = normalizedNamespace ? this.tryResolveConfigKeyId(normalizedNamespace, config.key, issues, "flow") : undefined;
        this.validateTriggerEvents(config.triggerEvents, flowKey, issues, options);
        this.validateConfigConditionDescriptor(config.when, flowKey, undefined, "guide-flow-condition-unsupported", issues, options);
        const seenSteps = new Set();
        for (const stepConfig of config.steps) {
            const stepKey = normalizedNamespace ? this.tryResolveConfigKeyId(normalizedNamespace, stepConfig?.key, issues, "step") : undefined;
            if (stepKey) {
                if (seenSteps.has(stepKey)) {
                    issues.push({
                        code: "guide-step-duplicated",
                        flowKey,
                        message: `Guide step ${stepKey} is duplicated.`,
                        severity: "error",
                        stepKey
                    });
                }
                seenSteps.add(stepKey);
            }
            this.validateConfigConditionDescriptor(stepConfig?.when, flowKey, stepKey, "guide-step-condition-unsupported", issues, options);
            this.validateConfigConditionDescriptor(stepConfig?.completeWhen, flowKey, stepKey, "guide-step-condition-unsupported", issues, options);
            this.validateWaitEvents(stepConfig?.waitEvent, flowKey, stepKey, issues, options);
            this.validateActions(stepConfig?.actions, flowKey, stepKey, issues, options);
        }
        return this.createValidationResult(issues);
    }
    /**
     * 校验当前已注册 flow。
     *
     * @param options 校验选项。
     * @returns 校验结果。
     */
    validateRegisteredFlows(options = {}) {
        const issues = [];
        for (const flow of this._flows.values()) {
            const flowKey = flow.flow.key.id;
            this.validateTriggerEvents(flow.flow.triggerEvents, flowKey, issues, options);
            for (const step of flow.flow.steps) {
                this.validateWaitEvents(step.waitEvent, flowKey, step.key.id, issues, options);
                this.validateActions(step.actions, flowKey, step.key.id, issues, options);
            }
        }
        return this.createValidationResult(issues);
    }
    /**
     * 注销引导流程。
     *
     * @param key 引导流程 key。
     */
    unregisterFlow(key) {
        this.assertGuideKey(key);
        if (this._currentFlow?.key.id === key.id) {
            throw new FlFrameworkException("Cannot unregister running guide flow.");
        }
        if (this._flows.delete(key.id)) {
            this.invalidateFlowCache();
        }
    }
    /**
     * 根据 id 解析已注册引导 key。
     *
     * @param id 引导 id。
     * @returns 已注册 key；不存在时返回 null。
     */
    resolveKey(id) {
        return this._registeredKeys.get(this.normalizeId(id, "Guide id is invalid.")) ?? null;
    }
    /**
     * 获取当前引导状态。
     *
     * @returns 当前状态快照。
     */
    getState() {
        return this._state;
    }
    /**
     * 订阅引导状态变化。
     *
     * @param listener 状态监听器。
     * @param emitImmediately 是否立即推送当前状态。
     * @returns 取消订阅函数。
     */
    bind(listener, emitImmediately = true) {
        if (!listener) {
            throw new FlFrameworkException("Guide listener is invalid.");
        }
        this._listeners.add(listener);
        if (emitImmediately) {
            this.safeNotify(listener, this._state);
        }
        return () => {
            this._listeners.delete(listener);
        };
    }
    /**
     * 尝试启动指定或当前可用引导流程。
     *
     * @param key 可选的引导流程 key。
     * @param event 可选的触发事件。
     * @returns 引导结果；没有可启动流程时返回 null。
     */
    async tryStart(key, event) {
        if (key) {
            const flow = this.getFlow(key);
            if (!flow) {
                return null;
            }
            return this.startFlowInternal(flow, false, false, event);
        }
        const flow = this.findEligibleFlow(event);
        if (!flow) {
            return null;
        }
        return this.startFlowInternal(flow, false, true, event);
    }
    /**
     * 启动指定引导流程。
     *
     * @param key 引导流程 key。
     * @param force 是否忽略进度和进入条件强制启动。
     * @param event 可选的触发事件。
     * @returns 引导执行结果。
     */
    async start(key, force = false, event) {
        const flow = this.getFlowOrThrow(key);
        return this.startFlowInternal(flow, force, false, event);
    }
    async startFlowInternal(flow, force, alreadyVerifiedEligible, event) {
        if (this._running || this._isFinishing || this._finishPromise) {
            throw new FlFrameworkException("Guide flow is already running.");
        }
        if (!force && !alreadyVerifiedEligible) {
            if (!flow.repeatable && this._progressAdapter?.isFlowCompleted(flow.key)) {
                return { reason: "skipped", flowKey: flow.key };
            }
            const initialState = this.createRuntimeContext(flow, null, event);
            if (flow.when && !flow.when(initialState)) {
                return { reason: "skipped", flowKey: flow.key };
            }
        }
        this._running = true;
        this._currentFlow = flow;
        this._currentStep = null;
        this._currentStepIndex = -1;
        this._activeFlowToken = {};
        const flowToken = this._activeFlowToken;
        this.emitState("preparing", flow.key, null, -1, [], null);
        const resultPromise = new Promise((resolve) => {
            this._finishResolver = resolve;
        });
        void (async () => {
            try {
                await this.safeCallHost((adapter, context) => adapter.onFlowStart?.(context), this.createRuntimeContext(flow, null, event));
                if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
                    return;
                }
                await this.advanceToNextStep(event);
            }
            catch (error) {
                if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
                    return;
                }
                await this.failCurrentFlow(error);
            }
        })();
        return resultPromise;
    }
    /**
     * 通知业务事件并推进等待中的引导。
     *
     * @param type 事件类型。
     * @param payload 事件负载。
     * @returns 被推进的引导结果；没有完成流程时返回 null。
     */
    async notifyEvent(type, payload) {
        const event = { type: this.normalizeId(type, "Guide event type is invalid."), payload };
        if (this._isFinishing) {
            return null;
        }
        if (this._running && (!this._currentFlow || !this._currentStep)) {
            this.queuePendingEvent(event);
            return null;
        }
        if (!this._running || !this._currentFlow || !this._currentStep) {
            return this.tryStart(undefined, event);
        }
        if (!this.isStepWaitingForEvent(this._currentStep, event.type)) {
            this.queuePendingEvent(event);
            return null;
        }
        if (this._currentStep.completeWhen && !this._currentStep.completeWhen(this.createRuntimeContext(this._currentFlow, this._currentStep, event))) {
            this.queuePendingEvent(event);
            return null;
        }
        return this.completeCurrentStep(event);
    }
    /**
     * 手动完成当前步骤。
     *
     * @param event 可选的完成事件。
     * @returns 引导结果；流程未结束时返回 null。
     */
    async completeCurrentStep(event) {
        if (this._isFinishing) {
            return null;
        }
        if (!this._running || !this._currentFlow || !this._currentStep) {
            return null;
        }
        if (this._activeStepCompletionToken) {
            return null;
        }
        const token = {};
        const flow = this._currentFlow;
        const step = this._currentStep;
        const stepIndex = this._currentStepIndex;
        const flowToken = this._activeFlowToken;
        this._activeStepCompletionToken = token;
        try {
            await this.safeCallHost((adapter, context) => adapter.onStepFinish?.(context), this.createRuntimeContext(flow, step, event));
            if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                return null;
            }
            this._activeStepCompletionToken = null;
            this.releaseAllLocks();
            return this.advanceToNextStep();
        }
        catch (error) {
            if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
                return null;
            }
            return this.failCurrentFlow(error);
        }
        finally {
            if (this._activeStepCompletionToken === token) {
                this._activeStepCompletionToken = null;
            }
        }
    }
    /**
     * 跳过当前引导流程。
     *
     * @param markCompleted 是否把流程标记为已完成。
     * @returns 引导结果；没有运行中流程时返回 null。
     */
    async skip(markCompleted = false) {
        if (this._isFinishing) {
            return this._finishPromise;
        }
        if (!this._running || !this._currentFlow) {
            return null;
        }
        return this.finishCurrentFlow("skipped", markCompleted);
    }
    /**
     * 取消当前引导流程。
     *
     * @returns 引导结果；没有运行中流程时返回 null。
     */
    async cancel() {
        if (this._isFinishing) {
            return this._finishPromise;
        }
        if (!this._running || !this._currentFlow) {
            return null;
        }
        return this.finishCurrentFlow("cancelled", false);
    }
    /**
     * 重置指定流程进度。
     *
     * @param key 引导流程 key。
     */
    resetProgress(key) {
        this.assertGuideKey(key);
        this._progressAdapter?.setFlowCompleted(key, false);
    }
    async advanceToNextStep(event) {
        const flow = this._currentFlow;
        const flowToken = this._activeFlowToken;
        if (!flow) {
            return null;
        }
        let nextIndex = this._currentStepIndex + 1;
        while (nextIndex < flow.steps.length) {
            const step = flow.steps[nextIndex];
            if (!step.when || step.when(this.createRuntimeContext(flow, step, event))) {
                this._currentStep = step;
                this._currentStepIndex = nextIndex;
                await this.enterStep(flow, step, nextIndex, flowToken, event);
                return null;
            }
            nextIndex++;
        }
        if (!this.isCurrentFlowSnapshot(flow, flowToken)) {
            return null;
        }
        return this.finishCurrentFlow("completed", true);
    }
    async enterStep(flow, step, stepIndex, flowToken, event) {
        this.releaseAllLocks();
        this.emitState("running", flow.key, step.key, stepIndex, [], null);
        try {
            this.acquireStepLocks(flow, step, event);
            await this.safeCallHost((adapter, context) => adapter.onStepStart?.(context), this.createRuntimeContext(flow, step, event));
            if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                return;
            }
            for (const action of step.actions ?? []) {
                try {
                    await this.executeAction(action, flow, step, event);
                }
                catch (error) {
                    if (!action.continueOnError) {
                        throw error;
                    }
                }
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
            }
            if (this.shouldWait(step, event)) {
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
                this.emitState("waiting", flow.key, step.key, stepIndex, this.getWaitingEvents(step), null);
                return;
            }
            if (step.completeWhen && !step.completeWhen(this.createRuntimeContext(flow, step, event))) {
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
                this.emitState("waiting", flow.key, step.key, stepIndex, this.getWaitingEvents(step), null);
                return;
            }
            const autoComplete = step.autoComplete ?? true;
            if (autoComplete) {
                if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                    return;
                }
                await this.completeCurrentStep(event);
            }
        }
        catch (error) {
            if (!this.isCurrentStepSnapshot(flow, step, stepIndex, flowToken)) {
                return;
            }
            await this.failCurrentFlow(error);
        }
    }
    acquireStepLocks(flow, step, event) {
        for (const lock of step.locks ?? []) {
            const id = lock.id ? this.normalizeId(lock.id, "Guide lock id is invalid.") : this.normalizeId(lock.type, "Guide lock type is invalid.");
            let handle = null;
            if (this._hostAdapter?.acquireLock) {
                const acquired = this._hostAdapter.acquireLock(lock, this.createRuntimeContext(flow, step, event));
                if (acquired) {
                    handle = acquired;
                }
            }
            this._activeLocks.push({ id, handle });
        }
    }
    async executeAction(action, flow, step, event) {
        if (!action || !action.type) {
            throw new FlFrameworkException("Guide action is invalid.");
        }
        if (!this._hostAdapter?.executeAction) {
            return;
        }
        await this._hostAdapter.executeAction(action, this.createRuntimeContext(flow, step, event));
    }
    async failCurrentFlow(error) {
        if (!this._currentFlow) {
            return null;
        }
        this.emitState("failed", this._currentFlow.key, this._currentStep?.key ?? null, this._currentStepIndex, [], error);
        return this.finishCurrentFlow("failed", false, error);
    }
    async finishCurrentFlow(reason, markCompleted, error) {
        if (this._finishPromise) {
            return this._finishPromise;
        }
        this._isFinishing = true;
        let resolveFinish = () => undefined;
        let rejectFinish = () => undefined;
        const finishPromise = new Promise((resolve, reject) => {
            resolveFinish = resolve;
            rejectFinish = reject;
        });
        this._finishPromise = finishPromise;
        this.finishCurrentFlowOnce(reason, markCompleted, error, finishPromise)
            .then(resolveFinish, rejectFinish);
        return finishPromise;
    }
    async finishCurrentFlowOnce(reason, markCompleted, error, finishPromise) {
        const flow = this._currentFlow;
        if (!flow) {
            if (finishPromise && this._finishPromise === finishPromise) {
                this._finishPromise = null;
            }
            this._isFinishing = false;
            throw new FlFrameworkException("Guide flow is not running.");
        }
        const step = this._currentStep;
        this.releaseAllLocks();
        this._activeFlowToken = null;
        this._activeStepCompletionToken = null;
        if (markCompleted) {
            this._progressAdapter?.setFlowCompleted(flow.key, true);
        }
        const result = error ? { reason, flowKey: flow.key, error } : { reason, flowKey: flow.key };
        const context = this.createRuntimeContext(flow, step, undefined);
        try {
            await this.safeCallHost((adapter, runtimeContext) => adapter.onFlowFinish?.(result, runtimeContext), context);
        }
        catch {
            // Finish callbacks belong to the host presentation layer; cleanup and result delivery must continue.
        }
        finally {
            this._running = false;
            this._currentFlow = null;
            this._currentStep = null;
            this._currentStepIndex = -1;
            if (finishPromise && this._finishPromise === finishPromise) {
                this._finishPromise = null;
            }
            this._isFinishing = false;
            this.emitState(reason === "completed" ? "completed" : reason === "skipped" ? "skipped" : reason === "failed" ? "failed" : "idle", flow.key, null, -1, [], error ?? null);
            const resolver = this._finishResolver;
            this._finishResolver = null;
            resolver?.(result);
            if (reason !== "failed" && reason !== "skipped") {
                this.emitState("idle", null, null, -1, [], null);
            }
            this.schedulePendingEventDrain();
        }
        return result;
    }
    getFlow(key) {
        this.assertGuideKey(key);
        return this._flows.get(key.id)?.flow ?? null;
    }
    getFlowOrThrow(key) {
        const flow = this.getFlow(key);
        if (!flow) {
            throw new FlFrameworkException(`Guide flow ${key.id} is not registered.`);
        }
        return flow;
    }
    findEligibleFlow(event) {
        for (const flow of this.getSortedFlows(event)) {
            if (!flow.repeatable && this._progressAdapter?.isFlowCompleted(flow.key)) {
                continue;
            }
            if (!flow.when || flow.when(this.createRuntimeContext(flow, null, event))) {
                return flow;
            }
        }
        return null;
    }
    queuePendingEvent(event) {
        if (this._pendingEventLimit <= 0) {
            return;
        }
        this._pendingEvents.push(event);
        while (this._pendingEvents.length > this._pendingEventLimit) {
            this._pendingEvents.shift();
        }
    }
    schedulePendingEventDrain() {
        if (this._drainingPendingEvents || this._pendingEvents.length <= 0) {
            return;
        }
        this._drainingPendingEvents = true;
        Promise.resolve()
            .then(() => this.drainPendingEvents())
            .catch(() => undefined);
    }
    drainPendingEvents() {
        try {
            while (!this._running && !this._isFinishing && this._pendingEvents.length > 0) {
                const event = this._pendingEvents.shift();
                if (!event) {
                    continue;
                }
                const flow = this.findEligibleFlow(event);
                if (!flow) {
                    continue;
                }
                const resultPromise = this.startFlowInternal(flow, false, true, event);
                resultPromise
                    .catch(() => undefined)
                    .finally(() => this.schedulePendingEventDrain());
                return;
            }
        }
        finally {
            this._drainingPendingEvents = false;
        }
    }
    getSortedFlows(event) {
        if (this._sortedFlowCacheDirty) {
            this._sortedFlowCache = Array.from(this._flows.values())
                .map((record) => record.flow)
                .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
            this._sortedFlowCacheDirty = false;
        }
        if (event) {
            let eventFlows = this._eventFlowCache.get(event.type);
            if (!eventFlows) {
                eventFlows = this._sortedFlowCache.filter((flow) => this.canFlowStartFromEvent(flow, event.type));
                this._eventFlowCache.set(event.type, eventFlows);
            }
            return eventFlows;
        }
        return this._sortedFlowCache;
    }
    invalidateFlowCache() {
        this._sortedFlowCacheDirty = true;
        this._eventFlowCache.clear();
    }
    validateFlow(flow) {
        if (!flow || !isGuideKey(flow.key)) {
            throw new FlFrameworkException("Guide flow key is invalid.");
        }
        this.registerKey(flow.key);
        if (!flow.steps || flow.steps.length <= 0) {
            throw new FlFrameworkException("Guide flow steps are invalid.");
        }
        const seenSteps = new Set();
        for (const step of flow.steps) {
            if (!step || !isGuideKey(step.key)) {
                throw new FlFrameworkException("Guide step key is invalid.");
            }
            this.registerKey(step.key);
            if (seenSteps.has(step.key.id)) {
                throw new FlFrameworkException(`Guide step ${step.key.id} is duplicated.`);
            }
            seenSteps.add(step.key.id);
        }
        this.normalizeTriggerEvents(flow.triggerEvents);
    }
    createFlowFromConfig(namespace, config) {
        const normalizedNamespace = this.normalizeId(namespace, "Guide config namespace is invalid.");
        if (!config || !config.steps || config.steps.length <= 0) {
            throw new FlFrameworkException("Guide flow config is invalid.");
        }
        return {
            key: this.resolveConfigKey(normalizedNamespace, config.key),
            priority: config.priority,
            repeatable: config.repeatable,
            triggerEvents: this.normalizeTriggerEvents(config.triggerEvents),
            steps: config.steps.map((step) => this.createStepFromConfig(normalizedNamespace, step)),
            when: this.resolveConfigCondition(config.when)
        };
    }
    createStepFromConfig(namespace, config) {
        if (!config) {
            throw new FlFrameworkException("Guide step config is invalid.");
        }
        return {
            key: this.resolveConfigKey(namespace, config.key),
            actions: config.actions?.slice(),
            autoComplete: config.autoComplete,
            completeWhen: this.resolveConfigCondition(config.completeWhen),
            locks: config.locks?.slice(),
            waitEvent: Array.isArray(config.waitEvent) ? config.waitEvent.slice() : config.waitEvent,
            when: this.resolveConfigCondition(config.when)
        };
    }
    resolveConfigKey(namespace, key) {
        if (isGuideKey(key)) {
            this.registerKey(key);
            return key;
        }
        if (typeof key === "string" || Array.isArray(key)) {
            const guideKey = defineGuideKey(namespace, key);
            this.registerKey(guideKey);
            return guideKey;
        }
        throw new FlFrameworkException("Guide config key is invalid.");
    }
    resolveConfigCondition(condition) {
        if (condition == null) {
            return undefined;
        }
        if (typeof condition === "function") {
            return condition;
        }
        return (context) => {
            if (!this._configConditionResolver) {
                throw new FlFrameworkException("Guide config condition resolver is invalid.");
            }
            return this._configConditionResolver(condition, context);
        };
    }
    canFlowStartFromEvent(flow, eventType) {
        if (flow.triggerEvents !== undefined) {
            const triggerEvents = this.normalizeTriggerEvents(flow.triggerEvents);
            return triggerEvents.includes(eventType);
        }
        return Boolean(flow.when);
    }
    normalizeTriggerEvents(triggerEvents) {
        if (!triggerEvents) {
            return [];
        }
        return triggerEvents.map((eventType) => this.normalizeId(eventType, "Guide trigger event type is invalid."));
    }
    validateTriggerEvents(triggerEvents, flowKey, issues, options) {
        const events = triggerEvents ?? [];
        if (options.requireTriggerEvents && events.length <= 0) {
            issues.push({
                code: "guide-flow-missing-trigger",
                flowKey,
                message: "Guide flow should declare triggerEvents in large projects.",
                severity: "warning"
            });
        }
        for (const eventType of events) {
            this.validateKnownEvent(eventType, flowKey, undefined, issues, options);
        }
    }
    validateWaitEvents(waitEvent, flowKey, stepKey, issues, options) {
        const events = !waitEvent ? [] : typeof waitEvent === "string" ? [waitEvent] : waitEvent;
        for (const eventType of events) {
            this.validateKnownEvent(eventType, flowKey, stepKey, issues, options);
        }
    }
    validateKnownEvent(eventType, flowKey, stepKey, issues, options) {
        const normalizedEvent = this.tryNormalizeText(eventType);
        if (!normalizedEvent) {
            issues.push({
                code: "guide-event-invalid",
                flowKey,
                message: "Guide event type is invalid.",
                severity: "error",
                stepKey
            });
            return;
        }
        if (options.knownEventTypes && !options.knownEventTypes.includes(normalizedEvent)) {
            issues.push({
                code: "guide-event-unknown",
                eventType: normalizedEvent,
                flowKey,
                message: `Guide event ${normalizedEvent} is not declared in knownEventTypes.`,
                severity: "error",
                stepKey
            });
        }
    }
    validateActions(actions, flowKey, stepKey, issues, options) {
        for (const action of actions ?? []) {
            const actionType = this.tryNormalizeText(action?.type);
            if (!actionType) {
                issues.push({
                    code: "guide-action-invalid",
                    flowKey,
                    message: "Guide action type is invalid.",
                    severity: "error",
                    stepKey
                });
                continue;
            }
            if (options.supportedActionTypes && !options.supportedActionTypes.includes(actionType)) {
                issues.push({
                    actionType,
                    code: "guide-action-unsupported",
                    flowKey,
                    message: `Guide action ${actionType} is not supported by host adapter.`,
                    severity: "error",
                    stepKey
                });
            }
        }
    }
    validateConfigConditionDescriptor(condition, flowKey, stepKey, code, issues, options) {
        if (condition == null || typeof condition === "function") {
            return;
        }
        const conditionId = typeof condition === "string" ? this.tryNormalizeText(condition) : this.tryNormalizeText(condition.id);
        if (!conditionId) {
            issues.push({
                code: "guide-condition-invalid",
                flowKey,
                message: "Guide condition id is invalid.",
                severity: "error",
                stepKey
            });
            return;
        }
        if (options.supportedConditionIds && !options.supportedConditionIds.includes(conditionId)) {
            issues.push({
                code,
                conditionId,
                flowKey,
                message: `Guide condition ${conditionId} is not supported by condition resolver.`,
                severity: "error",
                stepKey
            });
        }
    }
    tryResolveConfigKeyId(namespace, key, issues, kind) {
        try {
            if (isGuideKey(key)) {
                return key.id;
            }
            if (typeof key === "string" || Array.isArray(key)) {
                return defineGuideKey(namespace, key).id;
            }
        }
        catch {
            // Fall through to issue below.
        }
        issues.push({
            code: kind === "flow" ? "guide-flow-key-invalid" : "guide-step-key-invalid",
            message: kind === "flow" ? "Guide flow key is invalid." : "Guide step key is invalid.",
            severity: "error"
        });
        return undefined;
    }
    createValidationResult(issues) {
        return /*#__PURE__*/ Object.freeze({
            valid: !issues.some((issue) => issue.severity === "error"),
            issues: /*#__PURE__*/ Object.freeze(issues.slice())
        });
    }
    tryNormalizeText(value) {
        if (typeof value !== "string") {
            return null;
        }
        const text = value.trim();
        return text.length > 0 ? text : null;
    }
    createRuntimeContext(flow, step, event) {
        return {
            module: this,
            flow,
            step,
            state: this._state,
            event
        };
    }
    shouldWait(step, event) {
        if (step.waitEvent && (!event || !this.isStepWaitingForEvent(step, event.type))) {
            return true;
        }
        return step.autoComplete === false;
    }
    getWaitingEvents(step) {
        if (!step.waitEvent) {
            return [];
        }
        return typeof step.waitEvent === "string" ? [step.waitEvent] : step.waitEvent.slice();
    }
    isStepWaitingForEvent(step, type) {
        const waitingEvents = this.getWaitingEvents(step);
        return waitingEvents.length > 0 && waitingEvents.includes(type);
    }
    async safeCallHost(callback, context) {
        if (!this._hostAdapter) {
            return;
        }
        await callback(this._hostAdapter, context);
    }
    releaseAllLocks() {
        const locks = this._activeLocks.splice(0).reverse();
        for (const lock of locks) {
            try {
                lock.handle?.release();
            }
            catch {
                // Lock release belongs to host runtime; keep cleanup progressing.
            }
        }
    }
    emitState(status, flowKey, stepKey, stepIndex, waitingFor, error) {
        this._state = this.createState(status, flowKey, stepKey, stepIndex, waitingFor, error);
        for (const listener of Array.from(this._listeners)) {
            this.safeNotify(listener, this._state);
        }
    }
    createState(status, flowKey, stepKey, stepIndex, waitingFor, error) {
        return /*#__PURE__*/ Object.freeze({
            status,
            flowKey,
            stepKey,
            stepIndex,
            version: ++this._version,
            updatedAt: this._nowProvider(),
            waitingFor: /*#__PURE__*/ Object.freeze(waitingFor.slice()),
            error
        });
    }
    safeNotify(listener, state) {
        try {
            listener(state);
        }
        catch {
            // Listener errors belong to the presentation layer; keep guide state propagation alive.
        }
    }
    isCurrentFlowSnapshot(flow, flowToken = this._activeFlowToken) {
        return this._running && this._currentFlow === flow && this._activeFlowToken === flowToken;
    }
    isCurrentStepSnapshot(flow, step, stepIndex, flowToken = this._activeFlowToken) {
        return this.isCurrentFlowSnapshot(flow, flowToken)
            && this._currentStep === step
            && this._currentStepIndex === stepIndex;
    }
    assertGuideKey(key) {
        if (!isGuideKey(key)) {
            throw new FlFrameworkException("Guide key is invalid.");
        }
    }
    normalizeId(value, message) {
        const text = String(value).trim();
        if (!text) {
            throw new FlFrameworkException(message);
        }
        return text;
    }
}

var index$4 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    GuideModule: GuideModule,
    buildGuideId: buildGuideId,
    collectGuideKeys: collectGuideKeys,
    defineGuideKey: defineGuideKey,
    defineGuideTree: defineGuideTree,
    isGuideKey: isGuideKey
});

/**
 * 定时器取消异常，在 `waitSeconds` 被主动取消或模块销毁时抛出。
 */
class TimerCancelledException extends FlFrameworkException {
    /**
     * 被取消的定时器唯一编号。
     */
    timerId;
    constructor(timerId, message = `Timer ${timerId} was cancelled.`) {
        super(message);
        this.name = "TimerCancelledException";
        this.timerId = timerId;
    }
}
/**
 * 定时器运行模式枚举。
 */
var TimerMode;
/*#__PURE__*/ (function (TimerMode) {
    /** 单次延迟触发。 */
    TimerMode["Once"] = "once";
    /** 固定间隔循环触发（无限或有限次数）。 */
    TimerMode["Interval"] = "interval";
    /** 每帧触发。 */
    TimerMode["EveryFrame"] = "every-frame";
    /** 倒计时步进触发。 */
    TimerMode["Countdown"] = "countdown";
})(TimerMode || (TimerMode = {}));

const DEFAULT_GROUP_NAME = "default";
const DEFAULT_MAX_TICKS_PER_FRAME = 10;
const MAX_POOLED_TIMER_NODES = 256;
class MutableTimerTickInfo {
    id = 0;
    deltaSeconds = 0;
    elapsedSeconds = 0;
    tickCount = 0;
}
class TimerNode {
    id = 0;
    mode = TimerMode.Once;
    group = DEFAULT_GROUP_NAME;
    groupState = null;
    owner = null;
    tag = undefined;
    useUnscaledTime = false;
    isPaused = false;
    timeScale = 1;
    delayOrInterval = 0;
    durationSeconds = 0;
    remainingRepeats = 1;
    maxTicksPerFrame = DEFAULT_MAX_TICKS_PER_FRAME;
    immediatePending = false;
    accumulator = 0;
    elapsedSeconds = 0;
    tickCount = 0;
    spawnEpoch = 0;
    inUse = false;
    callback = null;
    countdownTick = null;
    onComplete = null;
    onCancelInternal = null;
    tickInfo = new MutableTimerTickInfo();
    prev = null;
    next = null;
    reset() {
        this.id = 0;
        this.mode = TimerMode.Once;
        this.group = DEFAULT_GROUP_NAME;
        this.groupState = null;
        this.owner = null;
        this.tag = undefined;
        this.useUnscaledTime = false;
        this.isPaused = false;
        this.timeScale = 1;
        this.delayOrInterval = 0;
        this.durationSeconds = 0;
        this.remainingRepeats = 1;
        this.maxTicksPerFrame = DEFAULT_MAX_TICKS_PER_FRAME;
        this.immediatePending = false;
        this.accumulator = 0;
        this.elapsedSeconds = 0;
        this.tickCount = 0;
        this.spawnEpoch = 0;
        this.inUse = false;
        this.callback = null;
        this.countdownTick = null;
        this.onComplete = null;
        this.onCancelInternal = null;
        this.tickInfo.id = 0;
        this.tickInfo.deltaSeconds = 0;
        this.tickInfo.elapsedSeconds = 0;
        this.tickInfo.tickCount = 0;
        this.prev = null;
        this.next = null;
    }
}
class TimerHandleImpl {
    _module;
    id;
    constructor(_module, id) {
        this._module = _module;
        this.id = id;
    }
    get isActive() {
        return this._module.hasTimer(this.id);
    }
    get isPaused() {
        return this._module.isTimerPaused(this.id);
    }
    pause() {
        this._module.pauseTimer(this.id);
    }
    resume() {
        this._module.resumeTimer(this.id);
    }
    cancel() {
        return this._module.cancel(this.id);
    }
}
const INACTIVE_HANDLE = /*#__PURE__*/ Object.freeze({
    id: 0,
    isActive: false,
    isPaused: false,
    pause() {
    },
    resume() {
    },
    cancel() {
        return false;
    }
});
/**
 * 受控帧驱动定时器模块。
 * 挂载在 `FLFrameworkLaunch.update` 下，支持全局与分组级暂停/倍速缩放、真实时钟模式、宿主作用域批量解绑及每帧零临时分配轮询。
 */
class TimerModule extends FLFrameworkModule {
    _activeById = new Map();
    _nodesByOwner = new Map();
    _groups = new Map();
    _nodePool = [];
    _head = null;
    _tail = null;
    _cursorNext = null;
    _nextId = 1;
    _tickEpoch = 0;
    _isUpdating = false;
    _isPaused = false;
    _timeScale = 1;
    /**
     * 模块轮询优先级（高于 UIModule/EntityModule/ProcedureModule，保证帧定时回调先于同帧 UI 刷新，且在 shutdown 时晚于业务层销毁）。
     * @returns 模块优先级数值。
     */
    get priority() {
        return 30;
    }
    /**
     * 模块诊断标识，供诊断系统松耦合发现。
     * @returns 诊断标识字符串。
     */
    get diagnosticModuleId() {
        return "timer";
    }
    /**
     * 当前活动定时器总数。
     * @returns 活动定时器数量。
     */
    get activeCount() {
        return this._activeById.size;
    }
    /**
     * 全局缩放时钟是否处于暂停状态。
     * @returns 暂停时返回 `true`。
     */
    get isPaused() {
        return this._isPaused;
    }
    /**
     * 获取全局时间缩放倍率。
     * @returns 当前全局时间倍率。
     */
    get timeScale() {
        return this._timeScale;
    }
    /**
     * 设置全局时间缩放倍率（`>= 0`）。
     * @param value 目标时间倍率。
     */
    set timeScale(value) {
        this._timeScale = this.sanitizeScale(value, "Global timer timeScale must be a finite number >= 0.");
    }
    /**
     * 初始化定时器模块。
     */
    init() {
        super.init();
        this._isPaused = false;
        this._timeScale = 1;
        this.ensureGroup(DEFAULT_GROUP_NAME);
    }
    /**
     * 每帧推进全部活动定时器（空队列或常规推进零临时对象分配）。
     * @param elapseSeconds 逻辑流逝时间（秒）。
     * @param realElapseSeconds 真实流逝时间（秒）。
     */
    update(elapseSeconds, realElapseSeconds) {
        if (this._head === null) {
            return;
        }
        const safeScaledBase = elapseSeconds > 0 && Number.isFinite(elapseSeconds) ? elapseSeconds : 0;
        const safeRealBase = realElapseSeconds > 0 && Number.isFinite(realElapseSeconds) ? realElapseSeconds : 0;
        const currentEpoch = ++this._tickEpoch;
        const prevUpdating = this._isUpdating;
        const prevCursorNext = this._cursorNext;
        this._isUpdating = true;
        let firstError = null;
        try {
            let current = this._head;
            while (current !== null) {
                this._cursorNext = current.next;
                if (current.inUse && current.spawnEpoch !== currentEpoch && !current.isPaused) {
                    try {
                        this.stepNode(current, safeScaledBase, safeRealBase);
                    }
                    catch (error) {
                        firstError ??= error;
                    }
                }
                current = this._cursorNext;
            }
        }
        finally {
            this._cursorNext = prevCursorNext;
            this._isUpdating = prevUpdating;
        }
        if (firstError !== null) {
            throw firstError;
        }
    }
    /**
     * 销毁模块并取消全部未完成定时器。
     */
    destroy() {
        this.cancelAll();
        this._groups.clear();
        this._nodePool.length = 0;
        this._isPaused = false;
        this._timeScale = 1;
        this._isUpdating = false;
        this._cursorNext = null;
    }
    /**
     * 暂停全局缩放时钟定时器（不影响 `useUnscaledTime: true` 的定时器）。
     */
    pause() {
        this._isPaused = true;
    }
    /**
     * 恢复全局缩放时钟定时器。
     */
    resume() {
        this._isPaused = false;
    }
    /**
     * 判断指定编号的定时器是否仍处于活动状态。
     * @param timerId 定时器编号。
     * @returns 活动时返回 `true`。
     */
    hasTimer(timerId) {
        return this._activeById.has(timerId);
    }
    /**
     * 判断指定编号的定时器自身是否暂停。
     * @param timerId 定时器编号。
     * @returns 暂停时返回 `true`。
     */
    isTimerPaused(timerId) {
        return this._activeById.get(timerId)?.isPaused ?? false;
    }
    /**
     * 暂停指定编号的定时器。
     * @param timerId 定时器编号。
     * @returns 若找到活动定时器则返回 `true`。
     */
    pauseTimer(timerId) {
        const node = this._activeById.get(timerId);
        if (!node) {
            return false;
        }
        node.isPaused = true;
        return true;
    }
    /**
     * 恢复指定编号的定时器。
     * @param timerId 定时器编号。
     * @returns 若找到活动定时器则返回 `true`。
     */
    resumeTimer(timerId) {
        const node = this._activeById.get(timerId);
        if (!node) {
            return false;
        }
        node.isPaused = false;
        return true;
    }
    /**
     * 注册单次延迟定时器。
     * @param delaySeconds 延迟秒数（`<= 0` 时在下一帧触发）。
     * @param callback 到期回调。
     * @param options 调度选项。
     * @returns 定时器控制句柄。
     */
    once(delaySeconds, callback, options) {
        this.assertCallback(callback);
        const node = this.acquireNode(TimerMode.Once, options);
        node.delayOrInterval = this.sanitizeNonNegative(delaySeconds);
        node.remainingRepeats = 1;
        node.callback = callback;
        this.linkNode(node);
        return new TimerHandleImpl(this, node.id);
    }
    /**
     * 注册无限循环间隔定时器。
     * @param intervalSeconds 间隔秒数（`<= 0` 时每帧触发一次）。
     * @param callback 触发回调。
     * @param options 循环调度选项。
     * @returns 定时器控制句柄。
     */
    loop(intervalSeconds, callback, options) {
        return this.repeat(intervalSeconds, Number.POSITIVE_INFINITY, callback, options);
    }
    /**
     * 注册指定次数的循环间隔定时器。
     * @param intervalSeconds 间隔秒数（`<= 0` 时每帧触发一次）。
     * @param repeatCount 总触发次数（`<= 0` 时直接返回非活动句柄）。
     * @param callback 触发回调。
     * @param options 循环调度选项。
     * @returns 定时器控制句柄。
     */
    repeat(intervalSeconds, repeatCount, callback, options) {
        this.assertCallback(callback);
        if (Number.isNaN(repeatCount) || repeatCount <= 0) {
            return INACTIVE_HANDLE;
        }
        const totalRepeats = repeatCount === Number.POSITIVE_INFINITY
            ? Number.POSITIVE_INFINITY
            : Math.floor(repeatCount);
        if (totalRepeats <= 0) {
            return INACTIVE_HANDLE;
        }
        const node = this.acquireNode(TimerMode.Interval, options);
        node.delayOrInterval = this.sanitizeNonNegative(intervalSeconds);
        node.remainingRepeats = totalRepeats;
        node.maxTicksPerFrame = this.sanitizeMaxTicks(options?.maxTicksPerFrame);
        node.immediatePending = Boolean(options?.immediate);
        node.callback = callback;
        this.linkNode(node);
        return new TimerHandleImpl(this, node.id);
    }
    /**
     * 注册每帧回调定时器。
     * @param callback 每帧触发回调。
     * @param options 每帧调度选项。
     * @returns 定时器控制句柄。
     */
    everyFrame(callback, options) {
        this.assertCallback(callback);
        const node = this.acquireNode(TimerMode.EveryFrame, options);
        node.durationSeconds = options?.durationSeconds !== undefined && options.durationSeconds > 0 && Number.isFinite(options.durationSeconds)
            ? options.durationSeconds
            : 0;
        node.callback = callback;
        node.onComplete = options?.onComplete ?? null;
        this.linkNode(node);
        return new TimerHandleImpl(this, node.id);
    }
    /**
     * 注册倒计时定时器。
     * @param durationSeconds 倒计时总时长（秒）。
     * @param stepSeconds 每次步进回调间隔（秒，`<= 0` 表示每帧回调）。
     * @param onTick 步进回调，传入剩余秒数与 `[0, 1]` 进度。
     * @param onComplete 倒计时归零完成回调。
     * @param options 倒计时调度选项。
     * @returns 定时器控制句柄。
     */
    countdown(durationSeconds, stepSeconds, onTick, onComplete, options) {
        this.assertCallback(onTick);
        const safeDuration = this.sanitizeNonNegative(durationSeconds);
        if (safeDuration <= 0) {
            const immediateInfo = {
                id: 0,
                deltaSeconds: 0,
                elapsedSeconds: 0,
                tickCount: 1
            };
            onTick(0, 1, immediateInfo);
            onComplete?.();
            return INACTIVE_HANDLE;
        }
        const node = this.acquireNode(TimerMode.Countdown, options);
        node.durationSeconds = safeDuration;
        node.delayOrInterval = this.sanitizeNonNegative(stepSeconds);
        node.maxTicksPerFrame = this.sanitizeMaxTicks(options?.maxTicksPerFrame);
        node.countdownTick = onTick;
        node.onComplete = onComplete ?? null;
        this.linkNode(node);
        if (options?.emitInitial ?? true) {
            node.tickInfo.id = node.id;
            node.tickInfo.deltaSeconds = 0;
            node.tickInfo.elapsedSeconds = 0;
            node.tickInfo.tickCount = 0;
            onTick(safeDuration, 0, node.tickInfo);
            if (!node.inUse) {
                return INACTIVE_HANDLE;
            }
        }
        return new TimerHandleImpl(this, node.id);
    }
    /**
     * 基于受控帧时钟异步等待指定秒数。
     * @param delaySeconds 等待秒数。
     * @param options 等待与取消配置。
     * @returns 正常到期时返回 `true`；配置 `resolveOnCancel: true` 且被取消时返回 `false`。
     */
    waitSeconds(delaySeconds, options) {
        const signal = options?.signal;
        const resolveOnCancel = Boolean(options?.resolveOnCancel);
        if (signal?.aborted) {
            return resolveOnCancel
                ? Promise.resolve(false)
                : Promise.reject(new TimerCancelledException(0, "Timer wait aborted before start."));
        }
        return new Promise((resolve, reject) => {
            let settled = false;
            let handle = null;
            const cleanupAbort = () => {
                if (signal?.removeEventListener) {
                    signal.removeEventListener("abort", onAbort);
                }
            };
            const settleCancelled = (timerId) => {
                if (settled) {
                    return;
                }
                settled = true;
                cleanupAbort();
                if (resolveOnCancel) {
                    resolve(false);
                }
                else {
                    reject(new TimerCancelledException(timerId));
                }
            };
            const onAbort = () => {
                if (handle) {
                    handle.cancel();
                }
                else {
                    settleCancelled(0);
                }
            };
            const node = this.acquireNode(TimerMode.Once, options);
            node.delayOrInterval = this.sanitizeNonNegative(delaySeconds);
            node.remainingRepeats = 1;
            node.callback = () => {
                if (settled) {
                    return;
                }
                settled = true;
                cleanupAbort();
                resolve(true);
            };
            node.onCancelInternal = settleCancelled;
            this.linkNode(node);
            if (signal?.addEventListener) {
                handle = new TimerHandleImpl(this, node.id);
                signal.addEventListener("abort", onAbort, { once: true });
            }
        });
    }
    /**
     * 按编号取消定时器。
     * @param timerId 定时器编号。
     * @returns 成功取消活动定时器时返回 `true`。
     */
    cancel(timerId) {
        const node = this._activeById.get(timerId);
        if (!node) {
            return false;
        }
        this.unlinkAndRecycle(node, true);
        return true;
    }
    /**
     * 取消绑定到指定宿主对象或业务标识的全部定时器。
     * @param owner 宿主对象或标识。
     * @returns 实际取消的定时器数量。
     */
    cancelByOwner(owner) {
        if (owner == null || this._head === null) {
            return 0;
        }
        const ownerSet = this._nodesByOwner.get(owner);
        if (!ownerSet || ownerSet.size === 0) {
            return 0;
        }
        const snapshot = Array.from(ownerSet);
        let cancelled = 0;
        for (let i = 0; i < snapshot.length; i++) {
            const node = snapshot[i];
            if (node.inUse && node.owner === owner) {
                this.unlinkAndRecycle(node, true);
                cancelled += 1;
            }
        }
        return cancelled;
    }
    /**
     * 取消指定分组内的全部定时器。
     * @param group 分组名称。
     * @returns 实际取消的定时器数量。
     */
    cancelGroup(group) {
        const groupName = this.normalizeGroupName(group);
        if (this._head === null) {
            return 0;
        }
        let cancelled = 0;
        let current = this._head;
        while (current !== null) {
            const nextNode = current.next;
            if (current.inUse && current.group === groupName) {
                this.unlinkAndRecycle(current, true);
                cancelled += 1;
            }
            current = nextNode;
        }
        return cancelled;
    }
    /**
     * 取消当前全部活动定时器。
     * @returns 实际取消的定时器数量。
     */
    cancelAll() {
        let cancelled = 0;
        let current = this._head;
        while (current !== null) {
            const next = current.next;
            if (current.inUse) {
                this.unlinkAndRecycle(current, true);
                cancelled += 1;
            }
            current = next;
        }
        return cancelled;
    }
    /**
     * 暂停指定分组。
     * @param group 分组名称。
     */
    pauseGroup(group) {
        this.ensureGroup(this.normalizeGroupName(group)).isPaused = true;
    }
    /**
     * 恢复指定分组。
     * @param group 分组名称。
     */
    resumeGroup(group) {
        this.ensureGroup(this.normalizeGroupName(group)).isPaused = false;
    }
    /**
     * 设置指定分组的时间缩放倍率（`>= 0`）。
     * @param group 分组名称。
     * @param timeScale 分组时间倍率。
     */
    setGroupTimeScale(group, timeScale) {
        const safeScale = this.sanitizeScale(timeScale, `Timer group "${group}" timeScale must be a finite number >= 0.`);
        this.ensureGroup(this.normalizeGroupName(group)).timeScale = safeScale;
    }
    /**
     * 获取指定分组的时间缩放倍率。
     * @param group 分组名称。
     * @returns 分组时间倍率。
     */
    getGroupTimeScale(group) {
        return this._groups.get(this.normalizeGroupName(group))?.timeScale ?? 1;
    }
    /**
     * 判断指定分组是否处于暂停状态。
     * @param group 分组名称。
     * @returns 分组暂停时返回 `true`。
     */
    isGroupPaused(group) {
        return this._groups.get(this.normalizeGroupName(group))?.isPaused ?? false;
    }
    /**
     * 导出定时器模块运行时诊断快照。
     * @param maxSampleCount 最大采样活动定时器条数，默认 `16`。
     * @returns 只读诊断快照。
     */
    dumpDiagnosticsSnapshot(maxSampleCount = 16) {
        const groups = [];
        for (const group of this._groups.values()) {
            groups.push({
                name: group.name,
                isPaused: group.isPaused,
                timeScale: group.timeScale,
                activeCount: group.activeCount
            });
        }
        const limit = Math.max(0, Math.floor(maxSampleCount));
        const sampleTimers = [];
        let current = this._head;
        while (current !== null && sampleTimers.length < limit) {
            if (current.inUse) {
                sampleTimers.push({
                    id: current.id,
                    mode: current.mode,
                    group: current.group,
                    useUnscaledTime: current.useUnscaledTime,
                    isPaused: current.isPaused,
                    elapsedSeconds: current.elapsedSeconds,
                    tickCount: current.tickCount,
                    tag: current.tag
                });
            }
            current = current.next;
        }
        return {
            activeCount: this._activeById.size,
            pooledNodeCount: this._nodePool.length,
            isPaused: this._isPaused,
            timeScale: this._timeScale,
            groups,
            sampleTimers
        };
    }
    stepNode(node, scaledBase, realBase) {
        const groupState = node.groupState;
        let delta;
        if (node.useUnscaledTime) {
            if (groupState?.isPaused) {
                return;
            }
            delta = realBase * node.timeScale;
        }
        else {
            if (this._isPaused || groupState?.isPaused) {
                return;
            }
            const groupScale = groupState ? groupState.timeScale : 1;
            delta = scaledBase * this._timeScale * groupScale * node.timeScale;
        }
        if (node.mode === TimerMode.Once) {
            node.elapsedSeconds += delta;
            node.accumulator += delta;
            if (node.accumulator >= node.delayOrInterval) {
                const cb = node.callback;
                node.tickCount = 1;
                node.tickInfo.id = node.id;
                node.tickInfo.deltaSeconds = node.elapsedSeconds;
                node.tickInfo.elapsedSeconds = node.elapsedSeconds;
                node.tickInfo.tickCount = 1;
                this.unlinkAndRecycle(node, false);
                cb?.(node.tickInfo);
            }
            return;
        }
        if (node.mode === TimerMode.EveryFrame) {
            if (delta <= 0 && node.durationSeconds > 0) {
                return;
            }
            let effectiveDelta = delta;
            let reachedDuration = false;
            if (node.durationSeconds > 0 && node.elapsedSeconds + delta >= node.durationSeconds) {
                effectiveDelta = Math.max(0, node.durationSeconds - node.elapsedSeconds);
                node.elapsedSeconds = node.durationSeconds;
                reachedDuration = true;
            }
            else {
                node.elapsedSeconds += delta;
            }
            node.tickCount += 1;
            node.tickInfo.id = node.id;
            node.tickInfo.deltaSeconds = effectiveDelta;
            node.tickInfo.elapsedSeconds = node.elapsedSeconds;
            node.tickInfo.tickCount = node.tickCount;
            const cb = node.callback;
            const onComplete = node.onComplete;
            if (reachedDuration) {
                this.unlinkAndRecycle(node, false);
                cb?.(node.tickInfo);
                onComplete?.();
            }
            else {
                cb?.(node.tickInfo);
            }
            return;
        }
        if (node.mode === TimerMode.Interval) {
            if (node.immediatePending) {
                node.immediatePending = false;
                this.fireIntervalTick(node, 0);
                if (!node.inUse) {
                    return;
                }
            }
            if (delta <= 0 && node.delayOrInterval > 0) {
                return;
            }
            node.elapsedSeconds += delta;
            if (node.delayOrInterval <= 0) {
                this.fireIntervalTick(node, delta);
                return;
            }
            node.accumulator += delta;
            let ticksThisFrame = 0;
            while (node.inUse && node.accumulator >= node.delayOrInterval && ticksThisFrame < node.maxTicksPerFrame) {
                node.accumulator -= node.delayOrInterval;
                ticksThisFrame += 1;
                this.fireIntervalTick(node, node.delayOrInterval);
            }
            if (node.inUse && node.accumulator >= node.delayOrInterval) {
                node.accumulator %= node.delayOrInterval;
            }
            return;
        }
        if (node.mode === TimerMode.Countdown) {
            if (delta <= 0) {
                return;
            }
            const prevElapsed = node.elapsedSeconds;
            const targetElapsed = Math.min(node.durationSeconds, prevElapsed + delta);
            const actualDelta = targetElapsed - prevElapsed;
            const completed = targetElapsed >= node.durationSeconds;
            if (node.delayOrInterval <= 0) {
                node.elapsedSeconds = targetElapsed;
                this.fireCountdownTick(node, actualDelta, completed);
                return;
            }
            const stepBase = prevElapsed - node.accumulator;
            node.accumulator += actualDelta;
            let stepsThisFrame = 0;
            let steppedElapsed = stepBase;
            while (node.inUse && node.accumulator >= node.delayOrInterval && stepsThisFrame < node.maxTicksPerFrame) {
                node.accumulator -= node.delayOrInterval;
                stepsThisFrame += 1;
                steppedElapsed = Math.min(node.durationSeconds, steppedElapsed + node.delayOrInterval);
                node.elapsedSeconds = steppedElapsed;
                const isFinalStep = completed && node.accumulator <= 1e-9 && steppedElapsed >= node.durationSeconds;
                this.fireCountdownTick(node, node.delayOrInterval, isFinalStep);
            }
            if (node.inUse) {
                node.elapsedSeconds = targetElapsed;
                if (completed) {
                    const tailDelta = node.accumulator;
                    node.accumulator = 0;
                    this.fireCountdownTick(node, tailDelta, true);
                }
                else if (node.accumulator >= node.delayOrInterval) {
                    node.accumulator %= node.delayOrInterval;
                }
            }
        }
    }
    fireIntervalTick(node, stepDelta) {
        node.tickCount += 1;
        if (node.remainingRepeats !== Number.POSITIVE_INFINITY) {
            node.remainingRepeats -= 1;
        }
        const finished = node.remainingRepeats <= 0;
        const cb = node.callback;
        node.tickInfo.id = node.id;
        node.tickInfo.deltaSeconds = stepDelta;
        node.tickInfo.elapsedSeconds = node.elapsedSeconds;
        node.tickInfo.tickCount = node.tickCount;
        if (finished) {
            this.unlinkAndRecycle(node, false);
        }
        cb?.(node.tickInfo);
    }
    fireCountdownTick(node, stepDelta, completed) {
        const remaining = completed ? 0 : Math.max(0, node.durationSeconds - node.elapsedSeconds);
        const progress = completed ? 1 : Math.min(1, Math.max(0, node.elapsedSeconds / node.durationSeconds));
        node.tickCount += 1;
        node.tickInfo.id = node.id;
        node.tickInfo.deltaSeconds = stepDelta;
        node.tickInfo.elapsedSeconds = node.elapsedSeconds;
        node.tickInfo.tickCount = node.tickCount;
        const onTick = node.countdownTick;
        const onComplete = node.onComplete;
        if (completed) {
            this.unlinkAndRecycle(node, false);
            onTick?.(0, 1, node.tickInfo);
            onComplete?.();
        }
        else {
            onTick?.(remaining, progress, node.tickInfo);
        }
    }
    acquireNode(mode, options) {
        const node = this._nodePool.pop() ?? new TimerNode();
        const id = this.allocateTimerId();
        const groupName = this.normalizeGroupName(options?.group);
        const groupState = this.ensureGroup(groupName);
        node.id = id;
        node.mode = mode;
        node.group = groupName;
        node.groupState = groupState;
        node.owner = options?.owner ?? null;
        node.tag = options?.tag;
        node.useUnscaledTime = Boolean(options?.useUnscaledTime);
        node.timeScale = options?.timeScale !== undefined
            ? this.sanitizeScale(options.timeScale, "Timer option timeScale must be a finite number >= 0.")
            : 1;
        node.spawnEpoch = this._isUpdating ? this._tickEpoch : 0;
        node.inUse = true;
        return node;
    }
    linkNode(node) {
        if (this._tail === null) {
            this._head = node;
            this._tail = node;
        }
        else {
            node.prev = this._tail;
            this._tail.next = node;
            this._tail = node;
        }
        this._activeById.set(node.id, node);
        if (node.owner !== null) {
            let ownerSet = this._nodesByOwner.get(node.owner);
            if (!ownerSet) {
                ownerSet = new Set();
                this._nodesByOwner.set(node.owner, ownerSet);
            }
            ownerSet.add(node);
        }
        if (node.groupState) {
            node.groupState.activeCount += 1;
        }
    }
    unlinkAndRecycle(node, notifyCancel) {
        if (!node.inUse) {
            return;
        }
        const timerId = node.id;
        const nodeOwner = node.owner;
        const cancelHook = notifyCancel ? node.onCancelInternal : null;
        if (this._cursorNext === node) {
            this._cursorNext = node.next;
        }
        if (node.prev !== null) {
            node.prev.next = node.next;
        }
        else {
            this._head = node.next;
        }
        if (node.next !== null) {
            node.next.prev = node.prev;
        }
        else {
            this._tail = node.prev;
        }
        this._activeById.delete(timerId);
        if (nodeOwner !== null) {
            const ownerSet = this._nodesByOwner.get(nodeOwner);
            if (ownerSet) {
                ownerSet.delete(node);
                if (ownerSet.size === 0) {
                    this._nodesByOwner.delete(nodeOwner);
                }
            }
        }
        if (node.groupState && node.groupState.activeCount > 0) {
            node.groupState.activeCount -= 1;
        }
        node.reset();
        if (this._nodePool.length < MAX_POOLED_TIMER_NODES) {
            this._nodePool.push(node);
        }
        cancelHook?.(timerId);
    }
    allocateTimerId() {
        let id = this._nextId;
        this._nextId = id >= 0x7fffffff ? 1 : id + 1;
        while (this._activeById.has(id)) {
            id = this._nextId;
            this._nextId = id >= 0x7fffffff ? 1 : id + 1;
        }
        return id;
    }
    ensureGroup(groupName) {
        let state = this._groups.get(groupName);
        if (!state) {
            state = {
                name: groupName,
                isPaused: false,
                timeScale: 1,
                activeCount: 0
            };
            this._groups.set(groupName, state);
        }
        return state;
    }
    normalizeGroupName(group) {
        if (group === undefined) {
            return DEFAULT_GROUP_NAME;
        }
        const trimmed = String(group).trim();
        if (!trimmed) {
            throw new FlFrameworkException("Timer group name cannot be empty.");
        }
        return trimmed;
    }
    sanitizeNonNegative(value) {
        if (typeof value !== "number" || Number.isNaN(value) || value <= 0) {
            return 0;
        }
        return value;
    }
    sanitizeScale(value, errorMessage) {
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            throw new FlFrameworkException(errorMessage);
        }
        return value;
    }
    sanitizeMaxTicks(value) {
        if (value === undefined) {
            return DEFAULT_MAX_TICKS_PER_FRAME;
        }
        if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
            return 1;
        }
        return Math.floor(value);
    }
    assertCallback(callback) {
        if (typeof callback !== "function") {
            throw new FlFrameworkException("Timer callback must be a function.");
        }
    }
}

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
function defaultMonotonicNowMs() {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
        return performance.now();
    }
    return Date.now();
}
function normalizeResetOptions(options) {
    const resetHour = options?.resetHour ?? 0;
    const resetMinute = options?.resetMinute ?? 0;
    const weekStartDay = options?.weekStartDay ?? 1;
    if (!Number.isInteger(resetHour) || resetHour < 0 || resetHour > 23) {
        throw new FlFrameworkException(`[GameClock] Invalid resetHour "${resetHour}". Expected integer in [0, 23].`);
    }
    if (!Number.isInteger(resetMinute) || resetMinute < 0 || resetMinute > 59) {
        throw new FlFrameworkException(`[GameClock] Invalid resetMinute "${resetMinute}". Expected integer in [0, 59].`);
    }
    if (!Number.isInteger(weekStartDay) || weekStartDay < 0 || weekStartDay > 6) {
        throw new FlFrameworkException(`[GameClock] Invalid weekStartDay "${weekStartDay}". Expected integer in [0, 6].`);
    }
    const fixedUtcOffsetMinutes = options?.utcOffsetMinutes;
    if (fixedUtcOffsetMinutes !== undefined && (!Number.isFinite(fixedUtcOffsetMinutes) || fixedUtcOffsetMinutes < -840 || fixedUtcOffsetMinutes > 840)) {
        throw new FlFrameworkException(`[GameClock] Invalid utcOffsetMinutes "${fixedUtcOffsetMinutes}". Expected finite minutes in [-840, 840].`);
    }
    return {
        resetOffsetMs: (resetHour * 60 + resetMinute) * MS_PER_MINUTE,
        fixedUtcOffsetMinutes,
        weekStartDay: weekStartDay
    };
}
function resolveUtcOffsetMinutes(timestampMs, fixedOffsetMinutes) {
    if (fixedOffsetMinutes !== undefined) {
        return fixedOffsetMinutes;
    }
    return -new Date(timestampMs).getTimezoneOffset();
}
function toLogicalWallMs(timestampMs, norm) {
    const offsetMin = resolveUtcOffsetMinutes(timestampMs, norm.fixedUtcOffsetMinutes);
    return timestampMs + offsetMin * MS_PER_MINUTE - norm.resetOffsetMs;
}
function getLogicalDayIndex(timestampMs, norm) {
    return Math.floor(toLogicalWallMs(timestampMs, norm) / MS_PER_DAY);
}
function getLogicalWeekIndex(dayIndex, weekStartDay) {
    // 1970-01-01 (dayIndex = 0) 为星期四 (4)
    const epochOffset = (4 - weekStartDay + 7) % 7;
    return Math.floor((dayIndex + epochOffset) / 7);
}
/**
 * 判断两个毫秒时间戳是否处于同一个逻辑结算日内。
 * @param timeMsA 第一个毫秒时间戳。
 * @param timeMsB 第二个毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 同一结算日返回 `true`。
 */
function isSameResetDay(timeMsA, timeMsB, options) {
    const norm = normalizeResetOptions(options);
    return getLogicalDayIndex(timeMsA, norm) === getLogicalDayIndex(timeMsB, norm);
}
/**
 * 计算从 `startMs` 到 `endMs` 跨越了多少个每日结算刷新点（若 `endMs < startMs` 则返回负数）。
 * @param startMs 起始毫秒时间戳。
 * @param endMs 结束毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 跨越的结算日数量。
 */
function getCrossedResetDays(startMs, endMs, options) {
    const norm = normalizeResetOptions(options);
    return getLogicalDayIndex(endMs, norm) - getLogicalDayIndex(startMs, norm);
}
/**
 * 判断两个毫秒时间戳是否处于同一个逻辑结算周内。
 * @param timeMsA 第一个毫秒时间戳。
 * @param timeMsB 第二个毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 同一结算周返回 `true`。
 */
function isSameResetWeek(timeMsA, timeMsB, options) {
    const norm = normalizeResetOptions(options);
    const weekA = getLogicalWeekIndex(getLogicalDayIndex(timeMsA, norm), norm.weekStartDay);
    const weekB = getLogicalWeekIndex(getLogicalDayIndex(timeMsB, norm), norm.weekStartDay);
    return weekA === weekB;
}
/**
 * 计算从 `startMs` 到 `endMs` 跨越了多少个每周结算刷新点。
 * @param startMs 起始毫秒时间戳。
 * @param endMs 结束毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 跨越的结算周数量。
 */
function getCrossedResetWeeks(startMs, endMs, options) {
    const norm = normalizeResetOptions(options);
    const weekA = getLogicalWeekIndex(getLogicalDayIndex(startMs, norm), norm.weekStartDay);
    const weekB = getLogicalWeekIndex(getLogicalDayIndex(endMs, norm), norm.weekStartDay);
    return weekB - weekA;
}
/**
 * 判断两个毫秒时间戳是否处于同一个逻辑结算自然月内（每月 1 日的 `resetHour:resetMinute` 为月界）。
 * @param timeMsA 第一个毫秒时间戳。
 * @param timeMsB 第二个毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 同一结算月返回 `true`。
 */
function isSameResetMonth(timeMsA, timeMsB, options) {
    const norm = normalizeResetOptions(options);
    const dateA = new Date(toLogicalWallMs(timeMsA, norm));
    const dateB = new Date(toLogicalWallMs(timeMsB, norm));
    return dateA.getUTCFullYear() === dateB.getUTCFullYear() && dateA.getUTCMonth() === dateB.getUTCMonth();
}
/**
 * 计算自 `fromMs` 起下一次每日结算刷新的精确毫秒时间戳（若 `fromMs` 恰好落在刷新整点，则返回下一天的刷新点）。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 下一次每日刷新毫秒时间戳。
 */
function getNextDailyResetMs(fromMs, options) {
    const norm = normalizeResetOptions(options);
    const nextDayIndex = getLogicalDayIndex(fromMs, norm) + 1;
    const offsetMin = resolveUtcOffsetMinutes(fromMs, norm.fixedUtcOffsetMinutes);
    return nextDayIndex * MS_PER_DAY + norm.resetOffsetMs - offsetMin * MS_PER_MINUTE;
}
/**
 * 计算距离下一次每日结算刷新的剩余秒数（向上取整至非负秒数，或精确浮点秒数）。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点与时区规则。
 * @returns 剩余秒数（浮点数，`>= 0`）。
 */
function getSecondsUntilNextDailyReset(fromMs, options) {
    return Math.max(0, (getNextDailyResetMs(fromMs, options) - fromMs) / 1000);
}
/**
 * 计算自 `fromMs` 起下一次每周结算刷新的精确毫秒时间戳。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 下一次每周刷新毫秒时间戳。
 */
function getNextWeeklyResetMs(fromMs, options) {
    const norm = normalizeResetOptions(options);
    const dayIndex = getLogicalDayIndex(fromMs, norm);
    const currentWeekIndex = getLogicalWeekIndex(dayIndex, norm.weekStartDay);
    const epochOffset = (4 - norm.weekStartDay + 7) % 7;
    const nextWeekStartDayIndex = (currentWeekIndex + 1) * 7 - epochOffset;
    const offsetMin = resolveUtcOffsetMinutes(fromMs, norm.fixedUtcOffsetMinutes);
    return nextWeekStartDayIndex * MS_PER_DAY + norm.resetOffsetMs - offsetMin * MS_PER_MINUTE;
}
/**
 * 计算距离下一次每周结算刷新的剩余秒数。
 * @param fromMs 基准毫秒时间戳。
 * @param options 结算刷新点、时区与周起始日规则。
 * @returns 剩余秒数（浮点数，`>= 0`）。
 */
function getSecondsUntilNextWeeklyReset(fromMs, options) {
    return Math.max(0, (getNextWeeklyResetMs(fromMs, options) - fromMs) / 1000);
}
/**
 * 纯客户端被动基准时钟（不发起任何网络请求）。
 * 默认使用本地时间；若联网项目由业务层被动注入一次基准时间戳（`syncTimeMs`），内部将基于单调时钟锚定推进，防止运行中途修改系统时间导致时间跳变。
 */
class GameClock {
    _wallNowMs;
    _monotonicNowMs;
    _defaultSchedule;
    _syncedBaseTimeMs = null;
    _syncedAtMonotonicMs = 0;
    /**
     * 创建客户端游戏时钟实例。
     * @param defaultSchedule 可选默认结算规则。
     * @param providers 可选时钟源注入（用于测试）。
     */
    constructor(defaultSchedule = {}, providers = {}) {
        normalizeResetOptions(defaultSchedule);
        this._defaultSchedule = { ...defaultSchedule };
        this._wallNowMs = providers.wallNowMs ?? (() => Date.now());
        this._monotonicNowMs = providers.monotonicNowMs ?? defaultMonotonicNowMs;
    }
    /**
     * 当前是否已注入外部基准时间。
     * @returns 已注入时返回 `true`。
     */
    get isSynced() {
        return this._syncedBaseTimeMs !== null;
    }
    /**
     * 获取当前实例的默认结算规则。
     * @returns 默认结算规则。
     */
    get defaultSchedule() {
        return this._defaultSchedule;
    }
    /**
     * 更新当前实例的默认结算规则。
     * @param schedule 新的默认结算规则。
     */
    setDefaultSchedule(schedule) {
        normalizeResetOptions(schedule);
        this._defaultSchedule = { ...schedule };
    }
    /**
     * 被动注入外部基准毫秒时间戳（如登录/心跳回包携带的时间戳），并以单调时钟锚定后续流逝时间。
     * @param referenceTimestampMs 外部基准毫秒时间戳。
     */
    syncTimeMs(referenceTimestampMs) {
        if (!Number.isFinite(referenceTimestampMs)) {
            throw new FlFrameworkException(`[GameClock] Invalid referenceTimestampMs "${referenceTimestampMs}".`);
        }
        this._syncedBaseTimeMs = referenceTimestampMs;
        this._syncedAtMonotonicMs = this._monotonicNowMs();
    }
    /**
     * 被动注入外部基准秒级时间戳。
     * @param referenceTimestampSeconds 外部基准秒级时间戳。
     */
    syncTimeSeconds(referenceTimestampSeconds) {
        this.syncTimeMs(referenceTimestampSeconds * 1000);
    }
    /**
     * 清除已注入的基准锚点，恢复使用本地挂钟时间。
     */
    resetSync() {
        this._syncedBaseTimeMs = null;
        this._syncedAtMonotonicMs = 0;
    }
    /**
     * 获取当前毫秒时间戳（若已调用 `syncTimeMs` 则返回单调推进后的基准时间，否则返回本地当前时间）。
     * @returns 当前毫秒时间戳。
     */
    nowMs() {
        if (this._syncedBaseTimeMs === null) {
            return this._wallNowMs();
        }
        const elapsed = Math.max(0, this._monotonicNowMs() - this._syncedAtMonotonicMs);
        return Math.round(this._syncedBaseTimeMs + elapsed);
    }
    /**
     * 获取当前秒级时间戳（向下取整）。
     * @returns 当前秒级时间戳。
     */
    nowSeconds() {
        return Math.floor(this.nowMs() / 1000);
    }
    /**
     * 判断给定历史时间戳与当前时钟时刻是否处于同一逻辑结算日。
     * @param timestampMs 历史毫秒时间戳。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 同一结算日返回 `true`。
     */
    isSameResetDayAsNow(timestampMs, overrideOptions) {
        return isSameResetDay(timestampMs, this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }
    /**
     * 计算从给定历史时间戳到当前时钟时刻跨越的结算天数。
     * @param startMs 起始毫秒时间戳。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 跨越的结算天数。
     */
    getCrossedResetDaysToNow(startMs, overrideOptions) {
        return getCrossedResetDays(startMs, this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }
    /**
     * 获取自当前时钟时刻起距离下一次每日刷新的剩余秒数。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 剩余秒数。
     */
    getSecondsUntilDailyReset(overrideOptions) {
        return getSecondsUntilNextDailyReset(this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }
    /**
     * 获取自当前时钟时刻起距离下一次每周刷新的剩余秒数。
     * @param overrideOptions 可选覆盖结算规则。
     * @returns 剩余秒数。
     */
    getSecondsUntilWeeklyReset(overrideOptions) {
        return getSecondsUntilNextWeeklyReset(this.nowMs(), overrideOptions ?? this._defaultSchedule);
    }
}

var index$3 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    GameClock: GameClock,
    TimerCancelledException: TimerCancelledException,
    get TimerMode () { return TimerMode; },
    TimerModule: TimerModule,
    getCrossedResetDays: getCrossedResetDays,
    getCrossedResetWeeks: getCrossedResetWeeks,
    getNextDailyResetMs: getNextDailyResetMs,
    getNextWeeklyResetMs: getNextWeeklyResetMs,
    getSecondsUntilNextDailyReset: getSecondsUntilNextDailyReset,
    getSecondsUntilNextWeeklyReset: getSecondsUntilNextWeeklyReset,
    isSameResetDay: isSameResetDay,
    isSameResetMonth: isSameResetMonth,
    isSameResetWeek: isSameResetWeek
});

/**
 * 标准音频混音通道枚举。
 */
var AudioChannel;
/*#__PURE__*/ (function (AudioChannel) {
    /** 全局主音量总线（控制所有子通道的最终乘算音量与静音）。 */
    AudioChannel["Master"] = "master";
    /** 背景音乐通道。 */
    AudioChannel["BGM"] = "bgm";
    /** 游戏音效通道。 */
    AudioChannel["SFX"] = "sfx";
    /** 角色语音/配音通道。 */
    AudioChannel["Voice"] = "voice";
    /** 界面交互音效通道。 */
    AudioChannel["UI"] = "ui";
})(AudioChannel || (AudioChannel = {}));

/**
 * 默认无宿主空音频后端（用于单元测试、无头构建与未绑定引擎音频前的安全回退）。
 */
class NullAudioBackend {
    _voices = new Map();
    /**
     * 当前模拟存活的底层发声通道数量。
     * @returns 存活通道数量。
     */
    get activeVoiceCount() {
        return this._voices.size;
    }
    /**
     * 启动模拟播放。
     * @param params 播放请求参数。
     * @returns 模拟句柄记录。
     */
    play(params) {
        const record = {
            params,
            volume: params.volume,
            pitch: params.pitch,
            pan: params.pan,
            position: params.startTimeSeconds,
            paused: false
        };
        this._voices.set(params.playId, record);
        return record;
    }
    /**
     * 停止模拟播放。
     * @param playId 播放实例编号。
     */
    stop(playId) {
        this._voices.delete(playId);
    }
    /**
     * 暂停模拟播放。
     * @param playId 播放实例编号。
     */
    pause(playId) {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.paused = true;
        }
    }
    /**
     * 恢复模拟播放。
     * @param playId 播放实例编号。
     */
    resume(playId) {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.paused = false;
        }
    }
    /**
     * 更新模拟实例音量。
     * @param playId 播放实例编号。
     * @param volume 合成音量 `[0, 1]`。
     */
    setVolume(playId, volume) {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.volume = volume;
        }
    }
    /**
     * 更新模拟实例音高。
     * @param playId 播放实例编号。
     * @param pitch 音高倍率。
     */
    setPitch(playId, pitch) {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.pitch = pitch;
        }
    }
    /**
     * 更新模拟实例声像。
     * @param playId 播放实例编号。
     * @param pan 声像 `[-1, 1]`。
     */
    setPan(playId, pan) {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.pan = pan;
        }
    }
    /**
     * 更新模拟播放位置。
     * @param playId 播放实例编号。
     * @param timeSeconds 目标秒数。
     */
    seek(playId, timeSeconds) {
        const voice = this._voices.get(playId);
        if (voice) {
            voice.position = Math.max(0, timeSeconds);
        }
    }
    /**
     * 读取模拟实例当前位置。
     * @param playId 播放实例编号。
     * @returns 当前秒数。
     */
    getPosition(playId) {
        return this._voices.get(playId)?.position ?? 0;
    }
    /**
     * 读取模拟实例当前实时音量（便于测试断言混音与渐变结果）。
     * @param playId 播放实例编号。
     * @returns 实时合成音量；不存在时返回 `-1`。
     */
    getVoiceVolume(playId) {
        return this._voices.get(playId)?.volume ?? -1;
    }
    /**
     * 手动触发指定非循环模拟实例自然播放结束（便于测试验证语音 Ducking 恢复与 `onComplete`）。
     * @param playId 播放实例编号。
     * @returns 成功触发时返回 `true`。
     */
    simulateEnded(playId) {
        const voice = this._voices.get(playId);
        if (!voice) {
            return false;
        }
        this._voices.delete(playId);
        voice.params.onEnded();
        return true;
    }
    /**
     * 清空全部模拟实例。
     */
    destroy() {
        this._voices.clear();
    }
}

/**
 * 基于宿主回调函数的通用跨平台音频后端。
 */
class HookAudioBackend {
    _hooks;
    /**
     * 后端诊断名称。
     */
    name;
    constructor(_hooks, options = {}) {
        this._hooks = _hooks;
        if (!_hooks || typeof _hooks.play !== "function" || typeof _hooks.stop !== "function" || typeof _hooks.setVolume !== "function") {
            throw new FlFrameworkException("HookAudioBackend requires play, stop, and setVolume hooks.");
        }
        this.name = options.name ?? "HookAudioBackend";
    }
    /**
     * 调用宿主 `play` hook。
     * @param params 播放参数。
     * @returns 宿主句柄。
     */
    play(params) {
        return this._hooks.play(params);
    }
    /**
     * 调用宿主 `stop` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    stop(playId, token) {
        this._hooks.stop(playId, token);
    }
    /**
     * 调用宿主 `pause` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    pause(playId, token) {
        this._hooks.pause?.(playId, token);
    }
    /**
     * 调用宿主 `resume` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     */
    resume(playId, token) {
        this._hooks.resume?.(playId, token);
    }
    /**
     * 调用宿主 `setVolume` hook。
     * @param playId 播放编号。
     * @param volume 合成音量 `[0, 1]`。
     * @param token 宿主句柄。
     */
    setVolume(playId, volume, token) {
        this._hooks.setVolume(playId, volume, token);
    }
    /**
     * 调用宿主 `setPitch` hook。
     * @param playId 播放编号。
     * @param pitch 音高倍率。
     * @param token 宿主句柄。
     */
    setPitch(playId, pitch, token) {
        this._hooks.setPitch?.(playId, pitch, token);
    }
    /**
     * 调用宿主 `setPan` hook。
     * @param playId 播放编号。
     * @param pan 声像 `[-1, 1]`。
     * @param token 宿主句柄。
     */
    setPan(playId, pan, token) {
        this._hooks.setPan?.(playId, pan, token);
    }
    /**
     * 调用宿主 `seek` hook。
     * @param playId 播放编号。
     * @param timeSeconds 目标秒数。
     * @param token 宿主句柄。
     */
    seek(playId, timeSeconds, token) {
        this._hooks.seek?.(playId, timeSeconds, token);
    }
    /**
     * 调用宿主 `getPosition` hook。
     * @param playId 播放编号。
     * @param token 宿主句柄。
     * @returns 播放位置秒数。
     */
    getPosition(playId, token) {
        return this._hooks.getPosition ? this._hooks.getPosition(playId, token) : 0;
    }
    /**
     * 调用宿主 `destroy` hook。
     */
    destroy() {
        this._hooks.destroy?.();
    }
}

const DEFAULT_STORAGE_KEY = "audio.settings";
const DEFAULT_AUDIO_BUNDLE = "audio";
const DEFAULT_SFX_COOLDOWN_SECONDS = 0.03;
const DEFAULT_DUCK_TARGET_VOLUME = 0.35;
const DEFAULT_DUCK_ATTACK_SECONDS = 0.12;
const DEFAULT_DUCK_RELEASE_SECONDS = 0.25;
class AudioHandleImpl {
    _module;
    playId;
    assetKey;
    channel;
    constructor(_module, playId, assetKey, channel) {
        this._module = _module;
        this.playId = playId;
        this.assetKey = assetKey;
        this.channel = channel;
    }
    get isPlaying() {
        return this._module.isPlaying(this.playId);
    }
    get isPaused() {
        return this._module.isInstancePaused(this.playId);
    }
    stop(fadeOutSeconds = 0) {
        this._module.stop(this.playId, fadeOutSeconds);
    }
    pause() {
        this._module.pause(this.playId);
    }
    resume() {
        this._module.resume(this.playId);
    }
    setVolume(volume) {
        this._module.setInstanceVolume(this.playId, volume);
    }
    setPitch(pitch) {
        this._module.setInstancePitch(this.playId, pitch);
    }
}
class DroppedAudioHandleImpl {
    assetKey;
    channel;
    playId = 0;
    isPlaying = false;
    isPaused = false;
    constructor(assetKey, channel) {
        this.assetKey = assetKey;
        this.channel = channel;
    }
    stop() { }
    pause() { }
    resume() { }
    setVolume() { }
    setPitch() { }
}
const DROPPED_HANDLE_CACHE = new Map();
const MAX_DROPPED_HANDLE_CACHE = 128;
function createDroppedHandle(assetKey, channel) {
    const cacheKey = `${channel}:${assetKey}`;
    let handle = DROPPED_HANDLE_CACHE.get(cacheKey);
    if (!handle) {
        if (DROPPED_HANDLE_CACHE.size >= MAX_DROPPED_HANDLE_CACHE) {
            const firstKey = DROPPED_HANDLE_CACHE.keys().next().value;
            if (firstKey !== undefined) {
                DROPPED_HANDLE_CACHE.delete(firstKey);
            }
        }
        handle = new DroppedAudioHandleImpl(assetKey, channel);
        DROPPED_HANDLE_CACHE.set(cacheKey, handle);
    }
    return handle;
}
function isDirectClipDescriptor(source) {
    return typeof source === "object" && source !== null && "clip" in source && source.clip != null;
}
function isBundleAssetDescriptor(source) {
    return typeof source === "object" && source !== null && "assetPath" in source;
}
/**
 * 跨引擎通用音频管理模块。
 * 提供五路标准混音总线、BGM 交叉淡入淡出与栈恢复、语音自动压低 BGM（Ducking）、SFX 节流与并发淘汰、以及与 `FLAssetModule` / `StorageModule` 的自动协同。
 */
class AudioModule extends FLFrameworkModule {
    _backend = new NullAudioBackend();
    _assetModule = null;
    _assetScope = null;
    _defaultBundle = DEFAULT_AUDIO_BUNDLE;
    _defaultAssetType = Object;
    _useAssetModuleForStringSource = false;
    _clipLoader = null;
    _storageModule = null;
    _storageKey = DEFAULT_STORAGE_KEY;
    _storageScope = StorageScopes.global();
    _channels = new Map();
    _activeInstances = new Map();
    _lastSfxTriggerTime = new Map();
    _bgmStack = [];
    _activeBgm = null;
    _nextPlayId = 1;
    _lifecycleEpoch = 0;
    _clockSeconds = 0;
    _fadingCount = 0;
    _duckingVoiceCount = 0;
    _bgmDuckingFactor = 1;
    _appFocused = true;
    _pauseOnBlur = true;
    _defaultSfxCooldownSeconds = DEFAULT_SFX_COOLDOWN_SECONDS;
    _bgmDuckTargetVolume = DEFAULT_DUCK_TARGET_VOLUME;
    _bgmDuckAttackSeconds = DEFAULT_DUCK_ATTACK_SECONDS;
    _bgmDuckReleaseSeconds = DEFAULT_DUCK_RELEASE_SECONDS;
    /**
     * 模块轮询优先级（晚于 UI/Entity 销毁并早于 FLAssetModule 销毁，确保销毁时可安全释放持有的音频资源句柄）。
     * @returns 模块优先级数值。
     */
    get priority() {
        return 25;
    }
    /**
     * 模块诊断标识，供诊断系统松耦合发现。
     * @returns 诊断标识字符串。
     */
    get diagnosticModuleId() {
        return "audio";
    }
    /**
     * 当前底层音频播放后端。
     * @returns 音频后端实例。
     */
    get backend() {
        return this._backend;
    }
    /**
     * 当前活动音频实例总数。
     * @returns 活动实例数。
     */
    get activeInstanceCount() {
        return this._activeInstances.size;
    }
    /**
     * 当前主背景音乐逻辑键名（未播放时为 `null`）。
     * @returns 当前 BGM 键名或 `null`。
     */
    get currentBgmKey() {
        return this._activeBgm && !this._activeBgm.disposed ? this._activeBgm.assetKey : null;
    }
    /**
     * 获取切入后台时是否自动暂停全部活动音频。
     * @returns 开启时返回 `true`。
     */
    get pauseOnBlur() {
        return this._pauseOnBlur;
    }
    /**
     * 设置切入后台时是否自动暂停全部活动音频。
     * @param value 是否自动暂停。
     */
    set pauseOnBlur(value) {
        this._pauseOnBlur = Boolean(value);
    }
    /**
     * 获取同键名音效的默认触发冷却时间（秒）。
     * @returns 冷却秒数。
     */
    get defaultSfxCooldownSeconds() {
        return this._defaultSfxCooldownSeconds;
    }
    /**
     * 设置同键名音效的默认触发冷却时间（秒，`>= 0`）。
     * @param value 冷却秒数。
     */
    set defaultSfxCooldownSeconds(value) {
        this._defaultSfxCooldownSeconds = this.clampNonNegative(value);
    }
    /**
     * 获取语音播放期间压低 BGM 的目标倍率 `[0, 1]`。
     * @returns Ducking 目标音量倍率。
     */
    get bgmDuckTargetVolume() {
        return this._bgmDuckTargetVolume;
    }
    /**
     * 设置语音播放期间压低 BGM 的目标倍率 `[0, 1]`。
     * @param value 目标音量倍率 `[0, 1]`。
     */
    set bgmDuckTargetVolume(value) {
        this._bgmDuckTargetVolume = this.clamp01(value);
    }
    /**
     * 初始化音频模块与五路默认混音总线。
     */
    init() {
        super.init();
        this._lifecycleEpoch += 1;
        this._appFocused = true;
        this._bgmDuckingFactor = 1;
        this._duckingVoiceCount = 0;
        this._fadingCount = 0;
        this.initDefaultChannels();
    }
    /**
     * 每帧推进音频渐入渐出与语音 Ducking 包络（无渐变活动时零遍历零分配返回）。
     * @param _elapseSeconds 逻辑帧流逝秒数。
     * @param realElapseSeconds 真实帧流逝秒数（音频渐变默认按真实秒数推进，不受战斗暂停冻结）。
     */
    update(_elapseSeconds, realElapseSeconds) {
        const dt = realElapseSeconds > 0 && Number.isFinite(realElapseSeconds) ? realElapseSeconds : 0;
        this._clockSeconds += dt;
        if (dt <= 0) {
            return;
        }
        const targetDuck = this._duckingVoiceCount > 0 ? this._bgmDuckTargetVolume : 1;
        const needsDuckStep = Math.abs(this._bgmDuckingFactor - targetDuck) > 1e-5;
        if (!needsDuckStep && this._fadingCount === 0) {
            return;
        }
        if (needsDuckStep) {
            const duration = targetDuck < this._bgmDuckingFactor
                ? this._bgmDuckAttackSeconds
                : this._bgmDuckReleaseSeconds;
            if (duration <= 0) {
                this._bgmDuckingFactor = targetDuck;
            }
            else {
                const maxDelta = dt / duration;
                const diff = targetDuck - this._bgmDuckingFactor;
                if (Math.abs(diff) <= maxDelta) {
                    this._bgmDuckingFactor = targetDuck;
                }
                else {
                    this._bgmDuckingFactor += Math.sign(diff) * maxDelta;
                }
            }
        }
        for (const instance of this._activeInstances.values()) {
            if (instance.disposed) {
                continue;
            }
            let volumeDirty = needsDuckStep && instance.channel === AudioChannel.BGM;
            if (instance.isFading && instance.backendStarted && !instance.userPaused && !instance.focusPaused) {
                instance.fadeElapsed += dt;
                if (instance.fadeDuration <= 0 || instance.fadeElapsed >= instance.fadeDuration) {
                    instance.fadeFactor = instance.fadeTargetFactor;
                    instance.isFading = false;
                    if (this._fadingCount > 0) {
                        this._fadingCount -= 1;
                    }
                    if (instance.stopAfterFade) {
                        this.stopInstanceImmediate(instance, false);
                        continue;
                    }
                }
                else {
                    const t = instance.fadeElapsed / instance.fadeDuration;
                    instance.fadeFactor = instance.fadeStartFactor + (instance.fadeTargetFactor - instance.fadeStartFactor) * t;
                }
                volumeDirty = true;
            }
            if (volumeDirty && instance.backendStarted) {
                this.applyInstanceVolume(instance);
            }
        }
    }
    /**
     * 销毁音频模块，停止全部音频并归还底层与资源模块引用。
     */
    destroy() {
        this._lifecycleEpoch += 1;
        this.stopAll();
        try {
            this._backend.destroy?.();
        }
        catch (error) {
            FLLogger.warn("[framework][audio] backend destroy failed", error);
        }
        this._backend = new NullAudioBackend();
        if (this._assetModule && this._assetScope && !this._assetScope.isDisposed) {
            try {
                this._assetModule.disposeAssetScope(this._assetScope);
            }
            catch {
                // Ignore if assetModule was already reset.
            }
        }
        this._assetScope = null;
        this._assetModule = null;
        this._clipLoader = null;
        this._storageModule = null;
        this._lastSfxTriggerTime.clear();
        this._bgmStack.length = 0;
        this._channels.clear();
        this.initDefaultChannels();
        this._appFocused = true;
        this._bgmDuckingFactor = 1;
        this._duckingVoiceCount = 0;
        this._fadingCount = 0;
    }
    /**
     * 注入底层音频播放后端（切换前自动停止旧后端上的活动实例）。
     * @param backend 音频后端实现。
     */
    setBackend(backend) {
        if (!backend) {
            throw new FlFrameworkException("Audio backend is invalid.");
        }
        if (this._backend === backend) {
            return;
        }
        this._lifecycleEpoch += 1;
        this.stopAll();
        this._backend.destroy?.();
        this._backend = backend;
    }
    /**
     * 绑定 `FLAssetModule` 以自动加载与释放音频剪辑资源。
     * @param assetModule 资源模块实例（传 `null` 解绑）。
     * @param defaultBundle 字符串源省略包名时使用的默认 Bundle，默认 `"audio"`。
     * @param defaultAssetType 默认音频剪辑构造函数，默认 `Object`。
     * @param useForStringSource 当播放参数为纯字符串（如 `"bgm/login"` 或 `"audio:bgm/login"`）时是否走 `FLAssetModule` 加载，默认 `true`。
     */
    setAssetModule(assetModule, defaultBundle = DEFAULT_AUDIO_BUNDLE, defaultAssetType = Object, useForStringSource = true) {
        if (this._assetModule && this._assetModule !== assetModule && this._assetScope && !this._assetScope.isDisposed) {
            this._assetModule.disposeAssetScope(this._assetScope);
            this._assetScope = null;
        }
        this._assetModule = assetModule;
        this._defaultBundle = defaultBundle.trim() || DEFAULT_AUDIO_BUNDLE;
        this._defaultAssetType = defaultAssetType;
        this._useAssetModuleForStringSource = assetModule !== null && useForStringSource;
    }
    /**
     * 设置自定义异步剪辑加载器（优先级高于默认 `FLAssetModule` 加载）。
     * @param loader 自定义加载器（传 `null` 清除）。
     */
    setClipLoader(loader) {
        this._clipLoader = loader;
    }
    /**
     * 绑定 `StorageModule` 实现各混音通道音量与静音开关自动持久化。
     * @param storageModule 存储模块实例。
     * @param options 存储键与作用域配置。
     */
    bindStorage(storageModule, options) {
        if (!storageModule) {
            throw new FlFrameworkException("StorageModule for AudioModule.bindStorage is invalid.");
        }
        this._storageModule = storageModule;
        this._storageKey = options?.storageKey?.trim() || DEFAULT_STORAGE_KEY;
        this._storageScope = options?.scope ?? StorageScopes.global();
        if (options?.loadImmediately ?? true) {
            this.loadSettingsFromStorage();
        }
    }
    /**
     * 解除与 `StorageModule` 的持久化绑定。
     */
    unbindStorage() {
        this._storageModule = null;
    }
    /**
     * 设置指定通道的最大并发发声实例上限。
     * @param channel 通道名称。
     * @param maxInstances 最大并发数（`>= 1`）。
     */
    setChannelMaxInstances(channel, maxInstances) {
        if (typeof maxInstances !== "number" || (!Number.isFinite(maxInstances) && maxInstances !== Number.POSITIVE_INFINITY) || maxInstances < 1) {
            throw new FlFrameworkException(`Invalid maxInstances ${maxInstances} for audio channel "${channel}".`);
        }
        const state = this.ensureChannel(channel);
        state.maxInstances = maxInstances === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : Math.floor(maxInstances);
    }
    /**
     * 获取指定通道的最大并发发声实例上限。
     * @param channel 通道名称。
     * @returns 最大并发数。
     */
    getChannelMaxInstances(channel) {
        return this.ensureChannel(channel).maxInstances;
    }
    /**
     * 设置指定混音通道音量 `[0, 1]` 并实时同步活动实例与持久化。
     * @param channel 混音通道名称。
     * @param volume 音量值 `[0, 1]`。
     */
    setVolume(channel, volume) {
        const state = this.ensureChannel(channel);
        const clamped = this.clamp01(volume);
        if (state.volume === clamped) {
            return;
        }
        state.volume = clamped;
        this.refreshChannelVolumes(state.name === AudioChannel.Master ? null : state.name);
        this.persistSettingsToStorage();
    }
    /**
     * 获取指定混音通道设置音量 `[0, 1]`。
     * @param channel 混音通道名称。
     * @returns 通道音量。
     */
    getVolume(channel) {
        return this.ensureChannel(channel).volume;
    }
    /**
     * 设置指定混音通道静音状态并实时同步活动实例与持久化。
     * @param channel 混音通道名称。
     * @param muted 是否静音。
     */
    setMuted(channel, muted) {
        const state = this.ensureChannel(channel);
        const nextMuted = Boolean(muted);
        if (state.muted === nextMuted) {
            return;
        }
        state.muted = nextMuted;
        this.refreshChannelVolumes(state.name === AudioChannel.Master ? null : state.name);
        this.persistSettingsToStorage();
    }
    /**
     * 获取指定混音通道自身是否静音。
     * @param channel 混音通道名称。
     * @returns 静音时返回 `true`。
     */
    isMuted(channel) {
        return this.ensureChannel(channel).muted;
    }
    /**
     * 获取指定混音通道叠加 Master 与前后台焦点后的有效总线音量 `[0, 1]`。
     * @param channel 混音通道名称。
     * @returns 有效总线音量。
     */
    getEffectiveVolume(channel) {
        const master = this.ensureChannel(AudioChannel.Master);
        if (master.muted || (!this._appFocused && this._pauseOnBlur)) {
            return 0;
        }
        const state = this.ensureChannel(channel);
        if (state.muted) {
            return 0;
        }
        if (state.name === AudioChannel.Master) {
            return master.volume;
        }
        return this.clamp01(master.volume * state.volume);
    }
    /**
     * 播放或交叉淡入切换背景音乐（BGM）。
     * @param source 音频源。
     * @param options BGM 播放配置。
     * @returns 音频控制句柄。
     */
    playBgm(source, options) {
        const assetKey = this.resolveAssetKey(source);
        const crossfade = this.clampNonNegative(options?.crossfadeSeconds ?? 0);
        const fadeIn = this.clampNonNegative(options?.fadeInSeconds ?? crossfade);
        const fadeOut = this.clampNonNegative(options?.fadeOutSeconds ?? crossfade);
        if (!options?.restartIfSame && this._activeBgm && !this._activeBgm.disposed && this._activeBgm.assetKey === assetKey) {
            const current = this._activeBgm;
            if (options?.volume !== undefined) {
                current.instanceVolume = this.clamp01(options.volume);
            }
            if (options?.pitch !== undefined && options.pitch > 0 && Number.isFinite(options.pitch)) {
                current.pitch = options.pitch;
                if (current.backendStarted) {
                    this._backend.setPitch?.(current.playId, current.pitch, current.backendToken);
                }
            }
            current.stopAfterFade = false;
            this.startFade(current, 1, fadeIn, false);
            if (current.backendStarted) {
                this.applyInstanceVolume(current);
            }
            return new AudioHandleImpl(this, current.playId, current.assetKey, current.channel);
        }
        if (this._activeBgm && !this._activeBgm.disposed) {
            const previousBgm = this._activeBgm;
            this._activeBgm = null;
            if (fadeOut > 0 && previousBgm.backendStarted && !previousBgm.userPaused) {
                this.startFade(previousBgm, 0, fadeOut, true);
            }
            else {
                this.stopInstanceImmediate(previousBgm, false);
            }
        }
        const instance = this.spawnInstance(AudioChannel.BGM, source, assetKey, {
            ...options,
            loop: options?.loop ?? true,
            fadeInSeconds: fadeIn,
            priority: options?.priority ?? 100
        }, false);
        if (!instance) {
            return createDroppedHandle(assetKey, AudioChannel.BGM);
        }
        this._activeBgm = instance;
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }
    /**
     * 压入临时背景音乐（保存当前 BGM 入栈，后续可通过 `popBgm` 恢复）。
     * @param source 临时 BGM 源。
     * @param options BGM 播放配置。
     * @returns 临时 BGM 控制句柄。
     */
    pushBgm(source, options) {
        if (this._activeBgm && !this._activeBgm.disposed) {
            this._bgmStack.push({
                source: this._activeBgm.source,
                options: {
                    volume: this._activeBgm.instanceVolume,
                    pitch: this._activeBgm.pitch,
                    pan: this._activeBgm.pan,
                    loop: this._activeBgm.loop
                }
            });
        }
        return this.playBgm(source, options);
    }
    /**
     * 弹出当前临时 BGM 并恢复栈顶上一首 BGM；若历史栈为空则停止当前 BGM。
     * @param crossfadeSeconds 恢复切换时的交叉淡入淡出秒数，默认 `0`。
     * @returns 恢复后的 BGM 控制句柄；栈为空时返回 `null`。
     */
    popBgm(crossfadeSeconds = 0) {
        const previous = this._bgmStack.pop();
        if (!previous) {
            this.stopBgm(crossfadeSeconds);
            return null;
        }
        return this.playBgm(previous.source, {
            ...previous.options,
            crossfadeSeconds
        });
    }
    /**
     * 停止当前背景音乐并清空 BGM 压栈历史。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     */
    stopBgm(fadeOutSeconds = 0) {
        this._bgmStack.length = 0;
        if (!this._activeBgm || this._activeBgm.disposed) {
            this._activeBgm = null;
            return;
        }
        const bgm = this._activeBgm;
        this._activeBgm = null;
        const safeFade = this.clampNonNegative(fadeOutSeconds);
        if (safeFade > 0 && bgm.backendStarted && !bgm.userPaused) {
            this.startFade(bgm, 0, safeFade, true);
        }
        else {
            this.stopInstanceImmediate(bgm, false);
        }
    }
    /**
     * 暂停当前背景音乐。
     */
    pauseBgm() {
        if (this._activeBgm && !this._activeBgm.disposed) {
            this.pause(this._activeBgm.playId);
        }
    }
    /**
     * 恢复当前背景音乐。
     */
    resumeBgm() {
        if (this._activeBgm && !this._activeBgm.disposed) {
            this.resume(this._activeBgm.playId);
        }
    }
    /**
     * 播放游戏音效（支持同音效冷却节流、单音效并发上限与通道优先级淘汰）。
     * @param source 音频源。
     * @param options 音效配置。
     * @returns 音频控制句柄。
     */
    playSfx(source, options) {
        return this.playThrottledSound(AudioChannel.SFX, source, options);
    }
    /**
     * 播放界面交互音效（独立 `UI` 通道，支持同音效冷却节流与并发淘汰）。
     * @param source 音频源。
     * @param options 音效配置。
     * @returns 音频控制句柄。
     */
    playUiSound(source, options) {
        return this.playThrottledSound(AudioChannel.UI, source, options);
    }
    /**
     * 播放角色语音/配音（默认打断上一条语音并自动压低 BGM）。
     * @param source 音频源。
     * @param options 语音配置。
     * @returns 音频控制句柄。
     */
    playVoice(source, options) {
        const assetKey = this.resolveAssetKey(source);
        if (options?.interruptPreviousVoice ?? true) {
            this.stopChannel(AudioChannel.Voice, 0);
        }
        const duckBgm = options?.duckBgm ?? true;
        const instance = this.spawnInstance(AudioChannel.Voice, source, assetKey, {
            ...options,
            loop: options?.loop ?? false,
            priority: options?.priority ?? 50
        }, duckBgm);
        if (!instance) {
            return createDroppedHandle(assetKey, AudioChannel.Voice);
        }
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }
    /**
     * 在任意自定义或标准通道播放音频。
     * @param channel 目标混音通道。
     * @param source 音频源。
     * @param options 播放配置。
     * @returns 音频控制句柄。
     */
    play(channel, source, options) {
        const normalizedChannel = this.normalizeChannelName(channel);
        const assetKey = this.resolveAssetKey(source);
        const instance = this.spawnInstance(normalizedChannel, source, assetKey, options, false);
        if (!instance) {
            return createDroppedHandle(assetKey, normalizedChannel);
        }
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }
    /**
     * 判断指定播放编号是否仍处于活动状态。
     * @param playId 播放实例编号。
     * @returns 活动时返回 `true`。
     */
    isPlaying(playId) {
        const instance = this._activeInstances.get(playId);
        return Boolean(instance && !instance.disposed);
    }
    /**
     * 判断指定播放编号是否处于暂停状态。
     * @param playId 播放实例编号。
     * @returns 暂停时返回 `true`。
     */
    isInstancePaused(playId) {
        const instance = this._activeInstances.get(playId);
        return Boolean(instance && (instance.userPaused || instance.focusPaused));
    }
    /**
     * 停止指定播放编号的音频实例。
     * @param playId 播放实例编号。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     * @returns 命中活动实例时返回 `true`。
     */
    stop(playId, fadeOutSeconds = 0) {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        if (this._activeBgm === instance) {
            this._activeBgm = null;
        }
        const safeFade = this.clampNonNegative(fadeOutSeconds);
        if (safeFade > 0 && instance.backendStarted && !instance.userPaused) {
            this.startFade(instance, 0, safeFade, true);
        }
        else {
            this.stopInstanceImmediate(instance, false);
        }
        return true;
    }
    /**
     * 暂停指定播放编号的音频实例。
     * @param playId 播放实例编号。
     * @returns 命中活动实例时返回 `true`。
     */
    pause(playId) {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        if (!instance.userPaused) {
            instance.userPaused = true;
            if (instance.backendStarted && !instance.focusPaused) {
                this._backend.pause(instance.playId, instance.backendToken);
            }
        }
        return true;
    }
    /**
     * 恢复指定播放编号的音频实例。
     * @param playId 播放实例编号。
     * @returns 命中活动实例时返回 `true`。
     */
    resume(playId) {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        if (instance.userPaused) {
            instance.userPaused = false;
            if (instance.backendStarted && !instance.focusPaused) {
                this._backend.resume(instance.playId, instance.backendToken);
                this.applyInstanceVolume(instance);
            }
        }
        return true;
    }
    /**
     * 动态修改指定播放实例的自身相对音量 `[0, 1]`。
     * @param playId 播放实例编号。
     * @param volume 相对音量 `[0, 1]`。
     * @returns 命中活动实例时返回 `true`。
     */
    setInstanceVolume(playId, volume) {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed) {
            return false;
        }
        instance.instanceVolume = this.clamp01(volume);
        if (instance.backendStarted) {
            this.applyInstanceVolume(instance);
        }
        return true;
    }
    /**
     * 动态修改指定播放实例的音高倍率。
     * @param playId 播放实例编号。
     * @param pitch 音高倍率（`> 0`）。
     * @returns 命中活动实例时返回 `true`。
     */
    setInstancePitch(playId, pitch) {
        const instance = this._activeInstances.get(playId);
        if (!instance || instance.disposed || typeof pitch !== "number" || !Number.isFinite(pitch) || pitch <= 0) {
            return false;
        }
        instance.pitch = pitch;
        if (instance.backendStarted) {
            this._backend.setPitch?.(instance.playId, pitch, instance.backendToken);
        }
        return true;
    }
    /**
     * 停止绑定到指定业务宿主对象的全部音频实例。
     * @param owner 业务宿主对象或标识。
     * @returns 停止的实例数量。
     */
    stopByOwner(owner) {
        if (owner == null || this._activeInstances.size === 0) {
            return 0;
        }
        let stopped = 0;
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed && instance.owner === owner) {
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
                stopped += 1;
            }
        }
        return stopped;
    }
    /**
     * 停止指定通道的全部活动音频实例。
     * @param channel 混音通道名称。
     * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
     * @returns 受影响的实例数量。
     */
    stopChannel(channel, fadeOutSeconds = 0) {
        const channelName = this.normalizeChannelName(channel);
        const safeFade = this.clampNonNegative(fadeOutSeconds);
        let count = 0;
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed && instance.channel === channelName) {
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                if (safeFade > 0 && instance.backendStarted && !instance.userPaused) {
                    this.startFade(instance, 0, safeFade, true);
                }
                else {
                    this.stopInstanceImmediate(instance, false);
                }
                count += 1;
            }
        }
        return count;
    }
    /**
     * 立即停止所有通道的全部音频实例并清空 BGM 栈。
     */
    stopAll() {
        this._bgmStack.length = 0;
        this._activeBgm = null;
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed) {
                this.stopInstanceImmediate(instance, false);
            }
        }
        this._activeInstances.clear();
        this._fadingCount = 0;
        this._duckingVoiceCount = 0;
        this._bgmDuckingFactor = 1;
    }
    /**
     * 通知应用前后台焦点状态（失焦时自动暂停活动实例，恢复焦点时仅恢复因失焦被暂停的实例，不误恢复用户手动暂停的音频）。
     * @param focused 是否处于前台焦点。
     */
    setAppFocused(focused) {
        const nextFocused = Boolean(focused);
        if (this._appFocused === nextFocused) {
            return;
        }
        this._appFocused = nextFocused;
        if (!this._pauseOnBlur) {
            return;
        }
        for (const instance of this._activeInstances.values()) {
            if (instance.disposed) {
                continue;
            }
            if (!nextFocused) {
                if (!instance.userPaused && !instance.focusPaused) {
                    instance.focusPaused = true;
                    if (instance.backendStarted) {
                        this._backend.pause(instance.playId, instance.backendToken);
                    }
                }
            }
            else if (instance.focusPaused) {
                instance.focusPaused = false;
                if (!instance.userPaused && instance.backendStarted) {
                    this._backend.resume(instance.playId, instance.backendToken);
                    this.applyInstanceVolume(instance);
                }
            }
        }
    }
    /**
     * 导出音频模块运行时诊断快照。
     * @returns 诊断快照。
     */
    dumpDiagnosticsSnapshot() {
        const channels = [];
        for (const state of this._channels.values()) {
            channels.push({
                channel: state.name,
                volume: state.volume,
                muted: state.muted,
                effectiveVolume: this.getEffectiveVolume(state.name),
                activeCount: state.activeCount,
                maxInstances: state.maxInstances
            });
        }
        const activeInstances = [];
        for (const inst of this._activeInstances.values()) {
            if (!inst.disposed) {
                activeInstances.push({
                    playId: inst.playId,
                    channel: inst.channel,
                    assetKey: inst.assetKey,
                    isLoading: inst.isLoading,
                    isPaused: inst.userPaused || inst.focusPaused,
                    loop: inst.loop,
                    finalVolume: inst.lastAppliedVolume
                });
            }
        }
        const backendCtorName = this._backend.name ?? this._backend.constructor?.name ?? "UnknownAudioBackend";
        return {
            backendName: backendCtorName,
            activeInstanceCount: this._activeInstances.size,
            activeBgmKey: this.currentBgmKey,
            bgmStackDepth: this._bgmStack.length,
            appFocused: this._appFocused,
            bgmDuckingFactor: this._bgmDuckingFactor,
            channels,
            activeInstances
        };
    }
    playThrottledSound(channel, source, options) {
        const assetKey = this.resolveAssetKey(source);
        const cooldown = options?.minIntervalSeconds !== undefined
            ? this.clampNonNegative(options.minIntervalSeconds)
            : this._defaultSfxCooldownSeconds;
        if (cooldown > 0) {
            const lastTime = this._lastSfxTriggerTime.get(assetKey);
            if (lastTime !== undefined && this._clockSeconds - lastTime < cooldown) {
                return createDroppedHandle(assetKey, channel);
            }
        }
        const maxSame = options?.maxSameSoundInstances;
        if (maxSame !== undefined && maxSame >= 1) {
            const cap = Math.floor(maxSame);
            let sameCount = 0;
            let lowestSame = null;
            for (const inst of this._activeInstances.values()) {
                if (!inst.disposed && inst.channel === channel && inst.assetKey === assetKey) {
                    sameCount += 1;
                    if (!lowestSame || inst.priority < lowestSame.priority) {
                        lowestSame = inst;
                    }
                }
            }
            if (sameCount >= cap) {
                const incomingPriority = options?.priority ?? 0;
                if (!lowestSame || incomingPriority < lowestSame.priority) {
                    return createDroppedHandle(assetKey, channel);
                }
                this.stopInstanceImmediate(lowestSame, false);
            }
        }
        const instance = this.spawnInstance(channel, source, assetKey, options, false);
        if (!instance) {
            return createDroppedHandle(assetKey, channel);
        }
        if (cooldown > 0) {
            this._lastSfxTriggerTime.set(assetKey, this._clockSeconds);
            if (this._lastSfxTriggerTime.size > 512) {
                const oldestKey = this._lastSfxTriggerTime.keys().next().value;
                if (oldestKey !== undefined) {
                    this._lastSfxTriggerTime.delete(oldestKey);
                }
            }
        }
        return new AudioHandleImpl(this, instance.playId, instance.assetKey, instance.channel);
    }
    spawnInstance(channelName, source, assetKey, options, duckBgm) {
        const channelState = this.ensureChannel(channelName);
        const incomingPriority = options?.priority ?? 0;
        if (channelState.activeCount >= channelState.maxInstances) {
            const victim = this.selectEvictionVictim(channelName, incomingPriority);
            if (!victim) {
                return null;
            }
            if (this._activeBgm === victim) {
                this._activeBgm = null;
            }
            this.stopInstanceImmediate(victim, false);
        }
        const playId = this.allocatePlayId();
        const fadeIn = this.clampNonNegative(options?.fadeInSeconds ?? 0);
        const instance = {
            playId,
            channel: channelName,
            source,
            assetKey,
            owner: options?.owner ?? null,
            priority: incomingPriority,
            instanceVolume: options?.volume !== undefined ? this.clamp01(options.volume) : 1,
            pitch: options?.pitch !== undefined && options.pitch > 0 && Number.isFinite(options.pitch) ? options.pitch : 1,
            pan: options?.pan !== undefined && Number.isFinite(options.pan) ? Math.max(-1, Math.min(1, options.pan)) : 0,
            loop: Boolean(options?.loop),
            startTimeSeconds: this.clampNonNegative(options?.startTimeSeconds ?? 0),
            duckBgm,
            userPaused: false,
            focusPaused: !this._appFocused && this._pauseOnBlur,
            isLoading: false,
            backendStarted: false,
            backendToken: undefined,
            disposed: false,
            fadeFactor: fadeIn > 0 ? 0 : 1,
            fadeStartFactor: fadeIn > 0 ? 0 : 1,
            fadeTargetFactor: 1,
            fadeDuration: fadeIn,
            fadeElapsed: 0,
            isFading: fadeIn > 0,
            stopAfterFade: false,
            lastAppliedVolume: 0,
            assetRelease: null,
            onComplete: options?.onComplete ?? null
        };
        if (instance.isFading) {
            this._fadingCount += 1;
        }
        if (instance.duckBgm) {
            this._duckingVoiceCount += 1;
        }
        this._activeInstances.set(playId, instance);
        channelState.activeCount += 1;
        if (isDirectClipDescriptor(source)) {
            this.startBackendPlayback(instance, source.clip);
        }
        else if (this._clipLoader) {
            this.loadClipAsync(instance, source);
        }
        else if (this._assetModule && (isBundleAssetDescriptor(source) || this._useAssetModuleForStringSource)) {
            this.loadFromAssetModuleAsync(instance, source);
        }
        else {
            this.startBackendPlayback(instance, undefined);
        }
        return instance;
    }
    loadClipAsync(instance, source) {
        const loader = this._clipLoader;
        if (!loader) {
            this.startBackendPlayback(instance, undefined);
            return;
        }
        const epoch = this._lifecycleEpoch;
        instance.isLoading = true;
        loader(source, instance.assetKey).then((result) => {
            instance.isLoading = false;
            const hasReleaseWrapper = result != null && typeof result === "object" && ("clip" in result || "release" in result);
            const clip = hasReleaseWrapper ? result.clip : result;
            const releaseFn = hasReleaseWrapper ? result.release ?? null : null;
            if (epoch !== this._lifecycleEpoch || instance.disposed) {
                releaseFn?.();
                return;
            }
            instance.assetRelease = releaseFn;
            this.startBackendPlayback(instance, clip);
        }).catch((error) => {
            instance.isLoading = false;
            if (epoch === this._lifecycleEpoch && !instance.disposed) {
                FLLogger.warn(`[framework][audio] clip loader failed for "${instance.assetKey}"`, error);
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
            }
        });
    }
    loadFromAssetModuleAsync(instance, source) {
        const assetModule = this._assetModule;
        if (!assetModule) {
            this.startBackendPlayback(instance, undefined);
            return;
        }
        const resolved = this.resolveBundleAndPath(source);
        const epoch = this._lifecycleEpoch;
        instance.isLoading = true;
        assetModule.loadAssetAsync(resolved.bundle, resolved.assetPath, resolved.assetType).then((handle) => {
            instance.isLoading = false;
            const loadedClip = handle?.asset ?? undefined;
            const loadError = handle?.error ?? null;
            if (handle) {
                try {
                    ReferencePool.release(handle);
                }
                catch {
                    // Custom test helpers may return plain non-pooled handles.
                }
            }
            if (epoch !== this._lifecycleEpoch || instance.disposed) {
                return;
            }
            if (loadError || !loadedClip) {
                FLLogger.warn(`[framework][audio] audio asset load returned empty/error for "${instance.assetKey}"`, loadError);
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
                return;
            }
            if (!this._assetScope || this._assetScope.isDisposed) {
                this._assetScope = assetModule.createAssetScope("AudioModule");
            }
            const lease = assetModule.retainLoadedAsset(loadedClip, this._assetScope);
            instance.assetRelease = lease
                ? () => {
                    assetModule.releaseAsset(lease);
                }
                : null;
            this.startBackendPlayback(instance, loadedClip);
        }).catch((error) => {
            instance.isLoading = false;
            if (epoch === this._lifecycleEpoch && !instance.disposed) {
                FLLogger.warn(`[framework][audio] failed to load audio asset "${instance.assetKey}"`, error);
                if (this._activeBgm === instance) {
                    this._activeBgm = null;
                }
                this.stopInstanceImmediate(instance, false);
            }
        });
    }
    startBackendPlayback(instance, clip) {
        if (instance.disposed) {
            return;
        }
        const initialVolume = this.computeInstanceFinalVolume(instance);
        instance.lastAppliedVolume = initialVolume;
        try {
            const token = this._backend.play({
                playId: instance.playId,
                channel: instance.channel,
                assetKey: instance.assetKey,
                clip,
                volume: initialVolume,
                pitch: instance.pitch,
                pan: instance.pan,
                loop: instance.loop,
                startTimeSeconds: instance.startTimeSeconds,
                onEnded: () => {
                    if (instance.disposed) {
                        return;
                    }
                    if (this._activeBgm === instance) {
                        this._activeBgm = null;
                    }
                    this.finalizeInstance(instance, true, false);
                },
                onError: (error) => {
                    if (instance.disposed) {
                        return;
                    }
                    FLLogger.warn(`[framework][audio] backend playback error for "${instance.assetKey}"`, error);
                    if (this._activeBgm === instance) {
                        this._activeBgm = null;
                    }
                    this.finalizeInstance(instance, false, true);
                }
            });
            instance.backendToken = token;
            instance.backendStarted = true;
            if (instance.userPaused || instance.focusPaused) {
                this._backend.pause(instance.playId, token);
            }
        }
        catch (error) {
            FLLogger.warn(`[framework][audio] backend.play threw for "${instance.assetKey}"`, error);
            if (this._activeBgm === instance) {
                this._activeBgm = null;
            }
            this.finalizeInstance(instance, false, false);
        }
    }
    startFade(instance, targetFactor, durationSeconds, stopAfterFade) {
        const clampedTarget = this.clamp01(targetFactor);
        if (durationSeconds <= 0) {
            if (instance.isFading) {
                instance.isFading = false;
                if (this._fadingCount > 0) {
                    this._fadingCount -= 1;
                }
            }
            instance.fadeFactor = clampedTarget;
            instance.stopAfterFade = false;
            if (stopAfterFade) {
                this.stopInstanceImmediate(instance, false);
            }
            else if (instance.backendStarted) {
                this.applyInstanceVolume(instance);
            }
            return;
        }
        if (!instance.isFading) {
            instance.isFading = true;
            this._fadingCount += 1;
        }
        instance.fadeStartFactor = instance.fadeFactor;
        instance.fadeTargetFactor = clampedTarget;
        instance.fadeDuration = durationSeconds;
        instance.fadeElapsed = 0;
        instance.stopAfterFade = stopAfterFade;
    }
    stopInstanceImmediate(instance, completedNormally) {
        this.finalizeInstance(instance, completedNormally, instance.backendStarted);
    }
    finalizeInstance(instance, completedNormally, invokeBackendStop) {
        if (instance.disposed) {
            return;
        }
        instance.disposed = true;
        if (instance.isFading) {
            instance.isFading = false;
            if (this._fadingCount > 0) {
                this._fadingCount -= 1;
            }
        }
        if (instance.duckBgm && this._duckingVoiceCount > 0) {
            this._duckingVoiceCount -= 1;
        }
        this._activeInstances.delete(instance.playId);
        const channelState = this._channels.get(instance.channel);
        if (channelState && channelState.activeCount > 0) {
            channelState.activeCount -= 1;
        }
        if (invokeBackendStop) {
            try {
                this._backend.stop(instance.playId, instance.backendToken);
            }
            catch (error) {
                FLLogger.warn("[framework][audio] backend.stop failed", error);
            }
        }
        const releaseAsset = instance.assetRelease;
        instance.assetRelease = null;
        if (releaseAsset) {
            try {
                releaseAsset();
            }
            catch (error) {
                FLLogger.warn("[framework][audio] asset release failed", error);
            }
        }
        const onComplete = instance.onComplete;
        instance.onComplete = null;
        instance.owner = null;
        instance.backendToken = undefined;
        onComplete?.(completedNormally);
    }
    selectEvictionVictim(channelName, incomingPriority) {
        let candidate = null;
        for (const inst of this._activeInstances.values()) {
            if (inst.disposed || inst.channel !== channelName) {
                continue;
            }
            if (!candidate || inst.priority < candidate.priority) {
                candidate = inst;
            }
        }
        if (!candidate || incomingPriority < candidate.priority) {
            return null;
        }
        return candidate;
    }
    computeInstanceFinalVolume(instance) {
        const busVolume = this.getEffectiveVolume(instance.channel);
        if (busVolume <= 0) {
            return 0;
        }
        const duckFactor = instance.channel === AudioChannel.BGM ? this._bgmDuckingFactor : 1;
        return this.clamp01(busVolume * duckFactor * instance.fadeFactor * instance.instanceVolume);
    }
    applyInstanceVolume(instance) {
        const finalVolume = this.computeInstanceFinalVolume(instance);
        instance.lastAppliedVolume = finalVolume;
        this._backend.setVolume(instance.playId, finalVolume, instance.backendToken);
    }
    refreshChannelVolumes(targetChannel) {
        for (const instance of this._activeInstances.values()) {
            if (!instance.disposed && instance.backendStarted) {
                if (targetChannel === null || instance.channel === targetChannel) {
                    this.applyInstanceVolume(instance);
                }
            }
        }
    }
    loadSettingsFromStorage() {
        if (!this._storageModule) {
            return;
        }
        try {
            const saved = this._storageModule.getJson(this._storageKey, this._storageScope);
            if (!saved || typeof saved !== "object") {
                return;
            }
            if (saved.volumes && typeof saved.volumes === "object") {
                for (const [channel, vol] of Object.entries(saved.volumes)) {
                    if (typeof vol === "number" && Number.isFinite(vol)) {
                        this.ensureChannel(channel).volume = this.clamp01(vol);
                    }
                }
            }
            if (saved.muted && typeof saved.muted === "object") {
                for (const [channel, isMuted] of Object.entries(saved.muted)) {
                    if (typeof isMuted === "boolean") {
                        this.ensureChannel(channel).muted = isMuted;
                    }
                }
            }
            this.refreshChannelVolumes(null);
        }
        catch (error) {
            FLLogger.warn("[framework][audio] failed to load persisted audio settings, using defaults", error);
        }
    }
    persistSettingsToStorage() {
        if (!this._storageModule) {
            return;
        }
        const volumes = {};
        const muted = {};
        for (const state of this._channels.values()) {
            volumes[state.name] = state.volume;
            muted[state.name] = state.muted;
        }
        try {
            this._storageModule.setJson(this._storageKey, { volumes, muted }, this._storageScope);
        }
        catch (error) {
            FLLogger.warn("[framework][audio] failed to persist audio settings", error);
        }
    }
    resolveAssetKey(source) {
        if (typeof source === "string") {
            const key = source.trim();
            if (!key) {
                throw new FlFrameworkException("Audio asset source string cannot be empty.");
            }
            return key;
        }
        if (isDirectClipDescriptor(source)) {
            const key = String(source.assetKey ?? "").trim();
            if (!key) {
                throw new FlFrameworkException("Audio direct clip descriptor requires a non-empty assetKey.");
            }
            return key;
        }
        if (isBundleAssetDescriptor(source)) {
            if (source.assetKey && source.assetKey.trim()) {
                return source.assetKey.trim();
            }
            const pathPart = String(source.assetPath ?? "").trim();
            if (!pathPart) {
                throw new FlFrameworkException("Audio bundle descriptor requires a non-empty assetPath.");
            }
            const bundlePart = (source.bundle ?? this._defaultBundle).trim();
            return bundlePart ? `${bundlePart}:${pathPart}` : pathPart;
        }
        throw new FlFrameworkException("Unsupported audio asset source.");
    }
    resolveBundleAndPath(source) {
        if (isBundleAssetDescriptor(source)) {
            return {
                bundle: (source.bundle ?? this._defaultBundle).trim() || DEFAULT_AUDIO_BUNDLE,
                assetPath: source.assetPath.trim(),
                assetType: source.assetType ?? this._defaultAssetType
            };
        }
        const text = String(source).trim();
        const colonIndex = text.indexOf(":");
        if (colonIndex > 0 && !text.startsWith("res://") && !text.startsWith("http://") && !text.startsWith("https://")) {
            return {
                bundle: text.slice(0, colonIndex),
                assetPath: text.slice(colonIndex + 1),
                assetType: this._defaultAssetType
            };
        }
        return {
            bundle: this._defaultBundle,
            assetPath: text,
            assetType: this._defaultAssetType
        };
    }
    initDefaultChannels() {
        this.registerDefaultChannel(AudioChannel.Master, Number.POSITIVE_INFINITY);
        this.registerDefaultChannel(AudioChannel.BGM, 4);
        this.registerDefaultChannel(AudioChannel.SFX, 16);
        this.registerDefaultChannel(AudioChannel.Voice, 2);
        this.registerDefaultChannel(AudioChannel.UI, 8);
    }
    registerDefaultChannel(name, maxInstances) {
        if (!this._channels.has(name)) {
            this._channels.set(name, {
                name,
                volume: 1,
                muted: false,
                maxInstances,
                activeCount: 0
            });
        }
    }
    ensureChannel(channel) {
        const name = this.normalizeChannelName(channel);
        let state = this._channels.get(name);
        if (!state) {
            state = {
                name,
                volume: 1,
                muted: false,
                maxInstances: 16,
                activeCount: 0
            };
            this._channels.set(name, state);
        }
        return state;
    }
    normalizeChannelName(channel) {
        const name = String(channel ?? "").trim();
        if (!name) {
            throw new FlFrameworkException("Audio channel name cannot be empty.");
        }
        return name;
    }
    allocatePlayId() {
        let id = this._nextPlayId;
        this._nextPlayId = id >= 0x7fffffff ? 1 : id + 1;
        while (this._activeInstances.has(id)) {
            id = this._nextPlayId;
            this._nextPlayId = id >= 0x7fffffff ? 1 : id + 1;
        }
        return id;
    }
    clamp01(value) {
        if (typeof value !== "number" || Number.isNaN(value)) {
            return 0;
        }
        if (value <= 0) {
            return 0;
        }
        if (value >= 1) {
            return 1;
        }
        return value;
    }
    clampNonNegative(value) {
        if (typeof value !== "number" || Number.isNaN(value) || value <= 0) {
            return 0;
        }
        return value;
    }
}

var index$2 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    get AudioChannel () { return AudioChannel; },
    AudioModule: AudioModule,
    HookAudioBackend: HookAudioBackend,
    NullAudioBackend: NullAudioBackend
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

var index$1 = /*#__PURE__*/Object.freeze({
    __proto__: null,
    FLZip: FLZip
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
    set userData(value) {
        this._userData = value;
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
        const isNumberKey = typeof task === "number";
        const serialId = isNumberKey ? task : task?.serialId ?? 0;
        for (const item of this._taskList) {
            if (isNumberKey ? item.serialId !== serialId : item !== task) {
                continue;
            }
            if (item.status != 1 /* TaskStatus.Waiting */ && item.status != 2 /* TaskStatus.Running */) {
                return false;
            }
            item.onCancel(reason ?? "");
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
                task.onCancel(reason ?? "");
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
    /** 获取空闲代理数量。 */
    get freeAgentCount() {
        return this._freeAgentStack.size;
    }
    /** 获取正在处理的代理数量。 */
    get workingAgentCount() {
        return this._workingAgentList.count;
    }
    /** 获取代理总数量。 */
    get totalAgentCount() {
        return this.freeAgentCount + this.workingAgentCount;
    }
    /** 获取等待处理的任务数量。 */
    get waitingTaskCount() {
        return this._waitingTaskList.count;
    }
    /**
     * 任务池轮询。
     * @param elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param realElapseSeconds 真实流逝时间，以秒为单位。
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
     * @param agent 任务代理。
     */
    addAgent(agent) {
        if (!agent) {
            throw new FlFrameworkException("Task agent is invalid.");
        }
        agent.init();
        this._freeAgentStack.push(agent);
    }
    /**
     * 添加任务（按优先级降序排列，高优先级在队首，同优先级保持 FIFO）。
     * @param task 任务实例。
     */
    addTask(task) {
        let current = this._waitingTaskList.last;
        while (current) {
            if (task.priority <= current.value.priority) {
                break;
            }
            current = current.prev;
        }
        if (current) {
            this._waitingTaskList.addAfter(current, task);
        }
        else {
            this._waitingTaskList.addFirst(task);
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
     * @param results 传递复用数组以减少 GC。
     */
    getAllTaskInfoList(results) {
        results = results || new Array();
        results.length = 0;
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
            const agent = current.value;
            const task = agent.task;
            if (!task.isDone) {
                agent.update(elapseSeconds, realElapseSeconds);
                current = current.next;
                continue;
            }
            const next = current.next;
            agent.reset();
            this._freeAgentStack.push(agent);
            this._workingAgentList.remove(current);
            ReferencePool.release(task);
            current = next;
        }
    }
    processWaitingTasks(_elapseSeconds, _realElapseSeconds) {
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
 * 通用逻辑资源地址解析器。
 */
class LogicalAssetAddressResolver {
    _defaultPackageName;
    constructor(options) {
        this._defaultPackageName = options?.defaultPackageName || "resources";
    }
    /**
     * 解析调用方传入的逻辑资源地址。
     * @param request 地址解析请求。
     * @returns 标准化后的地址结果。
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
 * 标准化逻辑包名。
 * @param bundleName 原始包名。
 * @param defaultPackageName 默认包名。
 * @returns 标准化后的包名。
 */
function normalizePackageName(bundleName, defaultPackageName = "resources") {
    const name = (bundleName || "").trim();
    return name || defaultPackageName;
}
/**
 * 标准化资源路径。
 * @param assetName 原始资源名或路径。
 * @returns 标准化后的资源路径。
 */
function normalizeAssetPath(assetName) {
    const path = (assetName || "").trim();
    if (!path) {
        throw new FlFrameworkException("Asset path is invalid.");
    }
    return path.replace(/\\/g, "/");
}
/**
 * 构建统一逻辑地址。
 * @param packageName 逻辑包名。
 * @param assetPath 逻辑资源路径。
 * @returns 逻辑地址字符串。
 */
function createLogicalAddress(packageName, assetPath) {
    return `${normalizePackageName(packageName)}/${normalizeAssetPath(assetPath)}`;
}
/**
 * 构建统一缓存键。
 * @param packageName 逻辑包名。
 * @param assetPath 逻辑资源路径。
 * @returns 缓存键字符串。
 */
function createAssetCacheKey(packageName, assetPath) {
    return `${normalizePackageName(packageName)}_${normalizeAssetPath(assetPath)}`;
}

/**
 * Godot 资源释放后端。
 * 用于把框架 ownership 生命周期映射到 Godot 宿主实现。
 */
class GodotAssetReleaseBackend {
    _bridge;
    /**
     * 创建 Godot 资源释放后端。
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
     * 触发 Godot 侧资源 retain。
     * @param asset 原生资源对象。
     */
    retainAsset(asset) {
        this._bridge.retainAsset?.(asset);
    }
    /**
     * 触发 Godot 侧资源 release。
     * @param asset 原生资源对象。
     */
    releaseAsset(asset) {
        this._bridge.releaseAsset?.(asset);
    }
    /**
     * 触发 Godot 侧 bundle retain。
     * @param bundleName bundle 名称。
     * @param bundle 原生 bundle 对象。
     */
    retainBundle(bundleName, bundle) {
        this._bridge.retainBundle?.(bundleName, bundle);
    }
    /**
     * 触发 Godot 侧 bundle release。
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

/**
 * Exposes Godot host roots to framework entity groups.
 */
class GodotEntityGroupHelper {
    hostRoot;
    hostRoots;
    constructor(hostRoot, hostRoots = {}) {
        this.hostRoot = hostRoot;
        this.hostRoots = hostRoots;
    }
    /**
     * Resolves a host root by logical entity group name.
     * @param groupName Entity group name.
     * @returns The group-specific root, or the default root when no mapping exists.
     */
    getHostRoot(groupName) {
        if (!groupName) {
            return this.hostRoot;
        }
        return this.hostRoots[groupName] ?? this.hostRoot;
    }
}

/**
 * Godot `ResourceLoader` 多线程加载状态常量（对应 Godot 4 `ResourceLoader.ThreadLoadStatus`）。
 */
var GodotThreadLoadStatus;
/*#__PURE__*/ (function (GodotThreadLoadStatus) {
    GodotThreadLoadStatus[GodotThreadLoadStatus["InvalidResource"] = 0] = "InvalidResource";
    GodotThreadLoadStatus[GodotThreadLoadStatus["InProgress"] = 1] = "InProgress";
    GodotThreadLoadStatus[GodotThreadLoadStatus["Failed"] = 2] = "Failed";
    GodotThreadLoadStatus[GodotThreadLoadStatus["Loaded"] = 3] = "Loaded";
})(GodotThreadLoadStatus || (GodotThreadLoadStatus = {}));
let configuredHostBindings = null;
/**
 * 配置全局 Godot JS 宿主绑定（传 `null` 清空显式配置）。
 * @param bindings 宿主绑定对象或 `null`。
 */
function configureGodotHostBindings(bindings) {
    configuredHostBindings = bindings ? { ...bindings } : null;
}
/**
 * 读取当前显式配置的 Godot JS 宿主绑定。
 * @returns 当前宿主绑定快照或 `null`。
 */
function getGodotHostBindings() {
    return configuredHostBindings ? { ...configuredHostBindings } : null;
}
/**
 * 按“显式参数 > configureGodotHostBindings > globalThis > 动态 CJS require('godot')”顺序惰性解析 ResourceLoader。
 * @param explicit 显式传入的资源加载器。
 * @returns 可用的 `GodotResourceLoaderHost`。
 */
function resolveGodotResourceLoader(explicit) {
    if (explicit && typeof explicit.load === "function") {
        return explicit;
    }
    if (configuredHostBindings?.resourceLoader && typeof configuredHostBindings.resourceLoader.load === "function") {
        return configuredHostBindings.resourceLoader;
    }
    const ambient = resolveAmbientGodotNamespace();
    const candidate = (ambient?.ResourceLoader ?? globalThis.ResourceLoader);
    if (candidate && typeof candidate.load === "function") {
        return candidate;
    }
    throw new FlFrameworkException("Godot ResourceLoader host is not configured. Pass resourceLoader in GodotResourceLoaderAssetBridgeOptions or call configureGodotHostBindings().");
}
/**
 * 惰性解析 UI 遮罩所需的节点构造、颜色构造与鼠标过滤常量。
 * @param explicit 显式传入的遮罩宿主配置。
 * @returns 归一化后的遮罩宿主能力集。
 */
function resolveGodotMaskHost(explicit) {
    const ambient = resolveAmbientGodotNamespace();
    const globalObj = globalThis;
    const ColorRectCtor = explicit?.ColorRect
        ?? configuredHostBindings?.ColorRect
        ?? ambient?.ColorRect
        ?? globalObj.ColorRect;
    const ColorCtor = explicit?.Color
        ?? configuredHostBindings?.Color
        ?? ambient?.Color
        ?? globalObj.Color;
    const ambientControl = (ambient?.Control ?? globalObj.Control);
    const mouseFilterStop = explicit?.mouseFilterStop
        ?? configuredHostBindings?.mouseFilterStop
        ?? ambientControl?.MouseFilter?.MOUSE_FILTER_STOP
        ?? ambientControl?.MouseFilter?.STOP
        ?? 0;
    const mouseFilterIgnore = explicit?.mouseFilterIgnore
        ?? configuredHostBindings?.mouseFilterIgnore
        ?? ambientControl?.MouseFilter?.MOUSE_FILTER_IGNORE
        ?? ambientControl?.MouseFilter?.IGNORE
        ?? 2;
    const createMaskNode = explicit?.createMaskNode
        ?? configuredHostBindings?.createMaskNode
        ?? (ColorRectCtor ? ((nodeName) => {
            const rect = new ColorRectCtor();
            rect.name = nodeName;
            return rect;
        }) : undefined);
    const createColor = explicit?.createColor
        ?? configuredHostBindings?.createColor
        ?? (ColorCtor
            ? ((r, g, b, a) => new ColorCtor(r, g, b, a))
            : ((r, g, b, a) => ({ r, g, b, a })));
    return {
        ColorRect: ColorRectCtor,
        Color: ColorCtor,
        createMaskNode,
        createColor,
        mouseFilterStop,
        mouseFilterIgnore
    };
}
/**
 * 按“显式参数 > configureGodotHostBindings > globalThis > 动态 CJS require('godot')”顺序惰性解析 `AudioStreamPlayer` 创建工厂。
 * @param explicit 显式传入的播放器工厂或构造函数配置。
 * @returns 可用的播放器节点创建函数。
 */
function resolveGodotAudioPlayerFactory(explicit) {
    if (explicit?.createPlayer) {
        return explicit.createPlayer;
    }
    if (configuredHostBindings?.createAudioPlayer) {
        return configuredHostBindings.createAudioPlayer;
    }
    const ambient = resolveAmbientGodotNamespace();
    const globalObj = globalThis;
    const PlayerCtor = (explicit?.AudioStreamPlayer
        ?? configuredHostBindings?.AudioStreamPlayer
        ?? ambient?.AudioStreamPlayer
        ?? globalObj.AudioStreamPlayer);
    if (typeof PlayerCtor === "function") {
        return (nodeName) => {
            const player = new PlayerCtor();
            player.name = nodeName;
            return player;
        };
    }
    throw new FlFrameworkException("Godot AudioStreamPlayer host is not configured. Pass createPlayer / AudioStreamPlayer in GodotAudioBackend options or call configureGodotHostBindings().");
}
let cachedRequiredGodotNamespace;
function resolveAmbientGodotNamespace() {
    const globalObj = globalThis;
    if (globalObj.godot && typeof globalObj.godot === "object") {
        return globalObj.godot;
    }
    if (cachedRequiredGodotNamespace !== undefined) {
        return cachedRequiredGodotNamespace;
    }
    const godotModuleId = "godot";
    if (typeof require === "function") {
        try {
            const loaded = require(godotModuleId);
            if (loaded && typeof loaded === "object") {
                cachedRequiredGodotNamespace = loaded;
                return cachedRequiredGodotNamespace;
            }
        }
        catch {
            // Ignore when "godot" module is absent in pure ESM / custom JS VMs.
        }
    }
    cachedRequiredGodotNamespace = null;
    return null;
}

const GODOT_NATIVE_NODE_HANDLE_FLAG = "__flFrameworkGodotNativeNodeHandle";
/**
 * Default handle that lets framework UI and Entity helpers manipulate Godot Nodes.
 * Supports both snake_case (GodotJS) and camelCase (custom JS bindings) node APIs without importing `"godot"` at runtime or type level.
 */
class GodotNativeNodeHandle {
    node;
    _options;
    [GODOT_NATIVE_NODE_HANDLE_FLAG] = true;
    /**
     * Creates a native Godot node handle.
     * @param node The Godot node controlled by the framework.
     * @param _options Handle behavior options.
     */
    constructor(node, _options = {}) {
        this.node = node;
        this._options = _options;
    }
    /**
     * Raw Godot node alias for host code that prefers explicit naming.
     */
    get rawNode() {
        return this.node;
    }
    setVisible(visible) {
        this.node.visible = visible;
    }
    reparent(parent) {
        reparentGodotNode(this.node, resolveGodotNode(parent));
    }
    setDepth(depth) {
        const record = this.node;
        record.__flSortOrder = depth;
        try {
            if ("zIndex" in record && !("z_index" in record)) {
                record.zIndex = depth;
            }
            else {
                record.z_index = depth;
            }
        }
        catch {
            // Some Godot node types are not CanvasItems; depth is best-effort.
        }
        syncGodotSiblingOrderBySortDepth(this.node, depth);
    }
    setConsumeInput(consume) {
        const record = this.node;
        const maskHost = resolveGodotMaskHost();
        const targetFilter = consume ? maskHost.mouseFilterStop : maskHost.mouseFilterIgnore;
        try {
            if ("mouseFilter" in record && !("mouse_filter" in record)) {
                record.mouseFilter = targetFilter;
            }
            else if ("mouse_filter" in record || !consume) {
                record.mouse_filter = targetFilter;
            }
        }
        catch {
            // Non-Control nodes do not expose mouse_filter; ignore safely.
        }
    }
    setPosition(position) {
        this.node.position = position;
    }
    setRotation(rotation) {
        this.node.rotation = rotation;
    }
    setScale(scale) {
        this.node.scale = scale;
    }
    setTransform(transform) {
        this.node.transform = transform;
    }
    setZIndex(zIndex) {
        this.setDepth(zIndex);
    }
    setModulate(modulate) {
        this.node.modulate = modulate;
    }
    playAnimation(animationName, options) {
        const player = this.resolveAnimationPlayer();
        const playOptions = options;
        player?.play?.(animationName, playOptions?.customBlend, playOptions?.customSpeed, playOptions?.fromEnd);
    }
    stopAnimation(_animationName) {
        this.resolveAnimationPlayer()?.stop?.();
    }
    playTween(tweenName, state) {
        const node = this.node;
        const camel = node.playTween;
        const snake = node.play_tween;
        if (typeof camel === "function") {
            camel.call(this.node, tweenName, state);
            return;
        }
        if (typeof snake === "function") {
            snake.call(this.node, tweenName, state);
        }
    }
    emitCue(cueName, payload) {
        const node = this.node;
        if (typeof node.emit_signal === "function") {
            node.emit_signal("fl_cue", cueName, payload);
        }
        else if (typeof node.emitSignal === "function") {
            node.emitSignal("fl_cue", cueName, payload);
        }
        const callable = node[cueName];
        if (typeof callable === "function") {
            callable.call(node, payload);
        }
    }
    applyState(state) {
        if (!state || typeof state !== "object") {
            return;
        }
        const source = state;
        const node = this.node;
        for (const key of ["visible", "position", "rotation", "scale", "transform", "z_index", "zIndex", "modulate"]) {
            if (key in source) {
                node[key] = source[key];
            }
        }
    }
    dispose() {
        reparentGodotNode(this.node, null);
        if (this._options.disposeMode === "detach") {
            this.setVisible(false);
            return;
        }
        queueFreeGodotNode(this.node);
    }
    resolveAnimationPlayer() {
        const node = this.node;
        if (typeof node.play === "function") {
            return node;
        }
        const animationPlayer = (node.get_node_or_null?.("AnimationPlayer")
            ?? node.getNodeOrNull?.("AnimationPlayer"));
        return typeof animationPlayer?.play === "function" ? animationPlayer : null;
    }
}
/**
 * Checks whether an object is the default native Godot handle.
 * @param value Object to check.
 * @returns Whether the object is a `GodotNativeNodeHandle`.
 */
function isGodotNativeNodeHandle(value) {
    return value instanceof GodotNativeNodeHandle
        || value?.[GODOT_NATIVE_NODE_HANDLE_FLAG] === true;
}
/**
 * Checks whether an object behaves like a Godot Node (snake_case or camelCase).
 * @param value Object to check.
 * @returns Whether the object exposes the minimal Node API used by the adapter.
 */
function isGodotNodeLike(value) {
    const candidate = value;
    if (!candidate || typeof candidate !== "object") {
        return false;
    }
    const hasSnakeTreeApi = typeof candidate.add_child === "function" && typeof candidate.remove_child === "function";
    const hasCamelTreeApi = typeof candidate.addChild === "function" && typeof candidate.removeChild === "function";
    return hasSnakeTreeApi || hasCamelTreeApi;
}
/**
 * Resolves a Godot Node from a raw node, native handle, or custom wrapper.
 * @param value Value to resolve.
 * @returns The resolved Godot Node, or `null` when none is available.
 */
function resolveGodotNode(value) {
    if (!value) {
        return null;
    }
    if (isGodotNodeLike(value)) {
        return value;
    }
    const candidate = value;
    if (isGodotNodeLike(candidate.node)) {
        return candidate.node;
    }
    if (isGodotNodeLike(candidate.rawNode)) {
        return candidate.rawNode;
    }
    return null;
}
/**
 * Reparents a Godot Node using the engine's parent-child API (snake_case or camelCase).
 * @param node Node to move.
 * @param parent Target parent, or `null` to detach.
 */
function reparentGodotNode(node, parent) {
    const nodeLike = node;
    const currentParent = (typeof nodeLike.get_parent === "function"
        ? nodeLike.get_parent()
        : nodeLike.getParent?.()) ?? null;
    if (currentParent === parent) {
        return;
    }
    if (currentParent) {
        const parentLike = currentParent;
        if (typeof parentLike.remove_child === "function") {
            parentLike.remove_child(node);
        }
        else {
            parentLike.removeChild?.(node);
        }
    }
    if (parent) {
        const nextParentLike = parent;
        if (typeof nextParentLike.add_child === "function") {
            nextParentLike.add_child(node);
        }
        else {
            nextParentLike.addChild?.(node);
        }
    }
}
/**
 * Instantiates a Godot PackedScene or wraps an existing Godot Node.
 * @param asset PackedScene, Node, or wrapper with a resolvable node.
 * @returns A framework handle for the instantiated Godot node.
 */
function instantiateGodotNativeNode(asset) {
    return new GodotNativeNodeHandle(createGodotNodeFromAsset(asset));
}
/**
 * Releases either the default Godot handle or a raw Godot Node.
 * @param value Handle or node to release.
 * @returns Whether a native Godot node was released.
 */
function disposeGodotNativeNodeLike(value) {
    const disposable = value;
    if (typeof disposable?.dispose === "function") {
        disposable.dispose();
        return true;
    }
    const node = resolveGodotNode(value);
    if (!node) {
        return false;
    }
    reparentGodotNode(node, null);
    queueFreeGodotNode(node);
    return true;
}
/**
 * Synchronizes a Godot node's sibling index under its parent according to `__flSortOrder` so Control hit-testing matches visual `z_index`.
 * @param node Target Godot node.
 * @param sortOrder Target sort order.
 */
function syncGodotSiblingOrderBySortDepth(node, sortOrder) {
    const nodeLike = node;
    const parent = (typeof nodeLike.get_parent === "function"
        ? nodeLike.get_parent()
        : nodeLike.getParent?.());
    if (!parent) {
        return;
    }
    const moveFn = typeof parent.move_child === "function"
        ? parent.move_child
        : typeof parent.moveChild === "function"
            ? parent.moveChild
            : null;
    if (!moveFn) {
        return;
    }
    const getCountFn = typeof parent.get_child_count === "function"
        ? parent.get_child_count
        : typeof parent.getChildCount === "function"
            ? parent.getChildCount
            : null;
    const getChildFn = typeof parent.get_child === "function"
        ? parent.get_child
        : typeof parent.getChild === "function"
            ? parent.getChild
            : null;
    if (getCountFn && getChildFn) {
        const count = Number(getCountFn.call(parent));
        if (count <= 1) {
            return;
        }
        let targetIndex = 0;
        let selfIndex = -1;
        for (let i = 0; i < count; i += 1) {
            const child = getChildFn.call(parent, i);
            if (!child) {
                continue;
            }
            if (child === node) {
                selfIndex = i;
                continue;
            }
            const childOrder = child.__flSortOrder;
            if (typeof childOrder === "number" ? childOrder <= sortOrder : true) {
                targetIndex += 1;
            }
        }
        if (selfIndex === targetIndex) {
            return;
        }
        try {
            moveFn.call(parent, node, targetIndex);
        }
        catch {
            // Ignore if host parent rejects move_child on internal children.
        }
        return;
    }
    try {
        moveFn.call(parent, node, -1);
    }
    catch {
        // Ignore best-effort SceneTree ordering errors.
    }
}
function queueFreeGodotNode(nodeLike) {
    const isQueued = typeof nodeLike.is_queued_for_deletion === "function"
        ? nodeLike.is_queued_for_deletion()
        : nodeLike.isQueuedForDeletion?.();
    if (isQueued) {
        return;
    }
    if (typeof nodeLike.queue_free === "function") {
        nodeLike.queue_free();
    }
    else {
        nodeLike.queueFree?.();
    }
}
function createGodotNodeFromAsset(asset) {
    const resolvedNode = resolveGodotNode(asset);
    if (resolvedNode) {
        return resolvedNode;
    }
    if (isGodotPackedSceneLike(asset)) {
        const canInst = typeof asset.can_instantiate === "function"
            ? asset.can_instantiate()
            : typeof asset.canInstantiate === "function"
                ? asset.canInstantiate()
                : true;
        if (!canInst) {
            throw new Error("Godot PackedScene cannot be instantiated.");
        }
        const instance = asset.instantiate?.();
        if (!isGodotNodeLike(instance)) {
            throw new Error("Godot PackedScene.instantiate() did not return a Node.");
        }
        return instance;
    }
    throw new Error("Godot asset must be a PackedScene, Node, or wrapper exposing node/rawNode.");
}
function isGodotPackedSceneLike(value) {
    const candidate = value;
    return typeof candidate?.instantiate === "function";
}

/**
 * Godot UI 分组帮助器。
 * 若传入自定义 `setDepth` 则调用自定义回调；否则默认将分组深度自动同步至 `CanvasLayer.layer` 或 `Control.z_index` 与父节点子序。
 */
class GodotUIGroupHelper {
    _setDepthHandler;
    _applyDefaultDepth;
    _depth = 0;
    /**
     * 宿主侧 UI 分组根对象。
     */
    hostRoot;
    /**
     * 创建 Godot UI 分组帮助器。
     * @param options 宿主根对象或构造参数。
     */
    constructor(options) {
        if (this.isOptions(options)) {
            this.hostRoot = options.hostRoot;
            this._setDepthHandler = options.setDepth;
            this._applyDefaultDepth = options.applyDefaultDepth ?? true;
            return;
        }
        this.hostRoot = options;
        this._applyDefaultDepth = true;
    }
    /**
     * 设置分组深度。
     * @param depth 分组深度。
     */
    setDepth(depth) {
        this._depth = depth;
        if (this._setDepthHandler) {
            this._setDepthHandler(depth, this.hostRoot);
            return;
        }
        if (!this._applyDefaultDepth || !this.hostRoot || typeof this.hostRoot !== "object") {
            return;
        }
        const record = this.hostRoot;
        if ("layer" in record && typeof record.layer === "number") {
            try {
                record.layer = depth;
            }
            catch {
            }
            return;
        }
        if (isGodotNodeLike(this.hostRoot) || "z_index" in record || "zIndex" in record) {
            record.__flSortOrder = depth;
            try {
                if ("zIndex" in record && !("z_index" in record)) {
                    record.zIndex = depth;
                }
                else {
                    record.z_index = depth;
                }
            }
            catch {
            }
            if (isGodotNodeLike(this.hostRoot)) {
                syncGodotSiblingOrderBySortDepth(this.hostRoot, depth);
            }
        }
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
            && ("hostRoot" in value || "setDepth" in value || "applyDefaultDepth" in value);
    }
}

/**
 * Godot 运行时框架驱动器。
 * 用于把 bootstrap / update / shutdown 封装成统一生命周期入口。
 */
class GodotFrameworkDriver {
    _context = null;
    /** 当前驱动器持有的框架上下文。 */
    get context() {
        return this._context;
    }
    /** 是否已经完成 bootstrap。 */
    get hasBootstrapped() {
        return this._context != null;
    }
    /**
     * 启动 Godot 版本框架。
     * @param options Godot bootstrap 参数。
     * @returns 启动后的框架上下文。
     */
    bootstrap(options) {
        this._context = bootstrapGodotFramework(options);
        return this._context;
    }
    /**
     * 驱动框架更新。
     * @param elapseSeconds 逻辑流逝时间，单位秒。
     * @param realElapseSeconds 真实流逝时间，单位秒；未传时等于 `elapseSeconds`。
     */
    update(elapseSeconds, realElapseSeconds = elapseSeconds) {
        FLFrameworkLaunch.update(elapseSeconds, realElapseSeconds);
    }
    /** 关闭框架并清空驱动器上下文。 */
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
 * 绑定 Godot 适配层辅助器到框架模块。
 * 该接口只负责宿主桥接装配，不负责 UI 分组、实体分组或网络通道创建。
 * @param options Godot 宿主桥接参数。
 */
function bindGodotFrameworkAdapters(options) {
    if (options.hostBindings) {
        configureGodotHostBindings(options.hostBindings);
    }
    const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
    const uiModule = FLFrameworkLaunch.getModule(UIModule);
    const entityModule = FLFrameworkLaunch.getModule(EntityModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(FLObjectPoolModule);
    assetModule.addLoadAssetAgentHelper(options.assetHelper);
    const maybeBindableAssetHelper = options.assetHelper;
    if (typeof maybeBindableAssetHelper.bindAssetModule === "function") {
        maybeBindableAssetHelper.bindAssetModule(assetModule);
    }
    if (options.assetReleaseBackend !== undefined) {
        assetModule.setReleaseBackend(options.assetReleaseBackend);
    }
    else {
        assetModule.setReleaseBackend(new GodotAssetReleaseBackend(options.assetReleaseBackendOptions));
    }
    uiModule.setObjectPoolModule(objectPoolModule);
    uiModule.setAssetModule(assetModule);
    uiModule.setUICtrlHelper(options.uiCtrlHelper);
    entityModule.setObjectPoolManager(objectPoolModule);
    entityModule.setFLAssetManager(assetModule);
    entityModule.setEntityHelper(options.entityHelper);
    if (options.localizationHelper) {
        const localizationModule = FLFrameworkLaunch.getModule(LocalizationModule);
        localizationModule.setLocalizationHelper(options.localizationHelper);
    }
    if (options.storageBackend) {
        const storageModule = FLFrameworkLaunch.getModule(StorageModule);
        storageModule.setBackend(options.storageBackend);
    }
    if (options.audioBackend) {
        const audioModule = FLFrameworkLaunch.getModule(AudioModule);
        audioModule.setBackend(options.audioBackend);
    }
    if (options.bindAudioStorage) {
        const storageModule = FLFrameworkLaunch.getModule(StorageModule);
        const audioModule = FLFrameworkLaunch.getModule(AudioModule);
        audioModule.bindStorage(storageModule, typeof options.bindAudioStorage === "object" ? options.bindAudioStorage : undefined);
    }
    if (options.httpTransportBackend) {
        const httpModule = FLFrameworkLaunch.getModule(HttpModule);
        httpModule.setTransportBackend(options.httpTransportBackend);
    }
    if (options.networkSocketFactory) {
        const networkModule = FLFrameworkLaunch.getModule(NetworkModule);
        networkModule.setSocketFactory(options.networkSocketFactory);
    }
}
/**
 * 使用 Godot 适配层一键完成框架启动与模块装配。
 * @param options Godot bootstrap 参数。
 * @returns 启动后的模块上下文。
 */
function bootstrapGodotFramework(options) {
    validateGodotFrameworkAdapterOptions(options);
    const assetModule = FLFrameworkLaunch.getModule(FLAssetModule);
    const objectPoolModule = FLFrameworkLaunch.getModule(FLObjectPoolModule);
    const uiModule = FLFrameworkLaunch.getModule(UIModule);
    const entityModule = FLFrameworkLaunch.getModule(EntityModule);
    const networkModule = FLFrameworkLaunch.getModule(NetworkModule);
    const httpModule = FLFrameworkLaunch.getModule(HttpModule);
    const storageModule = FLFrameworkLaunch.getModule(StorageModule);
    const timerModule = FLFrameworkLaunch.getModule(TimerModule);
    const audioModule = FLFrameworkLaunch.getModule(AudioModule);
    const profilerModule = resolveBootstrappedRuntimeProfiler(options.profilerModule);
    const hasBootstrappedState = uiModule.uiGroupCount > 0
        || entityModule.entityGroupCount > 0
        || networkModule.channelCount > 0
        || assetModule.hasLoadAssetAgentHelper();
    if (hasBootstrappedState) {
        throw new FlFrameworkException("Godot framework has already been bootstrapped. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.");
    }
    const pageRoot = options.pageRoot
        ?? options.uiRoot
        ?? resolveGroupHostRoot(options.pageGroupOptions ?? options.uiGroupOptions);
    const hudRoot = options.hudRoot
        ?? resolveGroupHostRoot(options.hudGroupOptions)
        ?? pageRoot;
    const popupRoot = options.popupRoot
        ?? resolveGroupHostRoot(options.popupGroupOptions)
        ?? pageRoot;
    const overlayRoot = options.overlayRoot
        ?? resolveGroupHostRoot(options.overlayGroupOptions)
        ?? popupRoot;
    const toastRoot = options.toastRoot
        ?? resolveGroupHostRoot(options.toastGroupOptions)
        ?? overlayRoot;
    const pageGroupName = options.pageGroupName ?? options.uiGroupName ?? "Page";
    const hudGroupName = options.hudGroupName ?? "HUD";
    const popupGroupName = options.popupGroupName ?? "Popup";
    const overlayGroupName = options.overlayGroupName ?? "Overlay";
    const toastGroupName = options.toastGroupName ?? "Toast";
    const uiGroupDefinitions = [
        {
            name: pageGroupName,
            helper: options.pageGroupHelper ?? options.uiGroupHelper,
            options: options.pageGroupOptions ?? options.uiGroupOptions,
            root: pageRoot,
            depth: 0
        },
        {
            name: hudGroupName,
            helper: options.hudGroupHelper,
            options: options.hudGroupOptions,
            root: hudRoot,
            depth: 100
        },
        {
            name: popupGroupName,
            helper: options.popupGroupHelper,
            options: options.popupGroupOptions,
            root: popupRoot,
            depth: 200
        },
        {
            name: overlayGroupName,
            helper: options.overlayGroupHelper,
            options: options.overlayGroupOptions,
            root: overlayRoot,
            depth: 300
        },
        {
            name: toastGroupName,
            helper: options.toastGroupHelper,
            options: options.toastGroupOptions,
            root: toastRoot,
            depth: 400
        }
    ];
    const uniqueGroupNames = new Set(uiGroupDefinitions.map((item) => item.name));
    if (uniqueGroupNames.size !== uiGroupDefinitions.length) {
        throw new FlFrameworkException("Godot UI group names must be unique across Page, HUD, Popup, Overlay and Toast layers.");
    }
    const entityGroupDefinitions = resolveEntityGroupDefinitions(options);
    const uniqueEntityGroupNames = new Set(entityGroupDefinitions.map((item) => item.name));
    if (uniqueEntityGroupNames.size !== entityGroupDefinitions.length) {
        throw new FlFrameworkException("Godot entity group names must be unique.");
    }
    const networkChannelId = options.networkChannelId ?? 1;
    const networkRpcTimeout = options.networkRpcTimeout ?? 10000;
    if (options.networkChannelHelper && networkModule.hasNetChannel(networkChannelId)) {
        throw new FlFrameworkException(`Godot network channel ${networkChannelId} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
    }
    bindGodotFrameworkAdapters(options);
    for (const group of uiGroupDefinitions) {
        const helper = group.helper ?? new GodotUIGroupHelper(resolveGroupOptions(group.options, group.root));
        if (!uiModule.addUIGroup(group.name, helper, group.depth)) {
            throw new FlFrameworkException(`Godot UI group ${group.name} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
        }
    }
    for (const group of entityGroupDefinitions) {
        if (!entityModule.addEntityGroup(group.name, group.instanceAutoReleaseInterval ?? options.entityInstanceAutoReleaseInterval ?? 60, group.instanceCapacity ?? options.entityInstanceCapacity ?? 64, group.instanceExpireTime ?? options.entityInstanceExpireTime ?? 120, group.instancePriority ?? options.entityInstancePriority ?? 0, group.helper ?? new GodotEntityGroupHelper(group.root))) {
            throw new FlFrameworkException(`Godot entity group ${group.name} already exists. Re-bootstrap requires FLFrameworkLaunch.shutdown() first.`);
        }
    }
    if (options.networkChannelHelper) {
        networkModule.createNetChannel(networkChannelId, options.networkChannelHelper, networkRpcTimeout, options.networkChannelOptions);
    }
    return {
        assetModule,
        objectPoolModule,
        uiModule,
        entityModule,
        networkModule,
        httpModule,
        profilerModule,
        storageModule,
        timerModule,
        audioModule
    };
}
function validateGodotFrameworkAdapterOptions(options) {
    if (!options.assetHelper) {
        throw new FlFrameworkException("Godot assetHelper is invalid.");
    }
    if (!options.uiCtrlHelper) {
        throw new FlFrameworkException("Godot uiCtrlHelper is invalid.");
    }
    if (!options.entityHelper) {
        throw new FlFrameworkException("Godot entityHelper is invalid.");
    }
}
function resolveEntityGroupDefinitions(options) {
    if (options.entityGroups?.length) {
        return options.entityGroups;
    }
    return [{
            name: options.entityGroupName ?? "Entity",
            root: options.entityGroupRoot,
            helper: options.entityGroupHelper,
            instanceAutoReleaseInterval: options.entityInstanceAutoReleaseInterval,
            instanceCapacity: options.entityInstanceCapacity,
            instanceExpireTime: options.entityInstanceExpireTime,
            instancePriority: options.entityInstancePriority
        }];
}
function resolveGroupHostRoot(options) {
    if (isGodotUIGroupHelperOptions(options)) {
        return options.hostRoot;
    }
    return options;
}
function resolveGroupOptions(options, root) {
    if (isGodotUIGroupHelperOptions(options)) {
        return {
            ...options,
            hostRoot: options.hostRoot ?? root
        };
    }
    if (options) {
        return options;
    }
    return root ? { hostRoot: root } : undefined;
}
function isGodotUIGroupHelperOptions(value) {
    return typeof value === "object"
        && value != null
        && ("hostRoot" in value || "setDepth" in value);
}

/**
 * 创建 Godot 运行时使用的网络通道。
 * @param channelId 通道编号。
 * @param helper 通道帮助器。
 * @param rpcTimeout RPC 超时时间，单位毫秒。
 * @param options 可选底层传输配置（如注入 GodotJS WebSocket / TCP / KCP `socketFactory` 或启用 `"stream"` 分帧模式）。
 * @returns 已注册到 `NetworkModule` 的网络通道。
 */
function createGodotNetworkChannel(channelId, helper, rpcTimeout = 10000, options) {
    const networkModule = FLFrameworkLaunch.getModule(NetworkModule);
    return networkModule.createNetChannel(channelId, helper, rpcTimeout, options);
}

const MASK_CLOSE_BINDING_KEY = "__flFrameworkGodotMaskCloseBinding";
const MASK_NODE_MARKER_KEY = "__flFrameworkGodotMaskNode";
/**
 * Ensures a standard Godot mask node exists below a UI root without requiring a `"godot"` import.
 * @param root UI root node.
 * @param nodeName Mask node name.
 * @param hostBindings Optional pure-JS mask host bindings.
 * @returns Existing or newly-created mask node.
 */
function ensureGodotMaskNode(root, nodeName = "Mask", hostBindings) {
    const host = resolveGodotMaskHost(hostBindings);
    const existing = findGodotChild(root, nodeName);
    if (existing && isReusableMaskControl(existing, host.ColorRect)) {
        applyFullRectLayout(existing);
        return existing;
    }
    if (!host.createMaskNode) {
        throw new FlFrameworkException("Godot mask node factory is not configured. Pass hostBindings.createMaskNode / ColorRect or call configureGodotHostBindings().");
    }
    const maskNode = host.createMaskNode(nodeName);
    maskNode.name = nodeName;
    maskNode[MASK_NODE_MARKER_KEY] = true;
    addChildToRoot(root, maskNode);
    applyFullRectLayout(maskNode);
    tryMoveChild(root, maskNode, 0);
    return maskNode;
}
/**
 * Applies standard mask visual and input blocking behavior.
 * @param maskNode Mask control.
 * @param maskPolicy Framework mask policy.
 * @param referenceNode Optional node used for sizing hints.
 * @param hostBindings Optional pure-JS mask host bindings.
 */
function applyGodotMaskVisual(maskNode, maskPolicy, referenceNode, hostBindings) {
    const host = resolveGodotMaskHost(hostBindings);
    const flexMask = maskNode;
    const enabled = maskPolicy?.enabled ?? true;
    flexMask.visible = enabled;
    applyFullRectLayout(maskNode, referenceNode ?? undefined);
    if (!enabled) {
        setControlMouseFilter(flexMask, host.mouseFilterIgnore);
        return;
    }
    setControlMouseFilter(flexMask, (maskPolicy?.blockInput ?? true) ? host.mouseFilterStop : host.mouseFilterIgnore);
    if ((host.ColorRect && maskNode instanceof host.ColorRect) || "color" in flexMask || flexMask[MASK_NODE_MARKER_KEY]) {
        flexMask.color = parseHexColor(maskPolicy?.color ?? "#000000", maskPolicy?.opacity ?? 180, host.createColor);
    }
}
/**
 * Binds or clears close-on-mask-tap behavior.
 * @param maskNode Mask control.
 * @param handler Close callback.
 * @param closePolicy Framework close policy.
 * @param maskPolicy Framework mask policy.
 */
function bindGodotMaskClose(maskNode, handler, closePolicy, maskPolicy) {
    const maskRecord = maskNode;
    maskRecord[MASK_CLOSE_BINDING_KEY]?.disconnect?.();
    const allowUserClose = closePolicy?.allowUserClose ?? true;
    const closeOnMaskTap = allowUserClose && (closePolicy?.closeOnMaskTap ?? maskPolicy?.closeOnMaskTap ?? false);
    if (!handler || !closeOnMaskTap) {
        maskRecord[MASK_CLOSE_BINDING_KEY] = {
            callback: null,
            disconnect: null
        };
        return;
    }
    const listener = (event) => {
        if (isReleasedMouseEvent(event)) {
            handler();
        }
    };
    maskRecord[MASK_CLOSE_BINDING_KEY] = {
        callback: handler,
        disconnect: connectGodotSignal(maskNode, "gui_input", listener) ?? connectGodotSignal(maskNode, "guiInput", listener)
    };
}
function isReusableMaskControl(node, ColorRectCtor) {
    if (ColorRectCtor && node instanceof ColorRectCtor) {
        return true;
    }
    const candidate = node;
    return candidate[MASK_NODE_MARKER_KEY] === true || "color" in candidate;
}
function setControlMouseFilter(control, filterValue) {
    const record = control;
    if ("mouseFilter" in record && !("mouse_filter" in record)) {
        record.mouseFilter = filterValue;
    }
    else {
        record.mouse_filter = filterValue;
    }
}
function addChildToRoot(root, child) {
    if (typeof root.add_child === "function") {
        root.add_child(child);
        return;
    }
    if (typeof root.addChild === "function") {
        root.addChild(child);
    }
}
function findGodotChild(root, nodeName) {
    const direct = root.get_node_or_null?.(nodeName) ?? root.getNodeOrNull?.(nodeName);
    if (direct) {
        return direct;
    }
    const found = root.find_child?.(nodeName, false, false) ?? root.findChild?.(nodeName, false, false);
    if (found) {
        return found;
    }
    const childCount = Number(root.get_child_count?.() ?? root.getChildCount?.() ?? 0);
    for (let index = 0; index < childCount; index++) {
        const child = root.get_child?.(index) ?? root.getChild?.(index) ?? null;
        if (child?.name != null && String(child.name) === nodeName) {
            return child;
        }
    }
    return null;
}
function applyFullRectLayout(node, referenceNode) {
    const record = node;
    record.anchor_left = 0;
    record.anchor_top = 0;
    record.anchor_right = 1;
    record.anchor_bottom = 1;
    record.offset_left = 0;
    record.offset_top = 0;
    record.offset_right = 0;
    record.offset_bottom = 0;
    record.grow_horizontal = 2;
    record.grow_vertical = 2;
    if (referenceNode?.size) {
        node.size = referenceNode.size;
    }
}
function tryMoveChild(root, child, index) {
    try {
        if (typeof root.move_child === "function") {
            root.move_child(child, index);
        }
        else {
            root.moveChild?.(child, index);
        }
    }
    catch {
        // Move is only a layering optimization; the mask still works without it.
    }
}
function connectGodotSignal(node, signalName, listener) {
    const signal = node[signalName];
    if (typeof signal?.connect === "function") {
        signal.connect(listener);
        return () => signal.disconnect?.(listener);
    }
    if (typeof node.connect === "function") {
        node.connect(signalName, listener);
        return () => node.disconnect?.(signalName, listener);
    }
    return null;
}
function isReleasedMouseEvent(event) {
    if (!event) {
        return true;
    }
    const candidate = event;
    const pressed = typeof candidate.pressed === "boolean"
        ? candidate.pressed
        : typeof candidate.is_pressed === "function"
            ? candidate.is_pressed() === true
            : typeof candidate.isPressed === "function"
                ? candidate.isPressed() === true
                : undefined;
    if (pressed !== false) {
        return false;
    }
    const buttonIndex = typeof candidate.button_index === "number"
        ? candidate.button_index
        : typeof candidate.buttonIndex === "number"
            ? candidate.buttonIndex
            : typeof candidate.get_button_index === "function"
                ? candidate.get_button_index()
                : typeof candidate.getButtonIndex === "function"
                    ? candidate.getButtonIndex()
                    : undefined;
    if (typeof buttonIndex === "number" && buttonIndex !== 1) {
        return false;
    }
    return true;
}
function parseHexColor(hex, opacity, createColor) {
    const normalized = hex.replace("#", "");
    const alpha = clampOpacity(opacity) / 255;
    if (normalized.length !== 6) {
        return createColor(0, 0, 0, alpha);
    }
    const red = parseInt(normalized.slice(0, 2), 16) / 255;
    const green = parseInt(normalized.slice(2, 4), 16) / 255;
    const blue = parseInt(normalized.slice(4, 6), 16) / 255;
    return createColor(red, green, blue, alpha);
}
function clampOpacity(opacity) {
    if (opacity < 0) {
        return 0;
    }
    if (opacity > 255) {
        return 255;
    }
    return opacity;
}

/**
 * Godot 默认商业分层顶层扫描顺序（从最高层到最低层）。
 */
const DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER = /*#__PURE__*/ Object.freeze([
    "Toast",
    "Overlay",
    "Popup",
    "HUD",
    "Page"
]);
/**
 * 解析某个 Godot UI 当前实际生效的关闭策略。
 * 优先读取控制器挂载的运行时创建上下文，其次回退到静态配置表。
 * @param uiCtrl 目标 UI 控制器。
 * @param uiConfigRegistry 可选静态配置表。
 * @returns 归一化关闭策略副本。
 */
function resolveGodotUIClosePolicy(uiCtrl, uiConfigRegistry) {
    const runtimeContext = uiCtrl.runtimeCreateContext;
    if (runtimeContext?.closePolicy) {
        return { ...runtimeContext.closePolicy };
    }
    const lookupId = runtimeContext?.sourceUIID || uiCtrl.UIID;
    const fallbackClosePolicy = uiConfigRegistry?.[lookupId]?.closePolicy ?? uiConfigRegistry?.[uiCtrl.UIID]?.closePolicy;
    return fallbackClosePolicy ? { ...fallbackClosePolicy } : undefined;
}
/**
 * 按分组扫描顺序查找当前最上层且响应该输入触发源的 Godot UI。
 * @param options 查找参数。
 * @returns 命中结果；未命中时返回 `null`。
 */
function findTopmostResponsiveGodotUI(options) {
    const scanOrder = options.groupScanOrder ?? DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER;
    for (const groupName of scanOrder) {
        if (!options.uiModule.hasUIGroup(groupName)) {
            continue;
        }
        const group = options.uiModule.getUIGroup(groupName);
        const uiCtrl = group?.currentUICtrl;
        if (!uiCtrl) {
            continue;
        }
        const closePolicy = resolveGodotUIClosePolicy(uiCtrl, options.uiConfigRegistry);
        if (closePolicy?.allowUserClose === false) {
            continue;
        }
        const shouldClose = options.trigger === "escape"
            ? Boolean(closePolicy?.closeOnEscapeKey)
            : options.trigger === "back"
                ? Boolean(closePolicy?.closeOnBackKey)
                : Boolean(closePolicy?.closeOnBackKey ?? closePolicy?.closeOnEscapeKey);
        if (!shouldClose) {
            continue;
        }
        return {
            groupName,
            uiCtrl,
            closePolicy
        };
    }
    return null;
}
/**
 * 关闭当前最上层且响应该输入触发源（ESC / 返回键 / 手柄取消键）的 Godot UI。
 * @param options 关闭参数。
 * @returns 是否成功命中并触发关闭。
 */
function closeTopmostResponsiveGodotUI(options) {
    const resolved = findTopmostResponsiveGodotUI(options);
    if (!resolved) {
        return false;
    }
    options.uiModule.closeUICtrl(resolved.uiCtrl, options.closeUserData);
    return true;
}

/**
 * Godot 默认资源地址解析器。
 */
class DefaultGodotAssetAddressResolver {
    _options;
    _logicalAddressResolver = new LogicalAssetAddressResolver();
    constructor(_options = {}) {
        this._options = _options;
    }
    resolve(request) {
        const resolved = this.normalizeResolvedAddress(this._logicalAddressResolver.resolve(request));
        return {
            ...resolved,
            resourceKey: resolved.logicalAddress
        };
    }
    normalizeResolvedAddress(address) {
        if (this._options.stripPackagePrefixFromAssetPath === false) {
            return address;
        }
        const prefix = `${address.packageName}/`;
        if (!address.assetPath.startsWith(prefix)) {
            return address;
        }
        const assetPath = address.assetPath.slice(prefix.length);
        return {
            ...address,
            assetPath,
            logicalAddress: createLogicalAddress(address.packageName, assetPath),
            cacheKey: createAssetCacheKey(address.packageName, assetPath)
        };
    }
}
/**
 * Godot 可配置资源桥接适配器。
 * 用于把部分桥接钩子补齐为完整 `GodotAssetBridge`。
 */
class ConfigurableGodotAssetBridge {
    _hooks;
    _missingBridgeMessageFactory;
    constructor(_hooks = {}, _missingBridgeMessageFactory) {
        this._hooks = _hooks;
        this._missingBridgeMessageFactory = _missingBridgeMessageFactory;
    }
    loadAsset(address, assetType, onProgress) {
        if (this._hooks.loadAsset) {
            return this._hooks.loadAsset(address, assetType, onProgress);
        }
        return Promise.reject(this.createMissingBridgeError({
            operation: "asset",
            address
        }));
    }
    loadPrefab(address, onProgress) {
        if (this._hooks.loadPrefab) {
            return this._hooks.loadPrefab(address, onProgress);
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
            return new Error(`GodotAssetHelper 缺少 remote 桥接实现: ${context.url}.`);
        }
        return new Error(`GodotAssetHelper 缺少 ${context.operation} 桥接实现: ${context.address?.resourceKey}.`);
    }
}
class GodotAssetHelper {
    _updateEventHandler = new FCEventHandler();
    _loadCompleteEventHandler = new FCEventHandler();
    _errorEventHandler = new FCEventHandler();
    _bridge;
    _addressResolver;
    _assetModule = null;
    _nodeBindingMap = new WeakMap();
    constructor(options) {
        const directBridge = options;
        if (this.isBridge(directBridge)) {
            this._bridge = directBridge;
            this._addressResolver = new DefaultGodotAssetAddressResolver();
            return;
        }
        const helperOptions = options;
        this._bridge = this.resolveBridge(helperOptions);
        this._addressResolver = helperOptions?.addressResolver ?? new DefaultGodotAssetAddressResolver();
        this._assetModule = helperOptions?.assetModule ?? null;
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
    /**
     * 绑定框架资源模块，以启用节点级作用域与租约自动释放能力。
     * @param assetModule 资源模块实例。
     */
    bindAssetModule(assetModule) {
        this._assetModule = assetModule;
    }
    /**
     * 获取或创建绑定在目标 Godot 节点上的专属资源作用域。
     * 仅在节点真正销毁（`predelete` 或 `tree_exited` 且 `is_queued_for_deletion()` 为真）时自动释放，
     * 普通对象池回收触发的 `remove_child` 不会误释放节点绑定的资源。
     * @param nodeOrHandle Godot 节点或句柄。
     * @param autoCreate 未绑定时是否自动创建，默认 `true`。
     * @returns 节点专属作用域或 `null`。
     */
    bindNodeAssetScope(nodeOrHandle, autoCreate = true) {
        const target = this.resolveBindingTarget(nodeOrHandle);
        const binding = this.ensureNodeBinding(target);
        if (binding.ownedScope && !binding.ownedScope.isDisposed) {
            return binding.ownedScope;
        }
        if (!autoCreate) {
            return null;
        }
        const assetModule = this.requireAssetModule();
        const nodeName = target.name || "GodotNode";
        binding.ownedScope = assetModule.createAssetScope(`godot-node:${nodeName}`);
        return binding.ownedScope;
    }
    /**
     * 主动释放节点绑定的全部资源租约并销毁其专属作用域。
     * @param nodeOrHandle Godot 节点或句柄。
     * @returns 本次是否存在可释放的租约或作用域。
     */
    disposeNodeAssetScope(nodeOrHandle) {
        if (!nodeOrHandle || typeof nodeOrHandle !== "object") {
            return false;
        }
        const target = this.resolveBindingTarget(nodeOrHandle);
        const binding = this._nodeBindingMap.get(target);
        if (!binding) {
            return false;
        }
        const hasLease = binding.slotLeaseMap.size > 0;
        for (const lease of binding.slotLeaseMap.values()) {
            if (!lease.isReleased) {
                lease.release();
            }
        }
        binding.slotLeaseMap.clear();
        for (const disconnect of binding.cleanupSignalDisconnects) {
            try {
                disconnect();
            }
            catch {
            }
        }
        binding.cleanupSignalDisconnects.length = 0;
        const scope = binding.ownedScope;
        binding.ownedScope = null;
        this._nodeBindingMap.delete(target);
        const scopeDisposed = Boolean(scope && !scope.isDisposed && scope.dispose());
        return hasLease || scopeDisposed;
    }
    /**
     * 将已加载资源绑定到指定 Godot 节点槽位（同槽位重复赋值自动释放旧租约）。
     * @param assetOrKey 资源实例或资源键；传 `null` 清空该槽位。
     * @param nodeOrHandle Godot 节点或句柄。
     * @param options 槽位与作用域选项。
     * @returns 资源持有句柄或 `null`。
     */
    assignAssetToNode(assetOrKey, nodeOrHandle, options) {
        const target = this.resolveBindingTarget(nodeOrHandle);
        const binding = this.ensureNodeBinding(target);
        const slot = options?.slot ?? "default";
        const previousLease = binding.slotLeaseMap.get(slot);
        if (previousLease) {
            binding.slotLeaseMap.delete(slot);
            if (!previousLease.isReleased) {
                previousLease.release();
            }
        }
        if (assetOrKey == null) {
            return null;
        }
        const scopeOrId = options?.scope ?? this.bindNodeAssetScope(target, true);
        if (!scopeOrId) {
            throw new FlFrameworkException("Godot node asset scope is invalid.");
        }
        const lease = this.requireAssetModule().retainLoadedAsset(assetOrKey, scopeOrId);
        if (!lease) {
            return null;
        }
        binding.slotLeaseMap.set(slot, lease);
        return lease;
    }
    loadAsset(bundleName, assetName, assetType, loadAssetCallback) {
        void this.loadAssetAsync(bundleName, assetName, assetType)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error) => loadAssetCallback?.(FLAssetHandle.create(null, 0, error)));
    }
    async loadAssetAsync(bundleName, assetName, assetType) {
        return this.wrapAssetLoad(FLLoadAssetProgressType.LoadAsset, async (reportProgress) => {
            const address = this.resolveAddress(bundleName, assetName, "asset");
            return this._bridge.loadAsset(address, assetType, reportProgress);
        });
    }
    loadPrefab(bundleName, assetName, loadAssetCallback) {
        void this.loadPrefabAsync(bundleName, assetName)
            .then((handle) => loadAssetCallback?.(handle))
            .catch((error) => loadAssetCallback?.(FLAssetHandle.create(null, 0, error)));
    }
    async loadPrefabAsync(bundleName, assetName) {
        return this.wrapAssetLoad(FLLoadAssetProgressType.LoadAsset, async (reportProgress) => {
            const address = this.resolveAddress(bundleName, assetName, "prefab");
            return this._bridge.loadPrefab(address, reportProgress);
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
        return new ConfigurableGodotAssetBridge(bridge, options?.missingBridgeMessageFactory);
    }
    async wrapAssetLoad(progressType, runner) {
        const startTime = Date.now();
        this.emitUpdate(progressType, 0);
        try {
            const loadedAsset = await runner((progress) => {
                if (progress > 0 && progress < 1) {
                    this.emitUpdate(progressType, progress);
                }
            });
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
    requireAssetModule() {
        const resolved = this._assetModule ?? FLFrameworkLaunch.getModule(FLAssetModule);
        if (!resolved) {
            throw new FlFrameworkException("GodotAssetHelper requires FLAssetModule to manage node asset scopes.");
        }
        return resolved;
    }
    resolveBindingTarget(nodeOrHandle) {
        if (!nodeOrHandle || typeof nodeOrHandle !== "object") {
            throw new FlFrameworkException("Godot node for asset scope binding is invalid.");
        }
        return resolveGodotNode(nodeOrHandle) ?? nodeOrHandle;
    }
    ensureNodeBinding(target) {
        let existing = this._nodeBindingMap.get(target);
        if (existing) {
            return existing;
        }
        const record = {
            ownedScope: null,
            slotLeaseMap: new Map(),
            cleanupSignalDisconnects: []
        };
        this._nodeBindingMap.set(target, record);
        const onPredelete = () => {
            this.disposeNodeAssetScope(target);
        };
        const onTreeExited = () => {
            const candidate = target;
            const deleting = candidate.is_queued_for_deletion?.() === true || candidate.isQueuedForDeletion?.() === true;
            if (deleting) {
                this.disposeNodeAssetScope(target);
            }
        };
        const predeleteOff = connectNodeLifecycleSignal(target, "predelete", onPredelete);
        if (predeleteOff) {
            record.cleanupSignalDisconnects.push(predeleteOff);
        }
        const treeExitedOff = connectNodeLifecycleSignal(target, "tree_exited", onTreeExited)
            ?? connectNodeLifecycleSignal(target, "treeExited", onTreeExited);
        if (treeExitedOff) {
            record.cleanupSignalDisconnects.push(treeExitedOff);
        }
        return record;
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
function connectNodeLifecycleSignal(target, signalName, listener) {
    const signalProp = target[signalName];
    if (typeof signalProp?.connect === "function") {
        signalProp.connect(listener);
        return () => signalProp.disconnect?.(listener);
    }
    const emitter = target;
    if (typeof emitter.connect === "function") {
        try {
            emitter.connect(signalName, listener);
            return () => emitter.disconnect?.(signalName, listener);
        }
        catch {
            return null;
        }
    }
    return null;
}

/**
 * Default Godot asset bridge backed by an injected or ambient JS `ResourceLoader` (zero `"godot"` module dependency).
 * Supports both synchronous `load` and non-blocking `load_threaded_request` polling with progress callbacks.
 */
class GodotResourceLoaderAssetBridge {
    _options;
    _inflightThreadedJobs = new Map();
    /**
     * Creates a ResourceLoader-backed asset bridge.
     * @param _options Bridge options.
     */
    constructor(_options = {}) {
        this._options = _options;
    }
    async loadAsset(address, assetType, onProgress) {
        return this.loadResourceAsync(address, this.resolveTypeHint(address, assetType), onProgress);
    }
    async loadPrefab(address, onProgress) {
        const resource = await this.loadResourceAsync(address, this._options.prefabTypeHint ?? "PackedScene", onProgress);
        if (!isPackedSceneLike(resource)) {
            throw new FlFrameworkException(`Godot ResourceLoader loaded "${address.resourceKey}", but it is not a PackedScene.`);
        }
        return resource;
    }
    async loadBundle(address) {
        if (this._options.bundleResolver) {
            return this._options.bundleResolver(address);
        }
        return this.loadResourceAsync(address, this._options.bundleTypeHint);
    }
    async loadRemote(url, ext) {
        if (this._options.remoteLoader) {
            return this._options.remoteLoader(url, ext);
        }
        throw new FlFrameworkException(`GodotResourceLoaderAssetBridge requires remoteLoader to load remote resource "${url}".`);
    }
    async loadResourceAsync(address, typeHint, onProgress) {
        const loader = resolveGodotResourceLoader(this._options.resourceLoader);
        if (this._options.validateExists && !checkResourceExists(loader, address.resourceKey, typeHint)) {
            throw new FlFrameworkException(`Godot resource does not exist: ${address.resourceKey}.`);
        }
        if (this._options.useThreadedLoad && supportsThreadedLoader(loader)) {
            return (await this.loadThreadedResource(loader, address.resourceKey, typeHint, onProgress));
        }
        const resource = this.loadWithCacheMode(loader, address.resourceKey, typeHint);
        if (!resource) {
            throw new FlFrameworkException(`Godot ResourceLoader failed to load: ${address.resourceKey}.`);
        }
        return resource;
    }
    loadThreadedResource(loader, resourceKey, typeHint, onProgress) {
        const existing = this._inflightThreadedJobs.get(resourceKey);
        if (existing) {
            if (onProgress) {
                existing.listeners.add(onProgress);
            }
            return existing.promise;
        }
        const listeners = new Set();
        if (onProgress) {
            listeners.add(onProgress);
        }
        const requestFn = (loader.load_threaded_request ?? loader.loadThreadedRequest).bind(loader);
        const statusFn = (loader.load_threaded_get_status ?? loader.loadThreadedGetStatus).bind(loader);
        const getFn = (loader.load_threaded_get ?? loader.loadThreadedGet).bind(loader);
        const pollIntervalMs = Math.max(1, Math.floor(this._options.threadedPollIntervalMs ?? 16));
        const schedule = this._options.schedulePoll ?? defaultSchedulePoll;
        const promise = new Promise((resolve, reject) => {
            let errCode;
            try {
                errCode = this._options.cacheMode === undefined
                    ? requestFn(resourceKey, typeHint ?? "", Boolean(this._options.useSubThreads))
                    : requestFn(resourceKey, typeHint ?? "", Boolean(this._options.useSubThreads), Number(this._options.cacheMode));
            }
            catch (error) {
                reject(error);
                return;
            }
            if (typeof errCode === "number" && errCode !== 0) {
                reject(new FlFrameworkException(`Godot load_threaded_request failed for "${resourceKey}" with Error code ${errCode}.`));
                return;
            }
            const progressHolder = [0];
            let lastReportedProgress = -1;
            const pollStep = () => {
                try {
                    progressHolder[0] = 0;
                    const status = statusFn(resourceKey, progressHolder);
                    const rawProgress = typeof progressHolder[0] === "number" && Number.isFinite(progressHolder[0])
                        ? Math.max(0, Math.min(1, progressHolder[0]))
                        : 0;
                    if (status === GodotThreadLoadStatus.InProgress) {
                        if (rawProgress !== lastReportedProgress) {
                            lastReportedProgress = rawProgress;
                            for (const fn of listeners) {
                                fn(rawProgress);
                            }
                        }
                        schedule(pollStep, pollIntervalMs);
                        return;
                    }
                    if (status === GodotThreadLoadStatus.Loaded) {
                        const loaded = getFn(resourceKey);
                        if (!loaded) {
                            reject(new FlFrameworkException(`Godot load_threaded_get returned null for "${resourceKey}".`));
                            return;
                        }
                        resolve(loaded);
                        return;
                    }
                    reject(new FlFrameworkException(`Godot threaded resource load failed for "${resourceKey}" (status=${status}).`));
                }
                catch (error) {
                    reject(error);
                }
            };
            pollStep();
        }).finally(() => {
            this._inflightThreadedJobs.delete(resourceKey);
            listeners.clear();
        });
        this._inflightThreadedJobs.set(resourceKey, { promise, listeners });
        return promise;
    }
    loadWithCacheMode(loader, resourceKey, typeHint) {
        if (this._options.cacheMode === undefined) {
            return loader.load(resourceKey, typeHint ?? "");
        }
        return loader.load(resourceKey, typeHint ?? "", Number(this._options.cacheMode));
    }
    resolveTypeHint(address, assetType) {
        return this._options.typeHintResolver?.(address, assetType)
            ?? this._options.defaultTypeHint;
    }
}
function supportsThreadedLoader(loader) {
    const hasRequest = typeof loader.load_threaded_request === "function" || typeof loader.loadThreadedRequest === "function";
    const hasStatus = typeof loader.load_threaded_get_status === "function" || typeof loader.loadThreadedGetStatus === "function";
    const hasGet = typeof loader.load_threaded_get === "function" || typeof loader.loadThreadedGet === "function";
    return hasRequest && hasStatus && hasGet;
}
function defaultSchedulePoll(callback, delayMs) {
    if (typeof globalThis.setTimeout === "function") {
        globalThis.setTimeout(callback, delayMs);
        return;
    }
    void Promise.resolve().then(callback);
}
function checkResourceExists(loader, resourceKey, typeHint) {
    if (typeof loader.exists === "function") {
        return loader.exists(resourceKey, typeHint ?? "");
    }
    if (typeof loader.has_cached === "function") {
        return loader.has_cached(resourceKey);
    }
    if (typeof loader.hasCached === "function") {
        return loader.hasCached(resourceKey);
    }
    return true;
}
function isPackedSceneLike(value) {
    return typeof value?.instantiate === "function";
}

/**
 * Godot 默认 UI 控制器实现。
 * 对齐 `CocosUICtrl` 的运行时创建上下文持有、输入穿透策略应用以及模态遮蔽/重度特效挂起生命周期钩子。
 */
class GodotUICtrl {
    _handle;
    _uiid = 0;
    _assetName = "";
    _group = null;
    _pauseCoveredUICtrl = false;
    _depthInGroup = 0;
    _createContext = null;
    /**
     * 创建默认 Godot UI 控制器。
     * @param _handle 宿主侧 UI 句柄。
     */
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
    get pauseCoveredUICtrl() {
        return this._pauseCoveredUICtrl;
    }
    /**
     * 框架解析出的受保护运行时创建上下文（供业务子类读取）。
     */
    get createContext() {
        return this._createContext;
    }
    /**
     * 提供给宿主侧集成（如 `resolveGodotUIClosePolicy`）使用的只读运行时创建上下文。
     */
    get runtimeCreateContext() {
        return this._createContext;
    }
    /**
     * 绑定运行时创建上下文。
     * @param context 已解析的运行时创建上下文。
     */
    setCreateContext(context) {
        this._createContext = context ?? null;
    }
    onInit(UIID, uiCtrlAssetName, uiGroup, pauseCoverdUiCtrl, isNewInstance, userData) {
        this._uiid = UIID;
        this._assetName = uiCtrlAssetName;
        this._group = uiGroup;
        this._pauseCoveredUICtrl = pauseCoverdUiCtrl;
        this._handle.setVisible?.(true);
        this.applyInputConsumePolicy();
    }
    onShow(userData) {
        this._handle.setVisible?.(true);
        this.applyInputConsumePolicy();
    }
    onRecycle() {
        this._handle.reparent?.(null);
        this._handle.setVisible?.(false);
    }
    onClose(isShutdown, userData) {
        this._handle.setVisible?.(false);
        if (isShutdown) {
            this._handle.reparent?.(null);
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
        this._handle.setVisible?.(true);
    }
    onUpdate(elapseSeconds, realElapseSec) {
    }
    onDepthChanged(uiGroupDepth, depthInGroup) {
        this._depthInGroup = depthInGroup;
        this._handle.setDepth?.(uiGroupDepth + depthInGroup);
    }
    /**
     * 当界面被上层模态弹窗遮蔽时触发（供子类覆写）。
     * @param modalUI 上层模态界面。
     */
    onCoveredByModal(modalUI) {
    }
    /**
     * 当上层模态弹窗解除遮蔽时触发（供子类覆写）。
     * @param modalUI 刚关闭或隐藏的上层模态界面。
     */
    onUncoveredByModal(modalUI) {
    }
    /**
     * 模态策略要求挂起下层重度粒子/Shader/相机特效时触发（供子类覆写）。
     */
    suspendHeavyEffects() {
    }
    /**
     * 模态策略恢复下层重度特效时触发（供子类覆写）。
     */
    resumeHeavyEffects() {
    }
    applyInputConsumePolicy() {
        const consumeInput = this._createContext?.runtimeFeatures?.consumeInput;
        if (consumeInput === undefined) {
            return;
        }
        this._handle.setConsumeInput?.(consumeInput);
    }
}

/**
 * Godot UI 控制器帮助器。
 * 负责 UI 配置查询、宿主实例化与默认父节点挂接。
 */
class GodotUICtrlHelper {
    _registry;
    _instantiate;
    /**
     * 创建 Godot UI 控制器帮助器。
     * @param _registry UI 打开配置注册表。
     * @param _instantiate UI 宿主实例化函数。
     */
    constructor(_registry, _instantiate = instantiateGodotNativeNode) {
        this._registry = _registry;
        this._instantiate = _instantiate;
    }
    instantiateUICtrl(uiCtrlAsset) {
        return this._instantiate(uiCtrlAsset);
    }
    createUICtrl(uiCtrlInstance, uiGroup, userData, context) {
        const handle = uiCtrlInstance;
        const resolvedUIID = context?.sourceUIID || context?.UIID || this.findUIIDByAssetPath(context?.prefabPath || this.resolveAssetName(userData));
        const config = resolvedUIID ? this._registry[resolvedUIID] : undefined;
        const ctrl = config?.ctrlFactory?.(handle, uiGroup, userData) ?? new GodotUICtrl(handle);
        if (typeof ctrl.setCreateContext === "function") {
            ctrl.setCreateContext(context);
        }
        handle.reparent?.(uiGroup.groupHelper.hostRoot ?? null);
        return ctrl;
    }
    releaseUICtrl(uiCtrlAsset, uiCtrlInstance) {
        if (disposeGodotNativeNodeLike(uiCtrlInstance)) {
            return;
        }
        const handle = uiCtrlInstance;
        handle.reparent?.(null);
        handle.setVisible?.(false);
    }
    getUICtrlShowConfig(UIID) {
        const config = this._registry[UIID];
        if (!config) {
            throw new FlFrameworkException(`Missing Godot UI config mapping for UIID ${UIID}.`);
        }
        return {
            bundleName: config.bundleName,
            prefabPath: config.prefabPath,
            uiKind: config.uiKind,
            layer: config.layer,
            maskPolicy: config.maskPolicy ? { ...config.maskPolicy } : undefined,
            modalPolicy: config.modalPolicy
                ? {
                    ...config.modalPolicy,
                    affectLayers: config.modalPolicy.affectLayers ? [...config.modalPolicy.affectLayers] : undefined
                }
                : undefined,
            closePolicy: config.closePolicy ? { ...config.closePolicy } : undefined,
            runtimeFeatures: config.runtimeFeatures ? { ...config.runtimeFeatures } : undefined,
            navigationPolicy: config.navigationPolicy ? { ...config.navigationPolicy } : undefined,
            pauseCovered: config.pauseCovered
        };
    }
    /**
     * 根据 prefab 路径反查 UIID。
     * @param assetPath prefab 逻辑路径。
     * @returns 匹配到的 UIID，未命中时返回 `0`。
     */
    findUIIDByAssetPath(assetPath) {
        for (const [key, config] of Object.entries(this._registry)) {
            if (config.prefabPath === assetPath) {
                return Number(key);
            }
        }
        return 0;
    }
    /**
     * 从用户数据中解析 prefab 逻辑名。
     * @param userData 打开 UI 传入的业务参数。
     * @returns prefab 路径或资产名。
     */
    resolveAssetName(userData) {
        return userData?.prefabPath
            ?? userData?.uiCtrlAssetName
            ?? "";
    }
}

function bindGodotVirtualList(bridge, source) {
    const controller = new VirtualListController();
    controller.setDataSource(source);
    return {
        controller,
        setDataSource(nextSource) {
            controller.setDataSource(nextSource);
        },
        render(viewport) {
            const frame = controller.render(viewport);
            bridge.setVirtualList?.(frame);
            return frame;
        },
        renderFromBridge(defaultViewport) {
            return this.render({
                ...defaultViewport,
                scrollOffset: bridge.getScrollOffset?.() ?? 0,
                viewportSize: bridge.getViewportSize?.() ?? 0
            });
        }
    };
}

/**
 * Godot 默认实体实现。
 * 当项目未提供自定义 entityFactory 时，框架会回退到该实现。
 */
class GodotEntity {
    _handle;
    _entityId = 0;
    _bundleName = "";
    _entityAssetName = "";
    _entityGroup = null;
    /**
     * 创建默认 Godot 实体。
     * @param _handle 宿主实体句柄。
     * @param initialBundleName 初始资源包名称。
     */
    constructor(_handle, initialBundleName = "") {
        this._handle = _handle;
        this._bundleName = initialBundleName || "";
    }
    /**
     * 注入运行时创建上下文中的逻辑包名。
     * @param bundleName 逻辑包名。
     */
    setRuntimeBundleName(bundleName) {
        if (bundleName) {
            this._bundleName = bundleName;
        }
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
        const userBundle = userData?.bundleName;
        if (userBundle) {
            this._bundleName = userBundle;
        }
        this._handle.setVisible?.(true);
    }
    onRecycle() {
        this._handle.reparent?.(null);
        this._handle.setVisible?.(false);
    }
    onShow(userData) {
        this._handle.setVisible?.(true);
    }
    onHide(isShutdown, userData) {
        this._handle.setVisible?.(false);
        if (isShutdown) {
            this._handle.reparent?.(null);
        }
    }
    onAttached(childEntity, userData) {
        childEntity.handle.reparent?.(this._handle);
    }
    onDetached(childEntity, userData) {
        childEntity.handle.reparent?.(null);
    }
    onAttachTo(parentEntity, userData) {
        this._handle.reparent?.(parentEntity.handle);
    }
    onDetachFrom(parentEntity, userData) {
        this._handle.reparent?.(null);
    }
    onUpdate(elapseSeconds, realElapseSeconds) {
    }
}

/**
 * Godot 实体帮助器。
 * 负责实体配置查询、宿主实例化与默认父节点挂接。
 */
class GodotEntityHelper {
    _registry;
    _instantiate;
    /**
     * 创建 Godot 实体帮助器。
     * @param _registry 实体预制体注册表。
     * @param _instantiate 宿主实体实例化函数。
     */
    constructor(_registry, _instantiate = instantiateGodotNativeNode) {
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
        const resolvedBundleName = context?.bundleName ?? config?.bundleName ?? "";
        const entity = config?.entityFactory?.(handle, entityGroup, userData) ?? new GodotEntity(handle, resolvedBundleName);
        if (entity instanceof GodotEntity && resolvedBundleName) {
            entity.setRuntimeBundleName(resolvedBundleName);
        }
        const groupHelper = entityGroup.helper;
        handle.reparent?.(groupHelper.getHostRoot?.(entityGroup.name) ?? groupHelper.hostRoot ?? null);
        return entity;
    }
    releaseEntity(entityAsset, entityInstance) {
        if (disposeGodotNativeNodeLike(entityInstance)) {
            return;
        }
        const handle = entityInstance;
        handle.reparent?.(null);
        handle.setVisible?.(false);
    }
    getConfigByAssetName(assetName) {
        const config = this._registry[assetName];
        if (!config) {
            throw new FlFrameworkException(`Missing Godot entity config for ${assetName}.`);
        }
        return config;
    }
}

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
    const encoded = encodeUtf8(raw);
    if (encoded.byteOffset === 0 && encoded.byteLength === encoded.buffer.byteLength && encoded.buffer instanceof ArrayBuffer) {
        return encoded.buffer;
    }
    return encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength);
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
            payload: encodeUtf8(JSON.stringify(request.message ?? {}))
        });
    }
    /**
     * 将底层原始数据解码为标准数据包。
     * @param data 底层原始数据。
     * @returns 标准数据包。
     */
    decode(data) {
        const raw = JSON.parse(decodeUtf8(this.toUint8Array(data)));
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
        const json = decodeUtf8(packet.payload);
        if (!json) {
            return {
                errorCode: packet.errorCode ?? 0,
                errorMessage: packet.errorMessage ?? null
            };
        }
        const body = JSON.parse(json);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new FlFrameworkException("Invalid JSON network packet body.");
        }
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
            return encodeUtf8(data);
        }
        throw new FlFrameworkException(this._unsupportedPayloadMessage);
    }
}

/**
 * Godot 网络通道帮助器。
 * 负责把 Godot 项目自定义网络载荷接入框架统一的通道收发流程。
 */
class GodotNetworkChannelHelper extends BaseNetworkChannelHelper {
    codec;
    /**
     * 创建 Godot 网络通道帮助器。
     * @param codec Godot 编解码器，默认使用 JSON 版本。
     */
    constructor(codec = new GodotJsonNetworkCodec()) {
        super();
        this.codec = codec;
    }
    get binaryType() {
        return "arraybuffer";
    }
    init(channel) {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new GodotMessageReceiveHeaderHandler(this.codec));
        this._channel.registerReceiveBodyHandler(new GodotMessageReceiveBodyHandler(this.codec));
        this._channel.registerSendHandler(new GodotMessageSendHandler(this.codec));
    }
    prepareConnect() {
    }
}
/**
 * Godot JSON 网络编解码器。
 * 适合项目侧先以 JSON 包装统一消息头，再逐步替换为宿主原生协议桥接。
 */
class GodotJsonNetworkCodec extends JsonNetworkCodecBase {
    constructor() {
        super("Unsupported Godot network payload type.");
    }
    createPacket(packet) {
        return { ...packet };
    }
}
class GodotMessageReceiveHeaderHandler {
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
class GodotMessageReceiveBodyHandler {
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
class GodotMessageSendHandler {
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

/**
 * 基于项目侧 Godot hook 的键值存储后端。
 */
class GodotStorageBackend extends HookStorageBackend {
    constructor(hooks, options = {}) {
        super(hooks, { name: options.name ?? "GodotStorageBackend" });
    }
}

const MIN_GODOT_VOLUME_DB = -80;
/**
 * 将 `[0, 1]` 线性音量转换为 Godot `volume_db` 分贝值。
 * @param linear 线性音量 `[0, 1]`。
 * @returns 对应的分贝值 `[-80, 0]`。
 */
function godotLinearToDb(linear) {
    if (typeof linear !== "number" || !Number.isFinite(linear) || linear <= 0.0001) {
        return MIN_GODOT_VOLUME_DB;
    }
    if (linear >= 1) {
        return 0;
    }
    return Math.max(MIN_GODOT_VOLUME_DB, 20 * Math.log10(linear));
}
/**
 * 纯 JS 注入式 Godot 音频后端（零顶层 `import "godot"`，兼容官方 GodotJS 与自研类 GodotJS 运行时）。
 * 既支持直接传入自定义函数 `hooks`，也支持基于 `AudioStreamPlayer` 自动池化复用。
 */
class GodotAudioBackend {
    /**
     * 后端诊断名称。
     */
    name = "GodotAudioBackend";
    _hookDelegate;
    _options;
    _idlePlayers = [];
    _activeVoices = new Map();
    _createdCounter = 0;
    constructor(optionsOrHooks = {}) {
        if (isHookConfig(optionsOrHooks)) {
            this._hookDelegate = new HookAudioBackend(optionsOrHooks, { name: "GodotAudioBackend" });
            this._options = {};
        }
        else {
            this._hookDelegate = null;
            this._options = optionsOrHooks;
        }
    }
    /**
     * 当前空闲池中的 `AudioStreamPlayer` 节点数。
     * @returns 空闲播放器数量。
     */
    get idlePlayerCount() {
        return this._idlePlayers.length;
    }
    /**
     * 启动音频播放。
     * @param params 播放参数。
     * @returns 内部播放令牌。
     */
    play(params) {
        if (this._hookDelegate) {
            return this._hookDelegate.play(params);
        }
        const stream = this.resolveStream(params);
        const player = this.acquirePlayer();
        this.applyVolumeDb(player, params.volume);
        this.applyPitch(player, params.pitch);
        this.applyPaused(player, false);
        if (this._options.resolveBusName) {
            const busName = this._options.resolveBusName(params.channel);
            if (busName) {
                player.bus = busName;
            }
        }
        player.stream = stream;
        const voice = {
            playId: params.playId,
            player,
            loop: params.loop,
            startTimeSeconds: params.startTimeSeconds,
            stopped: false,
            finishedHandler: () => {
                if (voice.stopped) {
                    return;
                }
                if (voice.loop) {
                    voice.player.play?.(0);
                    return;
                }
                this.releaseVoice(voice, false);
                params.onEnded();
            }
        };
        if (player.finished?.connect) {
            const alreadyConnected = player.finished.is_connected?.(voice.finishedHandler)
                || player.finished.isConnected?.(voice.finishedHandler);
            if (!alreadyConnected) {
                player.finished.connect(voice.finishedHandler);
            }
        }
        else if (typeof player.connect === "function") {
            try {
                player.connect("finished", voice.finishedHandler);
            }
            catch {
                // Ignore if already connected or unsupported by mock player.
            }
        }
        this._activeVoices.set(params.playId, voice);
        player.play?.(params.startTimeSeconds);
        return voice;
    }
    /**
     * 停止指定音频实例并回收到播放器池。
     * @param playId 播放编号。
     * @param token 播放令牌。
     */
    stop(playId, token) {
        if (this._hookDelegate) {
            this._hookDelegate.stop(playId, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.releaseVoice(voice, true);
        }
    }
    /**
     * 暂停指定音频实例。
     * @param playId 播放编号。
     * @param token 播放令牌。
     */
    pause(playId, token) {
        if (this._hookDelegate) {
            this._hookDelegate.pause(playId, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyPaused(voice.player, true);
        }
    }
    /**
     * 恢复指定音频实例。
     * @param playId 播放编号。
     * @param token 播放令牌。
     */
    resume(playId, token) {
        if (this._hookDelegate) {
            this._hookDelegate.resume(playId, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyPaused(voice.player, false);
        }
    }
    /**
     * 更新指定音频实例音量 `[0, 1]`（自动转换为分贝 `volume_db`）。
     * @param playId 播放编号。
     * @param volume 线性音量 `[0, 1]`。
     * @param token 播放令牌。
     */
    setVolume(playId, volume, token) {
        if (this._hookDelegate) {
            this._hookDelegate.setVolume(playId, volume, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyVolumeDb(voice.player, volume);
        }
    }
    /**
     * 更新指定音频实例音高倍率。
     * @param playId 播放编号。
     * @param pitch 音高倍率。
     * @param token 播放令牌。
     */
    setPitch(playId, pitch, token) {
        if (this._hookDelegate) {
            this._hookDelegate.setPitch(playId, pitch, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            this.applyPitch(voice.player, pitch);
        }
    }
    /**
     * 跳转到指定播放进度秒数。
     * @param playId 播放编号。
     * @param timeSeconds 目标秒数。
     * @param token 播放令牌。
     */
    seek(playId, timeSeconds, token) {
        if (this._hookDelegate) {
            this._hookDelegate.seek(playId, timeSeconds, token);
            return;
        }
        const voice = this._activeVoices.get(playId);
        if (voice) {
            voice.player.seek?.(Math.max(0, timeSeconds));
        }
    }
    /**
     * 获取当前播放位置秒数。
     * @param playId 播放编号。
     * @param token 播放令牌。
     * @returns 当前播放秒数。
     */
    getPosition(playId, token) {
        if (this._hookDelegate) {
            return this._hookDelegate.getPosition(playId, token);
        }
        const voice = this._activeVoices.get(playId);
        if (!voice) {
            return 0;
        }
        if (typeof voice.player.get_playback_position === "function") {
            return voice.player.get_playback_position();
        }
        if (typeof voice.player.getPlaybackPosition === "function") {
            return voice.player.getPlaybackPosition();
        }
        return 0;
    }
    /**
     * 销毁后端并释放全部池化 `AudioStreamPlayer` 节点。
     */
    destroy() {
        if (this._hookDelegate) {
            this._hookDelegate.destroy();
            return;
        }
        for (const voice of this._activeVoices.values()) {
            this.releaseVoice(voice, true);
        }
        this._activeVoices.clear();
        while (this._idlePlayers.length > 0) {
            const player = this._idlePlayers.pop();
            this.destroyPlayerNode(player);
        }
    }
    resolveStream(params) {
        if (params.clip) {
            return params.clip;
        }
        if (this._options.resourceLoader === null) {
            throw new FlFrameworkException(`GodotAudioBackend requires preloaded clip for "${params.assetKey}" when resourceLoader is disabled.`);
        }
        const loader = resolveGodotResourceLoader(this._options.resourceLoader);
        const loaded = loader.load(params.assetKey, "AudioStream");
        if (!loaded) {
            throw new FlFrameworkException(`GodotAudioBackend failed to load AudioStream "${params.assetKey}".`);
        }
        return loaded;
    }
    acquirePlayer() {
        const reused = this._idlePlayers.pop();
        if (reused) {
            return reused;
        }
        const factory = resolveGodotAudioPlayerFactory({
            createPlayer: this._options.createPlayer,
            AudioStreamPlayer: this._options.AudioStreamPlayer
        });
        this._createdCounter += 1;
        const player = factory(`__fl_audio_${this._createdCounter}`);
        if (this._options.hostRoot) {
            if (typeof this._options.hostRoot.add_child === "function") {
                this._options.hostRoot.add_child(player);
            }
            else if (typeof this._options.hostRoot.addChild === "function") {
                this._options.hostRoot.addChild(player);
            }
        }
        return player;
    }
    releaseVoice(voice, callStop) {
        if (voice.stopped) {
            return;
        }
        voice.stopped = true;
        this._activeVoices.delete(voice.playId);
        if (voice.player.finished?.disconnect) {
            voice.player.finished.disconnect(voice.finishedHandler);
        }
        else if (typeof voice.player.disconnect === "function") {
            try {
                voice.player.disconnect("finished", voice.finishedHandler);
            }
            catch {
                // Ignore if already disconnected.
            }
        }
        if (callStop) {
            voice.player.stop?.();
        }
        this.applyPaused(voice.player, false);
        voice.player.stream = null;
        const maxIdle = Math.max(0, this._options.maxIdlePlayers ?? 16);
        if (this._idlePlayers.length < maxIdle) {
            this._idlePlayers.push(voice.player);
        }
        else {
            this.destroyPlayerNode(voice.player);
        }
    }
    destroyPlayerNode(player) {
        if (this._options.hostRoot) {
            if (typeof this._options.hostRoot.remove_child === "function") {
                this._options.hostRoot.remove_child(player);
            }
            else if (typeof this._options.hostRoot.removeChild === "function") {
                this._options.hostRoot.removeChild(player);
            }
        }
        if (typeof player.queue_free === "function") {
            player.queue_free();
        }
        else if (typeof player.queueFree === "function") {
            player.queueFree();
        }
    }
    applyVolumeDb(player, linearVolume) {
        const db = this._options.linearToDb ? this._options.linearToDb(linearVolume) : godotLinearToDb(linearVolume);
        if ("volumeDb" in player && !("volume_db" in player)) {
            player.volumeDb = db;
        }
        else {
            player.volume_db = db;
        }
    }
    applyPitch(player, pitch) {
        if ("pitchScale" in player && !("pitch_scale" in player)) {
            player.pitchScale = pitch;
        }
        else {
            player.pitch_scale = pitch;
        }
    }
    applyPaused(player, paused) {
        if ("streamPaused" in player && !("stream_paused" in player)) {
            player.streamPaused = paused;
        }
        else {
            player.stream_paused = paused;
        }
    }
}
function isHookConfig(value) {
    return typeof value.play === "function"
        && typeof value.stop === "function"
        && typeof value.setVolume === "function";
}

/**
 * Godot 适配器函数门面。
 * 汇总宿主桥接装配、UI 遮罩与顶层返回键关闭助手等可直接调用的桥接函数。
 */
const godotAdapter = {
    bindGodotFrameworkAdapters,
    bootstrapGodotFramework,
    createGodotNetworkChannel,
    configureGodotHostBindings,
    getGodotHostBindings,
    ensureGodotMaskNode,
    applyGodotMaskVisual,
    bindGodotMaskClose,
    resolveGodotUIClosePolicy,
    findTopmostResponsiveGodotUI,
    closeTopmostResponsiveGodotUI
};

export { AudioModule, ConfigurableGodotAssetBridge, DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER, DefaultGodotAssetAddressResolver, DisposableGroup, index$j as Entity, FCEventHandler, FLAsyncTask, FLAsyncTaskBase, FLAsyncTaskChain, FLAsyncTaskData, FLAsyncTaskExecuteMode, FLAsyncTaskQueue, FLFrameworkLaunch, FLFrameworkLinkedList, FLFrameworkModule, FLLogger, FLSingleton, FlFrameworkException, FsmModule, GameClock, GodotAssetHelper, GodotAssetReleaseBackend, GodotAudioBackend, GodotEntity, GodotEntityGroupHelper, GodotEntityHelper, GodotFrameworkDriver, GodotJsonNetworkCodec, GodotNativeNodeHandle, GodotNetworkChannelHelper, GodotResourceLoaderAssetBridge, GodotStorageBackend, GodotThreadLoadStatus, GodotUICtrl, GodotUICtrlHelper, GodotUIGroupHelper, GuideModule, IVariable, Identifiable, LinkedList, LinkedListNode, LogicalAssetAddressResolver, ProcedureModule, Queue, RedDotModule, ReferenceCollection, ReferencePool, ReferencePoolInfo, RuntimeDiagnosticsModule, Stack, StorageModule, TimerModule, TypeNamePair, UIDuplicateOpenPolicy, UIKind, UILayerName, UINavigationIntent, UUIDGenerator, Variable, VirtualListController, addRuntimeProfilerTraceSink, applyGodotMaskVisual, index$n as asset, index$2 as audio, bindGodotFrameworkAdapters, bindGodotMaskClose, bindGodotVirtualList, bootstrapGodotFramework, calculateVirtualListRange, closeTopmostResponsiveGodotUI, configureGodotHostBindings, createAssetCacheKey, createGodotNetworkChannel, createLogicalAddress, decodeUtf8, decodeUtf8Pure, index$7 as diagnostics, disposeGodotNativeNodeLike, encodeUtf8, encodeUtf8Pure, ensureGodotMaskNode, index$j as entity, index$p as event, findTopmostResponsiveGodotUI, index$q as fsm, getDefaultRuntimeProfilerBootstrapResolver, getGodotHostBindings, getUILayerGroupName, godotAdapter, godotLinearToDb, index$4 as guide, hasRuntimeProfilerTraceSinks, index$1 as helper, index$h as http, instantiateGodotNativeNode, isGodotNativeNodeHandle, isGodotNodeLike, index$8 as localization, index$c as net, normalizeAssetPath, normalizePackageName, index$m as objectPool, parseUILayerName, index$i as procedure, recordRuntimeProfilerTimelineEvent, index$5 as redDot, removeRuntimeProfilerResourceAttribution, removeRuntimeProfilerTraceSink, reparentGodotNode, resetUtf8NativeCodecCache, resolveBootstrappedRuntimeProfiler, resolveGodotAudioPlayerFactory, resolveGodotMaskHost, resolveGodotNode, resolveGodotResourceLoader, resolveGodotUIClosePolicy, setDefaultRuntimeProfilerBootstrapResolver, index$6 as storage, syncGodotSiblingOrderBySortDepth, index as task, taskInfra, index$3 as timer, index$l as ui, upsertRuntimeProfilerResourceAttribution, utf8ByteLength };
