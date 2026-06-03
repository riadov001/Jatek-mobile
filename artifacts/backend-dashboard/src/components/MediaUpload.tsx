import { useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Upload, X, ImageIcon, Video, Loader2, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/imageCompress";

type AcceptType = "image" | "video" | "both";

interface MediaUploadProps {
  value: string;
  onChange: (path: string) => void;
  accept?: AcceptType;
  className?: string;
  previewHeight?: string;
  label?: string;
}

const ACCEPT_ATTRS: Record<AcceptType, string> = {
  image: "image/jpeg,image/png,image/webp,image/gif",
  video: "video/mp4,video/webm,video/quicktime",
  both: "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime",
};

function resolveMediaUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("/objects/")) return `/api/storage${path}`;
  return path;
}

export function MediaUpload({
  value,
  onChange,
  accept = "image",
  className,
  previewHeight = "h-40",
  label,
}: MediaUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [localType, setLocalType] = useState<string>("");

  const uploadFile = useCallback(async (rawFile: File) => {
    setIsUploading(true);
    setError(null);
    setProgress(5);

    const objectUrl = URL.createObjectURL(rawFile);
    setLocalPreview(objectUrl);
    setLocalType(rawFile.type);

    try {
      const isImage = rawFile.type.startsWith("image/");

      let file = rawFile;
      if (isImage) {
        setProgress(15);
        file = await compressImage(rawFile, { maxWidth: 1600, maxHeight: 1600, quality: 0.82 });
      }

      const token = localStorage.getItem("jatek_backend_token");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      setProgress(25);
      const presignRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers,
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });

      if (!presignRes.ok) {
        const data = await presignRes.json().catch(() => ({}));
        throw new Error(data.error || "Impossible d'obtenir l'URL d'upload");
      }

      const { uploadURL, objectPath } = await presignRes.json();

      setProgress(40);

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", uploadURL);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setProgress(40 + Math.round((ev.loaded / ev.total) * 55));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Échec de l'envoi (${xhr.status})`));
        };
        xhr.onerror = () => reject(new Error("Erreur réseau lors de l'envoi"));
        xhr.send(file);
      });

      setProgress(100);
      onChange(objectPath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setError(msg);
      setLocalPreview(null);
    } finally {
      setIsUploading(false);
    }
  }, [onChange]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  };

  const handleRemove = () => {
    onChange("");
    setLocalPreview(null);
    setError(null);
    setProgress(0);
  };

  const displayUrl = localPreview || resolveMediaUrl(value);
  const isVideo = localPreview
    ? localType.startsWith("video/")
    : /\.(mp4|webm|mov)$/i.test(value);
  const hasMedia = !!displayUrl;

  return (
    <div className={cn("space-y-2", className)}>
      {label && <p className="text-sm font-medium text-foreground">{label}</p>}
      <div
        className={cn(
          "relative rounded-xl border-2 border-dashed border-muted-foreground/25 bg-muted/30 overflow-hidden transition-colors group",
          "hover:border-primary/40 hover:bg-muted/50",
          previewHeight,
        )}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
      >
        {hasMedia ? (
          <div className="absolute inset-0">
            {isVideo ? (
              <video src={displayUrl} className="h-full w-full object-contain bg-black" muted playsInline />
            ) : (
              <img src={displayUrl} alt="preview" className="h-full w-full object-contain bg-muted/60" />
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
              <Button type="button" size="sm" variant="secondary" className="h-8 shadow-lg" onClick={() => inputRef.current?.click()} disabled={isUploading}>
                <Upload className="h-3.5 w-3.5 mr-1" /> Changer
              </Button>
              <Button type="button" size="sm" variant="destructive" className="h-8 shadow-lg" onClick={handleRemove} disabled={isUploading}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 cursor-pointer w-full"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
          >
            {isUploading ? (
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            ) : accept === "video" ? (
              <Video className="h-7 w-7 text-muted-foreground/60" />
            ) : (
              <ImageIcon className="h-7 w-7 text-muted-foreground/60" />
            )}
            <span className="text-xs text-muted-foreground text-center px-4">
              {isUploading
                ? "Envoi en cours…"
                : accept === "video"
                ? "Glisser ou cliquer pour choisir une vidéo"
                : accept === "both"
                ? "Glisser ou cliquer — photo ou vidéo"
                : "Glisser ou cliquer pour choisir une photo"}
            </span>
            {!isUploading && (
              <span className="text-[10px] text-muted-foreground/50">
                {accept === "video" ? "MP4, WebM, MOV · max 100 MB" : "JPEG, PNG, WebP · max 10 MB"}
              </span>
            )}
          </button>
        )}
      </div>

      {isUploading && (
        <div className="space-y-1">
          <Progress value={progress} className="h-1.5" />
          <p className="text-[11px] text-muted-foreground text-right">{progress}%</p>
        </div>
      )}

      {error && <p className="text-xs text-destructive bg-destructive/8 rounded-lg px-3 py-2">{error}</p>}

      <input ref={inputRef} type="file" accept={ACCEPT_ATTRS[accept]} className="hidden" onChange={handleFileChange} />
    </div>
  );
}
