import { useState } from "react";
import { Image, type ImageProps } from "expo-image";

/**
 * Neutral, dark-to-medium gray blurhash used as a fallback placeholder.
 * Chosen to avoid a bright flash in dark mode while remaining subtle in light mode.
 */
const DEFAULT_BLURHASH = "LGF5]+Yk^6#M@-5c,1J5@[or[Q6.";

type ImageSourceProp = ImageProps["source"];

/** Bundled fallback asset; resolved by Metro at build time. */
function getFallbackImage(): NonNullable<ImageSourceProp> {
  return require("@/assets/image-not-found.webp");
}

function isRemoteUri(uri: unknown): boolean {
  return typeof uri === "string" && /^(https?:)?\/\//i.test(uri);
}

/**
 * Sources are often passed as fresh `{ uri }` objects from list renders. Use a
 * value-based identity for failure state so equivalent sources do not reset
 * the fallback on every parent render.
 */
function getSourceKey(source: ImageSourceProp): string {
  if (source == null) return "null";
  const first = Array.isArray(source) ? source[0] : source;
  if (typeof first === "string") return `string:${first}`;
  if (typeof first === "number") return `asset:${first}`;
  if (first && typeof first === "object" && "uri" in first) {
    return `uri:${String((first as { uri?: unknown }).uri ?? "")}`;
  }
  return "object";
}

/**
 * Remote sources get progressive-loading defaults; local assets
 * (`require(...)`, `file://`, `content://`, data URIs, native refs) load
 * instantly and should not flash a placeholder or fade in.
 */
function isRemoteSource(source: ImageSourceProp): boolean {
  if (source == null) return false;
  const first = Array.isArray(source) ? source[0] : source;
  if (typeof first === "string") return isRemoteUri(first);
  if (typeof first === "number") return false;
  if (first && typeof first === "object" && "uri" in first) {
    return isRemoteUri((first as { uri?: unknown }).uri);
  }
  return false;
}

function hasUsableSource(
  source: ImageSourceProp,
): source is NonNullable<ImageSourceProp> {
  if (source == null) return false;
  if (Array.isArray(source) && source.length === 0) return false;
  const first = Array.isArray(source) ? source[0] : source;
  if (typeof first === "string") return first.length > 0;
  if (typeof first === "number") return true;
  if (first && typeof first === "object" && "uri" in first) {
    const uri = (first as { uri?: unknown }).uri;
    return typeof uri === "string" && uri.length > 0;
  }
  return true;
}

export type AppImageProps = ImageProps;

export default function AppImage({
  placeholder,
  transition,
  cachePolicy,
  source,
  onError,
  onLoad,
  ...rest
}: AppImageProps) {
  const [failedSourceKey, setFailedSourceKey] = useState<string | null>(null);
  const sourceKey = getSourceKey(source);
  const failed = failedSourceKey === sourceKey;

  const isRemote = isRemoteSource(source);
  const resolvedSource = failed || !hasUsableSource(source) ? getFallbackImage() : source;

  // Remote images default to memory+disk caching so scrolling rails and news
  // lists never re-download the same URI. Callers can still override any of
  // these via their normal props.
  return (
    <Image
      source={resolvedSource}
      {...(placeholder !== undefined
        ? { placeholder }
        : isRemote
          ? { placeholder: DEFAULT_BLURHASH }
          : {})}
      {...(transition !== undefined
        ? { transition }
        : isRemote
          ? { transition: 300 }
          : {})}
      {...(cachePolicy !== undefined
        ? { cachePolicy }
        : isRemote
          ? { cachePolicy: "memory-disk" as const }
          : {})}
      onError={(event) => {
        setFailedSourceKey(sourceKey);
        onError?.(event);
      }}
      onLoad={(event) => {
        onLoad?.(event);
      }}
      {...rest}
    />
  );
}
