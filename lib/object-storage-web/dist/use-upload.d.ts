interface UploadMetadata {
    name: string;
    size: number;
    contentType: string;
}
interface UploadResponse {
    uploadURL: string;
    objectPath: string;
    metadata: UploadMetadata;
}
interface UseUploadOptions {
    basePath?: string;
    getRequestHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
    onSuccess?: (response: UploadResponse) => void;
    onError?: (error: Error) => void;
    /** Compress images client-side before uploading. Default: true. */
    compress?: boolean;
    /** Max image width/height in px (preserves aspect ratio). Default: 1600. */
    maxDimension?: number;
    /** JPEG/WebP quality 0–1. Default: 0.82. */
    quality?: number;
}
export declare function useUpload(options?: UseUploadOptions): {
    uploadFile: (rawFile: File) => Promise<UploadResponse | null>;
    isUploading: boolean;
    error: Error | null;
    progress: number;
};
export {};
