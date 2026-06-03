/**
 * Native image upload component for restaurant owners.
 * Uses expo-image-picker to pick from gallery/camera, then uploads
 * via the presigned URL flow to Google Cloud Storage.
 */
import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, Image, ActivityIndicator,
  StyleSheet, Alert, Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { getApiBaseSafe } from "@/lib/apiBase";
import { getAuthToken } from "@/lib/api";
import { useColors } from "@/hooks/useColors";

interface MobileMediaUploadProps {
  value: string;
  onChange: (path: string) => void;
  label?: string;
  aspectRatio?: [number, number];
}

function resolveUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("/objects/")) return `${getApiBaseSafe()}/api/storage${path}`;
  return path;
}

export function MobileMediaUpload({
  value,
  onChange,
  label,
  aspectRatio = [16, 9],
}: MobileMediaUploadProps) {
  const colors = useColors();
  const [uploading, setUploading] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);

  const pick = async () => {
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission refusée", "L'accès à la galerie est requis pour choisir une photo.");
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: aspectRatio,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setLocalUri(asset.uri);
    await upload(asset);
  };

  const upload = async (asset: ImagePicker.ImagePickerAsset) => {
    setUploading(true);
    try {
      const token = await getAuthToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const mimeType = asset.mimeType || "image/jpeg";
      const fileName = asset.fileName || `photo_${Date.now()}.jpg`;
      const fileSize = asset.fileSize || 0;

      const presignRes = await fetch(`${getApiBaseSafe()}/api/storage/uploads/request-url`, {
        method: "POST",
        headers,
        body: JSON.stringify({ name: fileName, size: fileSize, contentType: mimeType }),
      });

      if (!presignRes.ok) {
        const errData = await presignRes.json().catch(() => ({}));
        throw new Error(errData.error || "Impossible d'obtenir l'URL d'upload");
      }

      const { uploadURL, objectPath } = await presignRes.json();

      const imageData = await fetch(asset.uri);
      const blob = await imageData.blob();

      const putRes = await fetch(uploadURL, {
        method: "PUT",
        body: blob,
        headers: { "Content-Type": mimeType },
      });

      if (!putRes.ok) throw new Error("Échec de l'envoi de l'image");

      onChange(objectPath);
    } catch (err: any) {
      Alert.alert("Erreur", err?.message ?? "L'upload a échoué.");
      setLocalUri(null);
    } finally {
      setUploading(false);
    }
  };

  const displayUri = localUri || resolveUrl(value);
  const hasImage = !!displayUri;

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      ) : null}
      <TouchableOpacity
        onPress={pick}
        disabled={uploading}
        activeOpacity={0.8}
        style={[
          styles.uploadArea,
          {
            backgroundColor: colors.card,
            borderColor: hasImage ? colors.primary + "40" : colors.border,
          },
        ]}
      >
        {hasImage ? (
          <View style={styles.previewWrapper}>
            <Image source={{ uri: displayUri }} style={styles.preview} resizeMode="cover" />
            {uploading && (
              <View style={styles.uploadingOverlay}>
                <ActivityIndicator color="#fff" />
                <Text style={styles.uploadingText}>Envoi en cours…</Text>
              </View>
            )}
            {!uploading && (
              <View style={styles.changeOverlay}>
                <Ionicons name="camera-outline" size={18} color="#fff" />
                <Text style={styles.changeText}>Changer</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.placeholder}>
            {uploading ? (
              <>
                <ActivityIndicator color={colors.primary} />
                <Text style={[styles.placeholderText, { color: colors.mutedForeground }]}>
                  Envoi en cours…
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="image-outline" size={28} color={colors.mutedForeground} />
                <Text style={[styles.placeholderText, { color: colors.mutedForeground }]}>
                  Appuyer pour choisir une photo
                </Text>
              </>
            )}
          </View>
        )}
      </TouchableOpacity>
      {hasImage && !uploading && (
        <TouchableOpacity
          onPress={() => { onChange(""); setLocalUri(null); }}
          style={[styles.removeBtn, { borderColor: colors.border }]}
        >
          <Ionicons name="trash-outline" size={14} color={colors.mutedForeground} />
          <Text style={[styles.removeTxt, { color: colors.mutedForeground }]}>Supprimer</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 4 },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginBottom: 8 },
  uploadArea: {
    borderWidth: 1.5, borderRadius: 14, overflow: "hidden",
    minHeight: 120,
  },
  previewWrapper: { width: "100%", height: 160 },
  preview: { width: "100%", height: "100%" },
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  uploadingText: { color: "#fff", fontSize: 12, fontFamily: "Inter_500Medium" },
  changeOverlay: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 8,
  },
  changeText: { color: "#fff", fontSize: 12, fontFamily: "Inter_600SemiBold" },
  placeholder: {
    height: 120, alignItems: "center", justifyContent: "center", gap: 10,
  },
  placeholderText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  removeBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    alignSelf: "flex-end", marginTop: 6,
    borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
  },
  removeTxt: { fontSize: 11, fontFamily: "Inter_500Medium" },
});
