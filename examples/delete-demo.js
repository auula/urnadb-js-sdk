import assert from "node:assert/strict";

import UrnaDB, { Document, Variant } from "urnadb-js-sdk";

const host = process.env.URNADB_HOST || "127.0.0.1";
const port = Number(process.env.URNADB_PORT || "2668");
const token = process.env.URNADB_TOKEN || "local-dev-token-1234";
const baseUrl = `http://${host}:${port}`;

const nativeFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = (url, init = {}) =>
    nativeFetch(url, {
        ...init,
        signal: init.signal || AbortSignal.timeout(5000)
    });

const suffix = Date.now().toString(36);
const tableName = `demo_users_${suffix}`;
const documentName = `demo.profile.${suffix}`;
const variantName = `demo.views.${suffix}`;

const db = UrnaDB.OpenConnection({
    host,
    port,
    token
});

const results = [];

async function step(label, fn) {
    try {
        const detail = await fn();
        console.log(`PASS ${label}${detail ? `: ${detail}` : ""}`);
        results.push(true);
    } catch (error) {
        console.error(`FAIL ${label}: ${error.message}`);
        results.push(false);
    }
}

function authHeaders() {
    return {
        "Content-Type": "application/json",
        "Auth-Token": token
    };
}

async function getStatus(path) {
    const response = await fetch(`${baseUrl}${path}`, {
        method: "GET",
        headers: authHeaders()
    });

    await response.json();

    return {
        ok: response.ok,
        status: response.status
    };
}

await step("create table", async () => {
    const result = await db.createTable(tableName);
    assert.equal(result.status, "success");
    return tableName;
});

await step("save document", async () => {
    const saved = await db.save(
        Document.from(documentName, {
            name: "Delete Demo",
            email: "delete-demo@example.com"
        })
    );

    assert.equal(saved[0].status, "success");
    return documentName;
});

await step("save variant", async () => {
    const saved = await db.save(Variant.of(variantName, 100));

    assert.equal(saved[0].status, "success");
    return variantName;
});

await step("delete document", async () => {
    const document = await db.documents(documentName);
    const result = await document.delete();

    assert.equal(result.status, "success");
    return result.message;
});

await step("delete variant", async () => {
    const variant = await db.variants(variantName);
    const result = await variant.delete();

    assert.equal(result.status, "success");
    return result.message;
});

await step("delete table", async () => {
    const result = await db.deleteTable(tableName);

    assert.equal(result.status, "success");
    return result.message;
});

await step("verify document gone", async () => {
    const { ok, status } = await getStatus(
        `/records/${encodeURIComponent(documentName)}`
    );

    assert.equal(ok, false, "document should not exist after delete");
    return `GET /records returned HTTP ${status}`;
});

await step("verify variant gone", async () => {
    const { ok, status } = await getStatus(
        `/variants/${encodeURIComponent(variantName)}`
    );

    assert.equal(ok, false, "variant should not exist after delete");
    return `GET /variants returned HTTP ${status}`;
});

await step("verify table gone", async () => {
    const { ok, status } = await getStatus(
        `/tables/${encodeURIComponent(tableName)}`
    );

    assert.equal(ok, false, "table should not exist after delete");
    return `GET /tables returned HTTP ${status}`;
});

const failed = results.filter(ok => !ok).length;

console.log(
    `\n${results.length - failed}/${results.length} steps passed`
);

if (failed > 0) {
    process.exitCode = 1;
}
