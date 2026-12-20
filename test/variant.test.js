import test from "node:test";
import assert from "node:assert/strict";

import UrnaDB, { Variant } from "urnadb-js-sdk";


test("should create variant with static factory", () => {
    const str = Variant.of("name", "string");
    assert.equal(str.name, "name");
    assert.equal(str.build(), "string");
});


test("should handle number variant", () => {
    const num = Variant.of("num", 1024);
    assert.equal(num.name, "num");
    assert.equal(num.build(), 1024);
});


test("should handle boolean variant", () => {
    const bool = new Variant("bool", true);
    assert.equal(bool.name, "bool");
    assert.equal(bool.build(), true);
});


test("should handle object variant", () => {
    const obj = new Variant("user", {
        full_name: "Leon Ding",
        email: "ding_ms@outlook.com",
        age: 26,
    });

    assert.equal(obj.name, "user");
    assert.deepStrictEqual(
        obj.build(),
        {
            full_name: "Leon Ding",
            email: "ding_ms@outlook.com",
            age: 26,
        }
    );
});


test("should handle variant with variant property", () => {
    const variant = new Variant("test", {
        variant: "inner value"
    });
    assert.equal(variant.build(), "inner value");
});


test("should handle null value", () => {
    const variant = new Variant("empty", null);
    assert.equal(variant.name, "empty");
    assert.equal(variant.build(), null);
});


test("bound variant delete should send DELETE /variants/page.views and return parsed body", async t => {
    const original = globalThis.fetch;

    t.after(() => {
        globalThis.fetch = original;
    });

    let deleteRequest;

    globalThis.fetch = async (url, options = {}) => {
        const method = options.method || "GET";

        if (method === "GET") {
            return response({
                data: {
                    variant: 100
                }
            });
        }

        if (method === "DELETE") {
            deleteRequest = { url, options };

            return response({
                status: "success",
                message: "variant deleted successfully"
            });
        }

        throw new Error(`Unexpected request: ${method} ${url}`);
    };

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const variant = await db.variants("page.views");
    const result = await variant.delete();

    assert.equal(deleteRequest.url, "http://127.0.0.1:2668/variants/page.views");
    assert.equal(deleteRequest.options.method, "DELETE");
    assert.deepStrictEqual(deleteRequest.options.headers, {
        "Content-Type": "application/json",
        "Auth-Token": "connection-secret-token"
    });
    assert.equal("body" in deleteRequest.options, false);
    assert.deepStrictEqual(result, {
        status: "success",
        message: "variant deleted successfully"
    });
});


test("unbound variant delete should reject", async () => {
    await assert.rejects(Variant.of("page.views", 1).delete(), {
        message: "Cannot delete without server options"
    });
});


test("bound variant delete should throw server message on non-OK response", async t => {
    const original = globalThis.fetch;

    t.after(() => {
        globalThis.fetch = original;
    });

    globalThis.fetch = async (url, options = {}) => {
        if ((options.method || "GET") === "GET") {
            return response({
                data: {
                    variant: 100
                }
            });
        }

        return failure("variant not found", "Not Found");
    };

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const variant = await db.variants("page.views");

    await assert.rejects(variant.delete(), {
        message: "Failed to delete variant page.views: variant not found"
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
