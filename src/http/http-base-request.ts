import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";

export class HttpBaseRequest<T = any> implements IReference {
    method?: HttpMethod;
    headers?: HttpRequestHeaders;
    data?: T;
    timeout?: number;
    responseType?: HttpResponseType;
    URL: string = "";

    static create(
        url: string,
        method?: HttpMethod,
        headers?: HttpRequestHeaders,
        data?: any,
        timeout?: number,
        responseType?: HttpResponseType,
    ): HttpBaseRequest {
        const result = ReferencePool.acquire(HttpBaseRequest);
        result.URL = url;
        result.method = method;
        result.headers = headers;
        result.data = data;
        result.timeout = timeout;
        result.responseType = responseType;
        return result;
    }

    clear(): void {
        this.URL = null!;
        this.method = undefined;
        this.headers = undefined;
        this.data = undefined;
        this.timeout = undefined;
        this.responseType = undefined;
    }
}
