import type { OpenClawConfig, HookMapping, CliConfig, ProxyRoutes, ProxyRouteConfig } from '../types.js';
declare const OPENCLAW_DIR: string;
declare const OPENCLAW_JSON: string;
declare const HOOKS_PROXY_PATH: string;
declare const GOGCLI_DIR: string;
declare const CLI_CONFIG_DIR: string;
export { OPENCLAW_JSON, HOOKS_PROXY_PATH, OPENCLAW_DIR, GOGCLI_DIR, CLI_CONFIG_DIR };
export declare function readOpenClawConfig(): Promise<OpenClawConfig | null>;
export declare function writeOpenClawConfig(config: OpenClawConfig): Promise<void>;
export declare function getHookToken(): Promise<string | null>;
export declare function getGatewayPort(): Promise<number>;
export declare function getHooksProxyPort(): Promise<number>;
/**
 * Add a hook mapping to openclaw.json hooks.mappings array.
 * Replaces existing mapping with same path match if present.
 */
export declare function addHookMapping(mapping: HookMapping): Promise<void>;
/**
 * Set the gmail section in openclaw.json hooks.gmail.
 */
export declare function setGmailConfig(gmailConfig: {
    account?: string;
}): Promise<void>;
export declare function readCliConfig(): Promise<CliConfig>;
export declare function writeCliConfig(config: CliConfig): Promise<void>;
export declare function getCliConfigValue(key: string): Promise<unknown>;
export declare function setCliConfigValue(key: string, value: unknown): Promise<void>;
/**
 * Read current ROUTES from hooks-proxy.mjs using regex extraction.
 * Returns the routes object or an empty object.
 */
export declare function readProxyRoutes(): Promise<ProxyRoutes>;
/**
 * Save routes to CLI config and regenerate hooks-proxy.mjs.
 */
export declare function writeProxyRoutes(routes: ProxyRoutes): Promise<void>;
/**
 * Add or update a route in the hooks proxy.
 */
export declare function addProxyRoute(path: string, config: ProxyRouteConfig): Promise<void>;
/**
 * Regenerate hooks-proxy.mjs from routes.
 */
export declare function regenerateHooksProxy(routes: ProxyRoutes): Promise<void>;
export declare function generateToken(bytes?: number): string;
export declare function fileExists(path: string): Promise<boolean>;
//# sourceMappingURL=config.d.ts.map