"use client";

import React, { useRef, useState } from "react";
import { Upload, X, CheckCircle, AlertCircle, FolderOpen, Link as LinkIcon } from "lucide-react";

interface ImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  placeholder?: string;
  previewSize?: "sm" | "md" | "lg";
}

export default function ImageUploader({
  value,
  onChange,
  label,
  placeholder = "https://... অথবা /public-ফাইল.jpg",
  previewSize = "md",
}: ImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const previewSizeClass = {
    sm: "w-12 h-12",
    md: "w-16 h-16",
    lg: "w-24 h-24",
  }[previewSize];

  const uploadFile = async (file: File) => {
    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Upload failed");
        return;
      }

      onChange(data.url);
      setSuccess(`✅ ছবি আপলোড হয়েছে!`);
      setTimeout(() => setSuccess(""), 3000);
    } catch {
      setError("নেটওয়ার্ক এরর! আবার চেষ্টা করুন।");
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    // Reset so same file can be selected again
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      uploadFile(file);
    } else {
      setError("শুধুমাত্র ছবি ফাইল দিন (JPG, PNG, WebP)");
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handlePaste = (e: React.ClipboardEvent) => {
    // Paste image from clipboard
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          uploadFile(file);
          return;
        }
      }
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          {label}
        </label>
      )}

      <div className="flex gap-2 items-start">
        {/* Image Preview */}
        {value && (
          <div className={`${previewSizeClass} rounded-xl overflow-hidden border border-slate-600 shrink-0 bg-slate-900`}>
            <img
              src={value}
              alt="preview"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect fill='%231e293b' width='64' height='64'/%3E%3Ctext x='50%25' y='50%25' fill='%2394a3b8' font-size='10' text-anchor='middle' dy='.3em'%3ENo Image%3C/text%3E%3C/svg%3E";
              }}
            />
          </div>
        )}

        <div className="flex-1 space-y-1.5">
          {/* URL Input + Upload Button Row */}
          <div className="flex gap-1.5 items-center">
            <div className="relative flex-1">
              <LinkIcon className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500" />
              <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onPaste={handlePaste}
                placeholder={placeholder}
                className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-[11px] text-white placeholder-slate-600 focus:outline-none focus:border-amber-400/60 transition"
              />
              {value && (
                <button
                  type="button"
                  onClick={() => onChange("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-red-400 transition"
                  title="Clear"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* File picker button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[11px] font-bold transition shrink-0 disabled:opacity-50"
              title="কম্পিউটার থেকে ছবি বাছুন"
            >
              {uploading ? (
                <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <FolderOpen className="w-3 h-3" />
              )}
              <span className="hidden sm:inline">{uploading ? "আপলোড..." : "বাছুন"}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Drag & Drop zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`flex items-center justify-center gap-2 py-2 rounded-lg border-2 border-dashed text-[10px] font-medium transition cursor-pointer ${
              dragOver
                ? "border-amber-400 bg-amber-400/10 text-amber-300"
                : "border-slate-700 text-slate-500 hover:border-slate-500 hover:text-slate-400"
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-3 h-3" />
            <span>ছবি এখানে drag করুন অথবা ক্লিক করুন</span>
          </div>

          {/* Status messages */}
          {success && (
            <div className="flex items-center gap-1.5 text-emerald-400 text-[10px] font-bold">
              <CheckCircle className="w-3 h-3" />
              {success}
            </div>
          )}
          {error && (
            <div className="flex items-center gap-1.5 text-red-400 text-[10px] font-bold">
              <AlertCircle className="w-3 h-3" />
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
