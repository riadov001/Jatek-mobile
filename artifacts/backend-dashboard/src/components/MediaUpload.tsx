import { useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Upload, X, ImageIcon, Video, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type AcceptType = "image" | "video" | "both";

interface MediaUploadProps {
  value: string;
  onChange: (path: string) => void;
  accept?: AcceptType;
  className?: string;
  previewHeight?: string;
}

const ACCEPT_ATTRS: Record<AcceptType, string> = {
  image: "image/jpeg,image/png,image/webp,image/gif",
  video: "video/mp4,video/webm,video/quicktime",
  both: "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime",
};

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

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
  previewHeight = "h-32",
}: MediaUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [localType, setLocalType] = useState<string>("");

  const uploadFile = useCallback(async (file: File) => {
    setIsUploading(true);
    setError(null);
    setProgress(0);

    const objectUrl = URL.createObjectURL(file);
    setLocalPreview(objectUrl);
    setLocalType(file.type);

    try {
      const token = localStorage.getItem("jatek_backend_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      setProgress(10);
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

      setProgress(30);
      const putRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });

      if (!putRes.ok) throw new Error("Échec de l'envoi du fichier");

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

  const handleRemove = () => {
    onChange("");
    setLocalPreview(null);
    setError(null);
  };

  const displayUrl = localPreview || resolveMediaUrl(value);
  const isVideo = localPreview
    ? localType.startsWith("video/")
    : value.match(/\.(mp4|webm|mov)$/i) !== null;

  const hasMedia = !!displayUrl;

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className={cn(
          "relative rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/30 overflow-hidden transition-colors",
          "hover:border-muted-foreground/40",
          previewHeight,
        )}
      >
        {hasMedia ? (
          <div className="absolute inset-0">
            {isVideo ? (
              <video
                src={displayUrl}
                className="h-full w-full object-cover"
                muted
                playsInline
              />
            ) : (
              <img
                src={displayUrl}
                alt="preview"
                className="h-full w-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-black/30 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8"
                onClick={() => inputRef.current?.click()}
                disabled={isUploading}
              >
                <Upload className="h-3.5 w-3.5 mr-1" />
                Changer
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-8"
                onClick={handleRemove}
                disabled={isUploading}
              >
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
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            ) : accept === "video" ? (
              <Video className="h-6 w-6 text-muted-foreground" />
            ) : (
              <ImageIcon className="h-6 w-6 text-muted-foreground" />
            )}
            <span className="text-xs text-muted-foreground">
              {isUploading
                ? "Upload en cours…"
                : accept === "video"
                ? "Cliquer pour choisir une vidéo"
                : accept === "both"
                ? "Cliquer pour choisir une photo ou vidéo"
                : "Cliquer pour choisir une photo"}
            </span>
          </button>
        )}
      </div>

      {isUploading && progress > 0 && progress < 100 && (
        <Progress value={progress} className="h-1.5" />
      )}

      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRS[accept]}
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
