var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
var import_multer = __toESM(require("multer"), 1);
import_dotenv.default.config();
var ai = new import_genai.GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
var upload = (0, import_multer.default)({ storage: import_multer.default.memoryStorage() });
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json({ limit: "50mb" }));
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  app.post("/api/generate-video", async (req, res) => {
    try {
      const { prompt, model, aspectRatio, inputType, imageBase64, mimeType } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }
      let payload = {
        model: model || "veo-3.1-lite-generate-preview",
        prompt,
        config: {
          numberOfVideos: 1,
          resolution: model === "veo-3.1-generate-preview" ? "1080p" : "720p",
          aspectRatio: aspectRatio || "16:9"
        }
      };
      if (model === "veo-3.1-generate-preview" && payload.config.resolution !== "1080p" && payload.config.resolution !== "720p") {
        payload.config.resolution = "720p";
      }
      if (inputType === "Image-to-Video" && imageBase64) {
        payload.image = {
          imageBytes: imageBase64,
          mimeType: mimeType || "image/png"
        };
      }
      const operation = await ai.models.generateVideos(payload);
      res.json({ operationName: operation.name });
    } catch (error) {
      console.error("Error starting video generation:", error);
      res.status(500).json({ error: error.message || "Failed to start generation" });
    }
  });
  app.post("/api/video-status", async (req, res) => {
    try {
      const { operationName } = req.body;
      if (!operationName) {
        return res.status(400).json({ error: "operationName required" });
      }
      const op = new import_genai.GenerateVideosOperation();
      op.name = operationName;
      const updated = await ai.operations.getVideosOperation({ operation: op });
      let error = null;
      if (updated.error) {
        error = updated.error;
      }
      res.json({
        done: updated.done,
        error
      });
    } catch (error) {
      console.error("Error polling status:", error);
      res.status(500).json({ error: error.message || "Failed to check status" });
    }
  });
  app.post("/api/video-download", async (req, res) => {
    try {
      const { operationName } = req.body;
      if (!operationName) {
        return res.status(400).json({ error: "operationName required" });
      }
      const op = new import_genai.GenerateVideosOperation();
      op.name = operationName;
      const updated = await ai.operations.getVideosOperation({ operation: op });
      if (!updated.done) {
        return res.status(400).json({ error: "Operation not done yet" });
      }
      const uri = updated.response?.generatedVideos?.[0]?.video?.uri;
      if (!uri) {
        return res.status(500).json({ error: "No video URI found" });
      }
      const videoRes = await fetch(uri, {
        headers: { "x-goog-api-key": process.env.GEMINI_API_KEY }
      });
      res.setHeader("Content-Type", "video/mp4");
      if (videoRes.body) {
        const stream = new ReadableStream({
          async start(controller) {
            const reader2 = videoRes.body.getReader();
            while (true) {
              const { done, value } = await reader2.read();
              if (done) break;
              controller.enqueue(value);
            }
            controller.close();
          }
        });
        const reader = stream.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            res.end();
            break;
          }
          res.write(value);
        }
      } else {
        res.status(500).json({ error: "Failed to fetch video stream" });
      }
    } catch (error) {
      console.error("Error downloading video:", error);
      res.status(500).json({ error: error.message || "Failed to download video" });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
