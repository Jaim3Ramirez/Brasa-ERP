import { useEffect, useState } from "react";
import { API_BASE_URL, getAccessToken } from "./api";
import { productImages } from "./images";

const FALLBACK_IMAGE = "/images/product-placeholder.svg";

/**
 * @typedef {{ id?: number, image_url?: string | null, image_index?: number, image?: number, name?: string }} ProductImageItem
 * @typedef {{ key: string, url: string | null, failed: boolean }} LoadedImage
 */

/** @returns {LoadedImage | null} Empty image state for React's lazy initializer. */
function emptyLoadedImage() {
    return null;
}

/**
 * @param {{ product: ProductImageItem, className: string }} props - Product and image styling.
 * @returns {import("react").ReactElement} Rendered product image.
 */
export function ProductImage({ product, className }) {
    const imagePath = product.image_url ?? null;
    const imageKey = `${product.id ?? "new"}:${imagePath ?? ""}`;
    const [loadedImage, setLoadedImage] = useState(emptyLoadedImage);
    const currentImage = loadedImage?.key === imageKey ? loadedImage : null;
    const imageIndex = product.image_index ?? product.image ?? 0;
    const defaultImage = productImages[imageIndex] ?? FALLBACK_IMAGE;
    const source = currentImage?.failed === true
        ? FALLBACK_IMAGE
        : currentImage?.url ?? defaultImage;

    useEffect(() => {
        const controller = new AbortController();
        /** @type {string | null} */
        let objectUrl = null;
        if (imagePath !== null) {
            const headers = new Headers();
            const token = getAccessToken();
            if (token !== null) {
                headers.set("Authorization", `Bearer ${token}`);
            }

            const loadImage = async () => {
                try {
                    const response = await fetch(`${API_BASE_URL}${imagePath}`, {
                        headers,
                        signal: controller.signal,
                    });
                    if (!response.ok) {
                        throw new Error("No se pudo cargar la imagen del producto.");
                    }
                    const imageBlob = await response.blob();
                    objectUrl = URL.createObjectURL(imageBlob);
                    setLoadedImage({ key: imageKey, url: objectUrl, failed: false });
                } catch {
                    if (!controller.signal.aborted) {
                        setLoadedImage({ key: imageKey, url: null, failed: true });
                    }
                }
            };

            void loadImage();
        }
        return () => {
            controller.abort();
            if (objectUrl !== null) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [imageKey, imagePath]);

    return (
        <img
            className={className}
            src={source}
            alt={product.name ?? "Imagen del producto"}
            loading="lazy"
            decoding="async"
            onError={() => {
                if (currentImage?.failed !== true) {
                    setLoadedImage({ key: imageKey, url: null, failed: true });
                }
            }}
        />
    );
}
