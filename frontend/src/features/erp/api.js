import { z } from "zod";

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000").replace(/\/+$/u, "");
const ACCESS_TOKEN_KEY = "brasa_access_token";
const API_TIMEOUT_MS = 15_000;

export const authUserSchema = z.object({
    id: z.uuid(),
    email: z.email(),
    display_name: z.string(),
});
export const noContentSchema = z.null();
export const messageResponseSchema = z.object({ message: z.string() });
const authResponseSchema = z.object({
    access_token: z.string(),
    user: authUserSchema,
});
const apiErrorSchema = z.object({
    detail: z.union([
        z.string(),
        z.array(z.object({ msg: z.string() })),
    ]),
});
export const orderItemSchema = z.object({
    productId: z.number(),
    name: z.string(),
    quantity: z.number().int().positive(),
    price: z.coerce.number().nonnegative(),
    note: z.string(),
});
export const orderSchema = z.object({
    id: z.number(),
    items: z.array(orderItemSchema),
    table: z.string(),
    waiter: z.string(),
    status: z.enum(["Pendiente", "Preparando", "Lista", "Entregada", "Cancelada"]),
    created_at: z.string(),
    paid: z.boolean(),
});
export const ordersSchema = z.array(orderSchema);
export const createdOrderSchema = z.object({ id: z.number() });
export const productSchema = z.object({
    id: z.number(),
    name: z.string(),
    category: z.string(),
    price: z.coerce.number(),
    stock: z.number(),
    min_stock: z.number(),
    image_index: z.number(),
    image_url: z.string().nullable(),
    is_active: z.boolean(),
    created_at: z.string(),
    updated_at: z.string(),
});
export const productsSchema = z.array(productSchema);
export const dashboardSummarySchema = z.object({
    orders_today: z.number().int().nonnegative(),
    active_orders: z.number().int().nonnegative(),
    delivered_orders_today: z.number().int().nonnegative(),
    paid_orders_today: z.number().int().nonnegative(),
    paid_sales_today: z.coerce.number().nonnegative(),
    average_ticket_today: z.coerce.number().nonnegative(),
    active_products: z.number().int().nonnegative(),
    low_stock_count: z.number().int().nonnegative(),
    hourly_activity: z.array(z.object({
        hour: z.string(),
        sales: z.coerce.number().nonnegative(),
        orders: z.number().int().nonnegative(),
    })),
    low_stock_products: z.array(z.object({
        id: z.number().int().positive(),
        name: z.string(),
        stock: z.number().int().nonnegative(),
        min_stock: z.number().int().nonnegative(),
    })),
    top_products: z.array(z.object({
        product_id: z.number().int().positive(),
        name: z.string(),
        quantity: z.number().int().positive(),
        revenue: z.coerce.number().nonnegative(),
    })),
});
export const clientSchema = z.object({
    id: z.number(),
    full_name: z.string(),
    email: z.email().nullable(),
    phone: z.string().nullable(),
    notes: z.string().nullable(),
    created_at: z.string(),
    updated_at: z.string(),
});
export const clientsSchema = z.array(clientSchema);

/** @returns {string | null} Access token stored by the browser. */
export function getAccessToken() {
    if (typeof window === "undefined") {
        return null;
    }
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function saveAccessToken(token) {
    if (typeof window !== "undefined") {
        window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    }
}

export function clearAccessToken() {
    if (typeof window !== "undefined") {
        window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
}

/**
 * @param {string} responseText - Raw JSON response.
 * @returns {unknown} Parsed untrusted JSON data.
 */
function parseJson(responseText) {
    return JSON.parse(responseText);
}

/**
 * @template {z.ZodType} T
 * @param {string} responseText - Raw JSON response.
 * @param {T} schema - Schema used to validate the response.
 * @returns {z.infer<T>} Validated response data.
 */
function parseResponse(responseText, schema) {
    try {
        return schema.parse(parseJson(responseText));
    } catch (error) {
        if (error instanceof SyntaxError) {
            throw new TypeError("El backend devolvió una respuesta inválida.", { cause: error });
        }
        throw error;
    }
}

/**
 * @template {z.ZodType} T
 * @param {string} path - API endpoint path.
 * @param {T} schema - Schema used to validate the response.
 * @param {RequestInit & { multipart?: boolean }} [options] - Fetch request options.
 * @returns {Promise<z.infer<T>>} Validated response data.
 */
export async function apiRequest(path, schema, options = {}) {
    const { multipart = false, ...requestOptions } = options;
    const headers = new Headers(requestOptions.headers);
    const token = getAccessToken();
    const timeoutSignal = AbortSignal.timeout(API_TIMEOUT_MS);
    const signal = requestOptions.signal === undefined
        ? timeoutSignal
        : AbortSignal.any([requestOptions.signal, timeoutSignal]);
    if (token !== null) {
        headers.set("Authorization", `Bearer ${token}`);
    }
    if (requestOptions.body !== undefined && !multipart) {
        headers.set("Content-Type", "application/json");
    }

    try {
        const response = await fetch(`${API_BASE_URL}${path}`, {
            ...requestOptions,
            headers,
            signal,
            cache: "no-store",
        });
        const responseText = await response.text();
        if (response.status === 401 && token !== null) {
            clearAccessToken();
        }
        if (!response.ok) {
            const errorResponse = responseText.length === 0
                ? apiErrorSchema.parse({ detail: `La solicitud al backend falló (${response.status}).` })
                : parseResponse(responseText, apiErrorSchema);
            const detail = errorResponse.detail;
            const message = Array.isArray(detail)
                ? detail[0]?.msg ?? `La solicitud al backend falló (${response.status}).`
                : detail;
            throw new Error(message);
        }
        return responseText.length === 0 ? schema.parse(null) : parseResponse(responseText, schema);
    } catch (error) {
        if (timeoutSignal.aborted && requestOptions.signal?.aborted !== true) {
            throw new Error("La API tardó demasiado. Comprueba que el backend y PostgreSQL estén activos.", { cause: error });
        }
        throw error;
    }
}

/**
 * @param {number} productId - Product that receives the image.
 * @param {File} file - Image file selected by the user.
 * @returns {Promise<z.infer<typeof productSchema>>} Updated product data.
 */
export function uploadProductImage(productId, file) {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest(`/api/products/${productId}/image`, productSchema, {
        method: "PUT",
        body: formData,
        multipart: true,
    });
}

export async function authenticate(path, credentials) {
    const result = await apiRequest(path, authResponseSchema, {
        method: "POST",
        body: JSON.stringify(credentials),
    });
    saveAccessToken(result.access_token);
    return result.user;
}
