import { HttpRoute } from ".";
import { HttpRequest, HttpResponse } from "./http";

export function createRouter(routes: HttpRoute[], basePath: string): Router {
    const node = createTrieNode();

    for (const route of routes) {
        addRoute(node, route);
    }

    printRoute(node, "");

    const router = {
        routes: routes,
        node: node,

        handleRequest(request: Request) {
            alert(`Handling request for URL: ${request.Url}`);
            const relativeUrl = request.UrlPath.substr(basePath.length);
            alert(`Relative URL: ${relativeUrl}`);

            const foundRoute = matchRoute(node, relativeUrl, request.Method);
            if (foundRoute === undefined) {
                request.RespContentType = "text/plain";
                request.SetRespStatus(404, "Not Found");
                request.RespStream.WriteStr(`Route not found`);
                return;
            }
            if (foundRoute === null) {
                request.RespContentType = "text/plain";
                request.SetRespStatus(405, "Method Not Allowed");
                request.RespStream.WriteStr(`Method not allowed`);
                return;
            }

            const httpRequest = composeHttpRequest(foundRoute.route, request, foundRoute.params);
            const httpResponse = createHttpResponse(request);

            foundRoute.route.handler(httpRequest, httpResponse);
        }
    }

    return router;
}

export type Router = {
    routes: HttpRoute[];
    handleRequest(request: Request): void;
}

type TrieNode = {
    children: Record<string, TrieNode>;
    paramName: string | null;
    [method: string]: any;
}

type FoundRoute = {
    route: HttpRoute;
    params: Record<string, string>;
}

function createTrieNode(): TrieNode {
    return {
        children: {},
        paramName: null
    }
}

function addRoute(rootNode: TrieNode, route: HttpRoute): void {
    let pattern = route.urlPattern;
    if (StrBegins(pattern, "/")) {
        pattern = pattern.substr(1);
    }
    if (StrEnds(pattern, "/")) {
        pattern = pattern.substr(0, StrCharCount(pattern) - 1);
    }

    const parts = pattern.split("/");

    let currentNode = rootNode

    for (const part of parts) {
        const isParam = StrBegins(part, ':');
        const key = isParam ? ':param' : part;

        if (!currentNode.children.HasProperty(key)) {
            currentNode.children.SetProperty(key, createTrieNode());
            if (isParam) {
                currentNode.children.GetProperty(key).paramName = StrCharRangePos(part, 1, StrCharCount(part));
            }
        }
        currentNode = currentNode.children.GetProperty(key);
    }

    if (currentNode.HasProperty(route.method)) {
        throw new Error("Duplicate route");
    }

    currentNode.SetProperty(route.method, route);
}

function matchRoute(rootNode: TrieNode, url: string, httpMethod: string): FoundRoute | null | undefined {
    // url = std.lib.str.trim(url, "/");
    if (StrBegins(url, "/")) {
        url = url.substr(1);
    }
    if (StrEnds(url, "/")) {
        url = url.substr(0, StrCharCount(url) - 1);
    }

    const parts = url.split("/");

    let currentNode = rootNode;
    const params: Record<string, string> = {};

    for (const part of parts) {
        if (currentNode.children.HasProperty(part)) {
            currentNode = currentNode.children.GetProperty(part);
        } else if (currentNode.children.HasProperty(':param')) {
            currentNode = currentNode.children.GetProperty(':param');
            params.SetProperty(currentNode.paramName!, part);
        } else {
            return undefined; // 404
        }
    }

    if (currentNode.HasProperty(httpMethod)) {
        return {
            route: (currentNode.GetProperty(httpMethod)),
            params: params
        };
    } else {
        return null; // 405
    }
}

function composeHttpRequest(route: HttpRoute, req: Request, params: Record<string, string>): HttpRequest {
    return {
        url: req.Url,
        method: req.Method,
        body: req.Body,
        headers: req.Header as Record<string, string>,
        queryParams: req.Query as Record<string, string>,
        pathParams: params
    }
}

function createHttpResponse(req: Request): HttpResponse {
    return {
        send(body: string, statusCode: number): void {
            req.RespContentType = "text/plain";
            req.SetRespStatus(statusCode, "");
            req.RespStream.WriteStr(body);
        }
    }
}

function printRoute(node: TrieNode, indent: string): void {
    for (const key in node) {
        if (key === "children" || key === "paramName") {
            continue;
        }
        alert(`${indent}${key} (method)`);
    }

    for (const key in node.children) {
        const child = node.children.GetProperty(key);
        alert(`${indent}${key} ${child.paramName ? `(param: ${child.paramName})` : ''}`);
        printRoute(child, indent + "  ");
    }
}