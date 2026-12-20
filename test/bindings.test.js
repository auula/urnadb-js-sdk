import test from "node:test";
import assert from "node:assert/strict";

import UrnaDB, { Document, Table, Variant } from "urnadb-js-sdk";


test("should not bind directly constructed values with public options", async () => {
    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const variant = new Variant("page.views", 100, db.options);
    const document = new Document("user.profile", {}, db.options);
    const table = new Table("users", db.options);

    await assert.rejects(variant.incr(5), {
        message: "Cannot incr without server options"
    });
    await assert.rejects(document.query("email"), {
        message: "Cannot query without server options"
    });
    await assert.rejects(table.query(() => assert.fail("callback should not run")), {
        message: "Table operations are only available through db.tables()"
    });
});


test("should bind values returned by the client", async t => {
    const original = globalThis.fetch;

    t.after(() => {
        globalThis.fetch = original;
    });

    globalThis.fetch = async (url, options = {}) => {
        const method = options.method || "GET";

        if (url.endsWith("/variants/page.views") && method === "GET") {
            return response({ data: { variant: 100 } });
        }

        if (url.endsWith("/variants/page.views") && method === "POST") {
            return response({ data: { variant: 105 } });
        }

        if (url.endsWith("/records/user.profile") && method === "GET") {
            return response({ data: { email: "ding_ms@outlook.com" } });
        }

        if (url.endsWith("/records/user.profile") && method === "POST") {
            return response({ data: ["ding_ms@outlook.com"] });
        }

        if (url.endsWith("/tables/users/query") && method === "POST") {
            return response({ data: [{ name: "Leon Ding" }] });
        }

        if (url.endsWith("/txns") && method === "POST") {
            return response({ status: "success" });
        }

        throw new Error(`Unexpected request: ${method} ${url}`);
    };

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const variant = await db.variants("page.views");
    const document = await db.documents("user.profile");
    const table = db.tables("users");
    const transactions = db.tables();

    assert.equal(await variant.incr(5), 105);
    assert.deepStrictEqual(
        await document.query("email"),
        { data: ["ding_ms@outlook.com"] }
    );
    assert.deepStrictEqual(
        await table.query(where => where.eq("name", "Leon Ding")),
        { data: [{ name: "Leon Ding" }] }
    );
    assert.deepStrictEqual(
        await transactions.transaction(txns => {
            txns.put("users", rows => rows.set("name", "Leon Ding"));
        }),
        { status: "success" }
    );
});


test("deleteTable should send DELETE /tables/users and return parsed body", async t => {
    const original = globalThis.fetch;

    t.after(() => {
        globalThis.fetch = original;
    });

    let request;

    globalThis.fetch = async (url, options = {}) => {
        request = { url, options };

        return response({
            status: "success",
            message: "table deleted successfully"
        });
    };

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const result = await db.deleteTable("users");

    assert.equal(request.url, "http://127.0.0.1:2668/tables/users");
    assert.equal(request.options.method, "DELETE");
    assert.deepStrictEqual(request.options.headers, {
        "Content-Type": "application/json",
        "Auth-Token": "connection-secret-token"
    });
    assert.equal("body" in request.options, false);
    assert.deepStrictEqual(result, {
        status: "success",
        message: "table deleted successfully"
    });
});


test("deleteTable should throw server message on non-OK response", async t => {
    const original = globalThis.fetch;

    t.after(() => {
        globalThis.fetch = original;
    });

    globalThis.fetch = async () => failure("table delete failed");

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    await assert.rejects(db.deleteTable("users"), {
        message: "Failed to delete table users: table delete failed"
    });
});


function response(body) {
    return {
        ok: true,
        statusText: "OK",
        async json() {
            return body;
        }
    };
}


function failure(message, statusText = "Bad Request") {
    return {
        ok: false,
        statusText,
        async json() {
            return {
                status: "error",
                message
            };
        }
    };
}
