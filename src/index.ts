import { HttpRequest, HttpResponse } from "./http";
import { createRouter } from "./routes";

export type HttpRoute = {
    method: string;
    urlPattern: string;
    handler: HttpRouteHandler;
}

export type HttpRouteHandler = (req: HttpRequest, res: HttpResponse) => void;

export type HttpAppOptionsInternal = {
    useWebRules: boolean;
}

export type HttpAppOptions = Partial<HttpAppOptionsInternal>;

export function createApp(basePath: string, options?: HttpAppOptions): App {
    let useWebRules = true;
    if (options !== undefined && options.useWebRules === undefined) {
        useWebRules = options.useWebRules!;
    }

    const appOptions: HttpAppOptionsInternal = {
        useWebRules: useWebRules,
    };

    const app: AppPrivate = {
        registered: false,
        routes: [],
        appOptions: appOptions,

        get(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "GET", urlPattern: urlPattern, handler });
        },
        head(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "HEAD", urlPattern: urlPattern, handler });
        },
        post(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "POST", urlPattern: urlPattern, handler });
        },
        put(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "PUT", urlPattern: urlPattern, handler });
        },
        delete(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "DELETE", urlPattern: urlPattern, handler });
        },
        connect(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "CONNECT", urlPattern: urlPattern, handler });
        },
        options(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "OPTIONS", urlPattern: urlPattern, handler });
        },
        trace(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "TRACE", urlPattern: urlPattern, handler });
        },
        patch(urlPattern: string, handler: HttpRouteHandler) {
            this.routes.push({ method: "PATCH", urlPattern: urlPattern, handler });
        },

        register() {
            if (this.registered) {
                throw new Error("App is already registered");
            }

            const httpKey = Md5Hex(basePath);
            
            const router = createRouter(this.routes, basePath);
            globalCache.set(httpKey, router);

            if (this.appOptions.useWebRules) {
                const webHandler = obtainWebRuleHandlerPage(httpKey)

                const webRule = ArrayOptFirstElem(tools.xquery<WebRuleDocumentTopElem>(`for $elem in web_rules where $elem/code = "$http-handler-${httpKey}" return $elem`));

                if (webRule === undefined) {
                    const webRuleDoc = tools.new_doc_by_name<WebRuleDocument>("web_rule");
                    webRuleDoc.BindToDb();

                    webRuleDoc.TopElem.code.Value = "$http-handler-" + httpKey;
                    webRuleDoc.TopElem.comment.Value = "Auto-generated web rule for " + basePath;
                    webRuleDoc.TopElem.url.Value = basePath + "/*";
                    webRuleDoc.TopElem.is_enabled.Value = true;
                    webRuleDoc.TopElem.redirect_url.Value = webHandler;
                    webRuleDoc.TopElem.redirect_type.Value = 0;

                    webRuleDoc.Save();
                }
            } else {
                const webHandler = obtainWebUrlHandlerLib(httpKey)
                RegisterWebUrlHandler(basePath, webHandler, "handleRequest");
            }

            this.registered = true;
        }
    };

    return app;
}

function obtainWebRuleHandlerPage(httpKey: string): string {
    const redirectUrl = `/.runtime/http-handler/web-handler-page-${httpKey}.html`;
    const pageUrl = `x-local://wt/web${redirectUrl}`;

    const content = `<%
    var router = bt.polyfill.cache.get("${httpKey}");

    if (router === undefined) {
        Request.RespContentType = "text/plain";
        Request.SetRespStatus(404, "Not Found");
        Request.RespStream.WriteStr('Route not found');
    }

    var method = bt.polyfill.semantic.getProperty(router, "handleRequest");
    bt.polyfill.semantic.callFunction(method, [Request]);
%>`;
    PutUrlText(pageUrl, content);

    return redirectUrl;
}

function obtainWebUrlHandlerLib(httpKey: string): XmlDocument {
    const key = "http-handler-lib-" + httpKey;

    const content = `
function handleRequest(request) {
    var router = bt.polyfill.cache.get("${httpKey}");

    if (router === undefined) {
        Request.RespContentType = "text/plain";
        Request.SetRespStatus(404, "Not Found");
        Request.RespStream.WriteStr('Route not found');
    }

    var method = bt.polyfill.semantic.getProperty(router, "handleRequest");
    bt.polyfill.semantic.callFunction(method, [request]);
}
`;

    const tempPath = FilePath(AppDirectoryPath(), "temp-http-handler");
    ObtainDirectory(tempPath);

    const libPath = FilePath(tempPath, `${key}.js`);
    PutFileText(libPath, content);

    const lib = OpenCodeLib(libPath);
    return lib as unknown as XmlDocument;
}

type AppPrivate = App & {
    registered: boolean;
    routes: HttpRoute[];
    appOptions: HttpAppOptionsInternal;
};

export type App = {
    get(url: string, handler: HttpRouteHandler): void;
    head(url: string, handler: HttpRouteHandler): void;
    post(url: string, handler: HttpRouteHandler): void;
    put(url: string, handler: HttpRouteHandler): void;
    delete(url: string, handler: HttpRouteHandler): void;
    connect(url: string, handler: HttpRouteHandler): void;
    options(url: string, handler: HttpRouteHandler): void;
    trace(url: string, handler: HttpRouteHandler): void;
    patch(url: string, handler: HttpRouteHandler): void;

    register(): void;
};



// const app = createApp("/beeline-360/api");

// app.get("/hello", (req, res) => {
//     const name = req.query["name"];
//     res.send(`Hello, ${name}!`, 200);
// });

// app.register();