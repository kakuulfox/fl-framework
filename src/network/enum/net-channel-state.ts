/*
 * @Author: Codex
 * @Date: 2026-03-25 09:15:00
 * @LastEditTime: 2026-03-25 09:15:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\enum\net-channel-state.ts
 * @Description: 网络通道状态定义。
 */
export enum NetChannelState {
    /**
     * 通道未连接或已断开。
     */
    Disconnected = 0,
    /**
     * 通道正在建立连接。
     */
    Connecting,
    /**
     * 通道已建立连接。
     */
    Connected,
    /**
     * 通道正在主动关闭。
     */
    Closing,
    /**
     * 通道已被销毁。
     */
    Destroyed
}
