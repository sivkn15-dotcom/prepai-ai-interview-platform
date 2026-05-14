import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Gemini API Proxy
  app.post("/api/interview/ask", async (req, res) => {
    try {
      const { category, history } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            role: "user",
            parts: [{ text: `You are an expert interviewer for ${category}. Based on the previous conversation history, ask the next relevant interview question. Keep it concise and professional. History: ${JSON.stringify(history)}` }]
          }
        ],
        config: {
          systemInstruction: `You are PrepAI, a professional interview coach. Your goal is to conduct a realistic mock interview. Ask one question at a time. Be supportive but rigorous.`
        }
      });
      res.json({ question: response.text });
    } catch (error) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: "Failed to generate question" });
    }
  });

  app.post("/api/interview/feedback", async (req, res) => {
    try {
      const { question, answer } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            role: "user",
            parts: [{ text: `Question: ${question}\nUser Answer: ${answer}\n\nProvide constructive feedback. Identify strengths, weaknesses, and a refined version of the answer. Format the response as JSON with keys: strengths, weaknesses, refinedAnswer, score (out of 10).` }]
          }
        ],
        config: {
          responseMimeType: "application/json"
        }
      });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: "Failed to generate feedback" });
    }
  });

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
