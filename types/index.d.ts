import { Claim } from "./claim.js";
import { ServerInfo } from "./status.js";
import { Document } from "./document.js";
import { Variant } from "./variant.js";
import { Table } from "./table.js";

export { Claim, ServerInfo, Document, Variant, Table };

export interface ServerOptionsInit {
    host: string;
    port?: number;
    token: string;
    protocol?: "http" | "https";
}

export class ServerOptions {
    constructor(options: ServerOptionsInit);

    readonly host: string;
    readonly port: number;
    readonly token: string;
    readonly protocol: string;

    baseUrl(): string;

    static builder(): ServerOptionsBuilder;
}


export class ServerOptionsBuilder {
    host(value: string): this;
    port(value: number): this;
    token(value: string): this;
    protocol(value: "http" | "https"): this;
    build(): ServerOptions;
}


export class UrnaDB {
    constructor(host: string, port: number, token: string, protocol?: string);

    readonly host: string;
    readonly port: number;
    readonly token: string;
    readonly options: ServerOptions;

    static OpenConnection(options: ServerOptions | ServerOptionsInit): UrnaDB;

    createTable(name: string): Promise<any>;
    claims(name: string): Claim;
    tables(name?: string): Table;
    deleteTable(name: string): Promise<any>;
    variants(name: string): Promise<Variant>;
    documents(name: string): Promise<Document>;
    save(...items: Array<Variant | Document>): Promise<any>;

    /** 获取服务器系统指标监控信息 */
    serverInfo(): Promise<ServerInfo>;
}

export default UrnaDB;
