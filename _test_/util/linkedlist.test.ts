/*
 * @Author: Feeling
 * @Date: 2025-03-18 18:28:34
 * @LastEditTime: 2025-03-19 23:49:54
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\_test_\util\linkedlist.test.ts
 * @Description: 
 */

import { LinkedList } from "../../src/util/linked-list";

export function testLinkedList() {
    // 使用示例
    const list = new LinkedList<number>();
    const node1 = list.addLast(1);
    const node2 = list.addFirst(0);      // 0 -> 1
    const node3 = list.addAfter(node2, 2);  // 0 -> 2 -> 1
    const node4 = list.addBefore(node1, 3); // 0 -> 2 -> 3 -> 1

    console.log([...list]); // [0, 2, 3, 1]

    list.remove(node3);
    console.log([...list]); // [0, 3, 1]

    console.log(list.count); // 3
    console.log(list.first?.value); // 0
    console.log(list.last?.value); // 1
    for (const element of list) {
        console.log("element", element);
    }

    // 使用 forEach 遍历
    list.forEach((value, node) => {
        console.log(`Value: ${value}, Next: ${node.next?.value ?? 'null'}`);
    });

}
