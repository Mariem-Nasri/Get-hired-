import { useState, useRef } from "react";
import { Job } from "@/data/jobs";
import { Button } from "@/components/ui/button";
import ChatCVInterface from "@/pages/agentAICandidate";

interface SectionFeedback {
  overall_match: string;
  summary: string;
  sections: {
    profile: string;
    skills: string;
    experience: string;
    education: string;
    projects: string;
    layout_ats: string;
  };
  strengths: string;
  improvements: string;
}

interface ApplicationModalProps {
  job: Job;
  onClose: () => void;
  onNext?: () => void;
}

export default function ApplicationModal({ job, onClose }: ApplicationModalProps) {
  const [cvUploaded, setCvUploaded] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<SectionFeedback | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) startUpload(f);
  };

  const handleBrowseClick = () => fileInputRef.current?.click();
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) startUpload(f);
  };

  const jobDescription = [
    `Position: ${job.title}`,
    `Company: ${job.company}`,
    `Location: ${job.location}`,
    `Description: ${job.fullDescription || job.description}`,
    `Required skills: ${job.requiredSkills.join(", ")}`,
  ].join("\n");

  const startUpload = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setFeedbackError("Please select a PDF CV.");
      return;
    }

    setAiFeedback(null);
    setFeedbackError("");
    setFileName(file.name);
    setFileObj(file);
    setCvUploaded(true);
    setFeedbackLoading(true);

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("message", `Review my CV for the ${job.title} position. Summarize the match, strengths, gaps, and specific improvements.`);
      form.append("jobDescription", jobDescription);
      form.append("feedbackMode", "sections");

      const response = await fetch("/api/feedback", { method: "POST", body: form });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Server error: ${response.status}`);
      setAiFeedback(JSON.parse(result.reply) as SectionFeedback);
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : "Could not analyze this CV.");
    } finally {
      setFeedbackLoading(false);
    }
  };

  // 👉 ouvre le chat et masque la fenêtre de feedback
  const handleOpenChat = () => {
    setShowAIChat(true);
  };

  const handleCloseChat = () => {
    setShowAIChat(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      {/* === Feedback === */}
      {!showAIChat && (
        <div className="bg-card border border-border rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-card border-b border-border p-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-foreground">{job.title}</h2>
              <p className="text-sm text-muted-foreground mt-1">{job.company}</p>
            </div>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground transition"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          <div className="p-6 space-y-6">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition ${
                isDragging
                  ? "border-secondary bg-secondary/10"
                  : "border-border hover:border-primary/50"
              }`}
            >
              {!cvUploaded ? (
                <>
                  <p className="text-foreground font-semibold mb-1">Drag & drop your CV here</p>
                  <p className="text-sm text-muted-foreground mb-4">
                  or click to browse (PDF)
                  </p>
                  <Button
                    onClick={handleBrowseClick}
                    className="bg-secondary hover:bg-secondary/90 text-secondary-foreground"
                  >
                    Browse Files
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-foreground font-semibold">CV uploaded successfully!</p>
                  <p className="text-sm text-muted-foreground mt-1">{fileName}</p>
                </>
              )}
            </div>

            {(feedbackLoading || aiFeedback || feedbackError) && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mt-2">
                <h4 className="font-semibold text-slate-900 mb-2">
                  AI feedback for this role
                </h4>
                {feedbackLoading && <p className="text-sm text-slate-700">Analyzing your CV against this job…</p>}
                {feedbackError && <p className="text-sm text-red-700">{feedbackError}</p>}
                {aiFeedback && (
                  <div className="space-y-3 text-slate-900">
                    <div className="rounded border border-slate-200 bg-white p-3">
                      <p className="font-semibold">Overall match: {aiFeedback.overall_match}</p>
                      <p className="mt-1 text-sm">{aiFeedback.summary}</p>
                    </div>
                    {Object.entries(aiFeedback.sections).map(([section, comment]) => (
                      <div key={section} className="rounded border border-slate-200 bg-white p-3">
                        <p className="font-semibold capitalize">{section.replace("_", " & ")}</p>
                        <p className="mt-1 text-sm leading-6">{comment}</p>
                      </div>
                    ))}
                    {aiFeedback.strengths && (
                      <div className="rounded border border-slate-200 bg-white p-3">
                        <p className="font-semibold">Strengths</p>
                        <p className="mt-1 text-sm leading-6">{aiFeedback.strengths}</p>
                      </div>
                    )}
                    {aiFeedback.improvements && (
                      <div className="rounded border border-slate-200 bg-white p-3">
                        <p className="font-semibold">Improvements</p>
                        <p className="mt-1 text-sm leading-6">{aiFeedback.improvements}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3 mt-4">
              <Button
                onClick={onClose}
                variant="outline"
                className="flex-1 border-border text-foreground hover:bg-card"
              >
                Cancel
              </Button>

              <Button
                onClick={handleOpenChat}
                disabled={!cvUploaded || feedbackLoading}
                className="flex-1 bg-gradient-to-r from-indigo-500 to-green-500 text-white hover:opacity-90 disabled:opacity-50"
              >
                🤖 Launch Agent AI
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* === Chat AI === */}
      {showAIChat && (
        <div className="bg-card border border-border rounded-xl shadow-2xl w-[95%] md:w-3/4 lg:w-2/3 h-[90vh] overflow-hidden flex flex-col">
          <div className="p-4 flex items-center justify-between border-b border-border">
            <div>
              <h3 className="text-lg font-semibold">🤖 AI Agent Chat</h3>
              <p className="text-sm text-muted-foreground">{fileName || "No CV provided"}</p>
            </div>
            <Button variant="outline" onClick={handleCloseChat}>
              Close Chat
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ChatCVInterface
              uploadedFile={fileObj}
              jobTitle={job.title}
              jobDescription={jobDescription}
            />
          </div>
        </div>
      )}
    </div>
  );
}
