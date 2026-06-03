import { useState, useCallback } from "react";
async function compressImageFile(file, maxDimension, quality) {
    if (!file.type.startsWith("image/") || file.type === "image/gif")
        return file;
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const { width, height } = img;
            const ratio = Math.min(maxDimension / width, maxDimension / height, 1);
            const newW = Math.round(width * ratio);
            const newH = Math.round(height * ratio);
            if (ratio >= 1 && file.size < 300_000) {
                resolve(file);
                return;
            }
            const canvas = document.createElement("canvas");
            canvas.width = newW;
            canvas.height = newH;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                resolve(file);
                return;
            }
            ctx.drawImage(img, 0, 0, newW, newH);
            const outType = file.type === "image/png" || file.type === "image/webp"
                ? "image/webp"
                : "image/jpeg";
            const ext = outType === "image/webp" ? "webp" : "jpg";
            const base = file.name.replace(/\.[^.]+$/, "");
            canvas.toBlob((blob) => {
                if (!blob) {
                    resolve(file);
                    return;
                }
                resolve(new File([blob], `${base}.${ext}`, { type: outType }));
            }, outType, quality);
        };
        img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
    });
}
function xhrPut(url, file, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", url);
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
        xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable)
                onProgress(Math.round((ev.loaded / ev.total) * 100));
        };
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300)
                resolve();
            else
                reject(new Error(`Upload failed: HTTP ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(file);
    });
}
export function useUpload(options = {}) {
    const { basePath = "/api/storage", compress = true, maxDimension = 1600, quality = 0.82, } = options;
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState(null);
    const [progress, setProgress] = useState(0);
    const uploadFile = useCallback(async (rawFile) => {
        setIsUploading(true);
        setError(null);
        setProgress(5);
        try {
            const extraHeaders = options.getRequestHeaders
                ? await options.getRequestHeaders()
                : {};
            let file = rawFile;
            if (compress && rawFile.type.startsWith("image/")) {
                setProgress(10);
                file = await compressImageFile(rawFile, maxDimension, quality);
            }
            setProgress(20);
            const presignRes = await fetch(`${basePath}/uploads/request-url`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...extraHeaders },
                body: JSON.stringify({
                    name: file.name,
                    size: file.size,
                    contentType: file.type || "application/octet-stream",
                }),
            });
            if (!presignRes.ok) {
                const data = await presignRes.json().catch(() => ({}));
                throw new Error(data.error || "Failed to get upload URL");
            }
            const upload = await presignRes.json();
            setProgress(30);
            await xhrPut(upload.uploadURL, file, (pct) => {
                setProgress(30 + Math.round(pct * 0.65));
            });
            setProgress(100);
            options.onSuccess?.(upload);
            return upload;
        }
        catch (err) {
            const e = err instanceof Error ? err : new Error("Upload failed");
            setError(e);
            options.onError?.(e);
            return null;
        }
        finally {
            setIsUploading(false);
        }
    }, [basePath, compress, maxDimension, quality, options]);
    return { uploadFile, isUploading, error, progress };
}
