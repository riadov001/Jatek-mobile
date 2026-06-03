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
}
export declare function useUpload(options?: UseUploadOptions): {
    uploadFile: (file: File) => Promise<UploadResponse | null>;
    isUploading: boolean;
    error: Error | null;
    progress: number;
};
export {};
