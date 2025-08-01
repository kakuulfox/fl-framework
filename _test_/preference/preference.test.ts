/*
 * @Author: Feeling
 * @Date: 2025-03-14 18:17:05
 * @LastEditTime: 2025-03-17 17:12:03
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\_test_\preference\preference.test.ts
 * @Description: 
 */

// import { ReferenceCollection } from "../../base/reference-pool/reference-collection";
// import { IReference } from "../../base/reference-pool/i-reference";
// import { ReferencePool } from "../../base/reference-pool/reference-pool";

// // 修改 aa 类以实现 IReference 接口
// class Aa implements IReference {
//     clear(): void {
//         console.log("Clearing reference...");
//     }

//     add(a: number, b: number) {
//         return a + b;
//     }
// }

// class Ab {

// }

// 使用示例 
// const pool = new ReferenceCollection(Aa);

// describe('ReferenceCollection', () => {
//     const b = pool.acquire(Aa); // 正确获取实例
//     b.clear(); // 调用 clear 方法
//     test('测试', () => {
//         expect(b.add(1, 2)).toBe(3);
//     })
//     test('测试 pool', () => {
//         expect(pool.referenceType).toBe(Aa);
//     })
//     const ab = pool.acquire();
//     test('测试 pool', () => {
//         expect(ab instanceof Aa).toBe(true);
//     })
//     // test('测试 pool 获取', () => {
//     //     expect(pool.size).toBe(0);
//     //     pool.release(b); // 释放实例
//     // });
//     // pool.release(b); // 释放实例
//     // pool.release(ab); // 释放实例
//     // pool.release(b); // 释放实例 error 重复释放
//     // test('测试 pool 释放', () => {
//     //     expect(pool.size).toBe(2);
//     // });
//     pool.add(10);
//     // test('测试 pool add', () => {
//     //     expect(pool.size).toBe(10);
//     // });

//     pool.remove(5);
//     test('测试 pool 移除', () => {
//         expect(pool.size).toBe(5);
//     });
    
// });

// describe('ReferenceCollection pool', () => {
//     let pool = RefrencePool.getReferenceCollection(Aa);
//     const b = pool.acquire(Aa); // 正确获取实例
//     b.clear(); // 调用 clear 方法
//     test('测试', () => {
//         expect(b.add(1, 2)).toBe(3);
//     })
//     test('测试 pool', () => {
//         expect(pool.referenceType).toBe(Aa);
//     })
//     const ab = pool.acquire();
//     test('测试 pool', () => {
//         expect(ab instanceof Aa).toBe(true);
//     })
//     // test('测试 pool 获取', () => {
//     //     expect(pool.size).toBe(0);
//     //     pool.release(b); // 释放实例
//     // });
//     // pool.release(b); // 释放实例
//     // pool.release(ab); // 释放实例
//     // pool.release(b); // 释放实例 error 重复释放
//     // test('测试 pool 释放', () => {
//     //     expect(pool.size).toBe(2);
//     // });
//     pool.add(10);
//     // test('测试 pool add', () => {
//     //     expect(pool.size).toBe(10);
//     // });

//     pool.remove(5);
//     test('测试 pool 移除', () => {
//         expect(pool.size).toBe(5);
//     });
    
// });














