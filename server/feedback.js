import express from "express";
import { PDFParse } from "pdf-parse";
import "dotenv/config";

const MAX_CV_SIZE = 10 * 1024 * 1024;

function parseMultipart(buffer, contentType) {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  const boundary = match?.[1] ?? match?.[2]?.trim();
  if (!boundary || !Buffer.isBuffer(buffer)) {
    throw new Error("Invalid multipart request.");
  }

  const parts = new Map();
  const delimiter = Buffer.from(`--${boundary}`);
  let cursor = 0;

  while (cursor < buffer.length) {
    const start = buffer.indexOf(delimiter, cursor);
    if (start < 0) break;
    let partStart = start + delimiter.length;
    if (buffer.subarray(partStart, partStart + 2).toString() === "--") break;
    if (buffer.subarray(partStart, partStart + 2).toString() === "\r\n") partStart += 2;

    const headerEnd = buffer.indexOf(Buffer.from("\r\n\r\n"), partStart);
    if (headerEnd < 0) break;
    const headers = buffer.subarray(partStart, headerEnd).toString("utf8");
    const bodyStart = headerEnd + 4;
    const next = buffer.indexOf(delimiter, bodyStart);
    if (next < 0) break;
    const bodyEnd = next >= 2 && buffer.subarray(next - 2, next).toString() === "\r\n" ? next - 2 : next;
    const name = headers.match(/content-disposition:[^\r\n]*\bname="([^"]+)"/i)?.[1];
    const filename = headers.match(/content-disposition:[^\r\n]*\bfilename="([^"]*)"/i)?.[1];
    const mimeType = headers.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim();
    if (name) parts.set(name, { value: buffer.subarray(bodyStart, bodyEnd), filename, mimeType });
    cursor = next;
  }
  return parts;
}

export function registerFeedbackRoute(app) {
  app.post("/api/feedback", express.raw({ type: "multipart/form-data", limit: "11mb" }), async (req, res) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: "AI feedback is not configured. Add GROQ_API_KEY to .env and restart the backend." });
    }

    try {
      const parts = parseMultipart(req.body, req.headers["content-type"] ?? "");
      const message = parts.get("message")?.value.toString("utf8").trim() || "Please review my CV and suggest improvements.";
      const jobDescription = parts.get("jobDescription")?.value.toString("utf8").trim() || "";
      const sectionedFeedback = parts.get("feedbackMode")?.value.toString("utf8").trim() === "sections";
      const upload = parts.get("file");
      let cvText = "";

      if (upload?.filename && upload.value.length) {
        if (upload.value.length > MAX_CV_SIZE) {
          return res.status(413).json({ error: "The CV is too large. Please upload a PDF under 10 MB." });
        }
        if (upload.mimeType !== "application/pdf" && !upload.filename.toLowerCase().endsWith(".pdf")) {
          return res.status(415).json({ error: "Please upload your CV as a PDF." });
        }
        const parser = new PDFParse({ data: upload.value });
        try {
          const parsed = await parser.getText();
          cvText = parsed.text.trim();
        } finally {
          await parser.destroy();
        }
        if (!cvText) {
          return res.status(422).json({ error: "No readable text was found in this PDF. Try an exportable, text-based PDF." });
        }
      }

      const context = [
        jobDescription ? `Target job:\n${jobDescription}` : "",
        cvText ? `CV text:\n${cvText}` : "",
      ].filter(Boolean).join("\n\n");
      const userContent = context ? `${message}\n\n${context}` : message;
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
          temperature: 0.2,
          max_completion_tokens: sectionedFeedback ? 4096 : 1200,
          ...(sectionedFeedback ? { reasoning_effort: "low" } : {}),
          messages: [
            {
              role: "system",
              content: sectionedFeedback
                ? "You are a helpful AI career advisor. Compare the CV with the target job. Return only valid JSON matching the supplied JSON schema; do not include Markdown or text outside the JSON object. Return every required field. Keep the summary to 2 sentences, each section comment to 1 sentence, and strengths and improvements to one short sentence each. Base claims only on the supplied CV and job. If information is absent, say it is not mentioned. Reply in the user's language."
                : "You are a helpful AI career advisor. When a target job and CV are provided, compare them and explain the match, strengths, gaps, and concrete improvements. When only a CV is provided, give specific, constructive CV feedback. Reply in the language used by the user and ground claims in the supplied text.",
            },
            { role: "user", content: userContent },
          ],
          ...(sectionedFeedback ? {
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "cv_job_feedback",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    overall_match: { type: "string" },
                    summary: { type: "string" },
                    sections: {
                      type: "object",
                      properties: {
                        profile: { type: "string" },
                        skills: { type: "string" },
                        experience: { type: "string" },
                        education: { type: "string" },
                        projects: { type: "string" },
                        layout_ats: { type: "string" },
                      },
                      required: ["profile", "skills", "experience", "education", "projects", "layout_ats"],
                      additionalProperties: false,
                    },
                    strengths: { type: "string" },
                    improvements: { type: "string" },
                  },
                  required: ["overall_match", "summary", "sections", "strengths", "improvements"],
                  additionalProperties: false,
                },
              },
            },
          } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        console.error("Groq feedback request failed:", response.status, result?.error?.message);
        return res.status(502).json({ error: result?.error?.message || "The AI provider could not process the request." });
      }
      const reply = result.choices?.[0]?.message?.content?.trim();
      if (!reply) return res.status(502).json({ error: "The AI provider returned an empty response." });
      return res.json({ reply });
    } catch (error) {
      console.error("CV feedback request failed:", error);
      return res.status(400).json({ error: error instanceof Error ? error.message : "Invalid feedback request." });
    }
  });
}
