import { open } from "node:fs/promises";
import { join, extname } from "node:path";
import { pipeline } from "node:stream/promises";
import { MEDIA_NAME, mediaDirectory } from "../../services/media";

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, "name") || "";
  if (!MEDIA_NAME.test(name)) throw createError({ statusCode: 404 });
  const file = await open(join(mediaDirectory(), name), "r").catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      throw createError({ statusCode: 404 });
    throw error;
  });
  const types: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };
  try {
    const { size } = await file.stat();
    setResponseHeader(event, "Content-Length", size);
    setResponseHeader(event, "Content-Type", types[extname(name)]!);
    setResponseHeader(
      event,
      "Cache-Control",
      "public, max-age=31536000, immutable",
    );
    // Let slow clients apply backpressure and stop reading on disconnect.
    await pipeline(file.createReadStream(), event.node.res);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ERR_STREAM_PREMATURE_CLOSE" && code !== "ECONNRESET")
      throw error;
  } finally {
    await file.close();
  }
});
