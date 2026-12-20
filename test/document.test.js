import test from "node:test";
import assert from "node:assert/strict";

import UrnaDB, { Document } from "urnadb-js-sdk";


test("should create document with static factory", () => {
    const document = Document.from("userinfo", {
        name: "Leon Ding",
        age: 26
    });

    assert.equal(document.name, "userinfo");
    assert.deepStrictEqual(document.build(), {
        name: "Leon Ding",
        age: 26
    });
});


test("should merge data", () => {
    const document = Document.from("user", {
        name: "Leon",
        age: 25
    });

    document.merge({
        age: 26,
        email: "test@example.com"
    });

    const built = document.build();
    assert.equal(built.name, "Leon");
    assert.equal(built.age, 26);
    assert.equal(built.email, "test@example.com");
});


test("should check if field exists", () => {
    const document = Document.from("userinfo", {
        name: "Leon Ding",
        age: 26,
        address: {
            city: "Shanghai",
            zipcode: 200001
        }
    });

    assert.equal(document.has("name"), true);
    assert.equal(document.has("age"), true);
    assert.equal(document.has("address.city"), true);
    assert.equal(document.has("address.zipcode"), true);
    assert.equal(document.has("address.country"), false);
    assert.equal(document.has("phone"), false);
});


test("should search field value", () => {
    const document = Document.from("userinfo", {
        name: "Leon Ding",
        age: 26,
        address: {
            city: "Shanghai",
            zipcode: 200001
        }
    });

    assert.equal(document.search("name"), "Leon Ding");
    assert.equal(document.search("age"), 26);
    assert.equal(document.search("address.city"), "Shanghai");
    assert.equal(document.search("address.zipcode"), 200001);
    assert.equal(document.search("nonexistent"), undefined);
});


test("bound document delete should send DELETE /records/apples and return parsed body", async t => {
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
                    color: "red"
                }
            });
        }

        if (method === "DELETE") {
            deleteRequest = { url, options };

            return response({
                status: "success",
                message: "record deleted successfully"
            });
        }

        throw new Error(`Unexpected request: ${method} ${url}`);
    };

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const document = await db.documents("apples");
    const result = await document.delete();

    assert.equal(deleteRequest.url, "http://127.0.0.1:2668/records/apples");
    assert.equal(deleteRequest.options.method, "DELETE");
    assert.deepStrictEqual(deleteRequest.options.headers, {
        "Content-Type": "application/json",
        "Auth-Token": "connection-secret-token"
    });
    assert.equal("body" in deleteRequest.options, false);
    assert.deepStrictEqual(result, {
        status: "success",
        message: "record deleted successfully"
    });
});


test("unbound document delete should reject", async () => {
    await assert.rejects(Document.from("apples", {}).delete(), {
        message: "Cannot delete without server options"
    });
});


test("bound document delete should throw server message on non-OK response", async t => {
    const original = globalThis.fetch;

    t.after(() => {
        globalThis.fetch = original;
    });

    globalThis.fetch = async (url, options = {}) => {
        if ((options.method || "GET") === "GET") {
            return response({
                data: {
                    color: "red"
                }
            });
        }

        return failure("record not found", "Not Found");
    };

    const db = UrnaDB.OpenConnection({
        host: "127.0.0.1",
        port: 2668,
        token: "connection-secret-token"
    });

    const document = await db.documents("apples");

    await assert.rejects(document.delete(), {
        message: "Failed to delete document apples: record not found"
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