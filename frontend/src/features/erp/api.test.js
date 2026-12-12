import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, productsSchema } from "./api";

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("API requests", () => {
    it("bypasses browser caching for database-backed data", async () => {
        const fetchMock = vi.fn().mockResolvedValue(
            new Response("[]", {
                status: 200,
                headers: { "Content-Type": "application/json" },
            }),
        );
        vi.stubGlobal("fetch", fetchMock);

        await apiRequest("/api/products", productsSchema);

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringMatching(/\/api\/products$/u),
            expect.objectContaining({ cache: "no-store" }),
        );
    });
});
