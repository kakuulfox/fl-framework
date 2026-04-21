export class TemplateBusinessFlowState {
    private static _loginFlowRequested = false;
    private static _lobbyFlowRequested = false;

    public static requestLoginFlow(): void {
        this._loginFlowRequested = true;
    }

    public static consumeLoginFlowRequest(): boolean {
        const requested = this._loginFlowRequested;
        this._loginFlowRequested = false;
        return requested;
    }

    public static requestLobbyFlow(): void {
        this._lobbyFlowRequested = true;
    }

    public static consumeLobbyFlowRequest(): boolean {
        const requested = this._lobbyFlowRequested;
        this._lobbyFlowRequested = false;
        return requested;
    }
}
