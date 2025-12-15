export type HttpRequest = {
    url: string;
    method: string;

    body: string;
    headers: Record<string, string>;
    pathParams: Record<string, string>;
    queryParams: Record<string, string>;
};

export type HttpResponse = {
    send(body: string, statusCode: number): void;
};