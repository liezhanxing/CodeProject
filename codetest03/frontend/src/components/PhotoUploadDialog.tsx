"use client";

import { useState, useRef } from "react";
import { Camera, X, Upload, Loader2, Edit3 } from "lucide-react";
import { uploadErrorPhoto } from "@/lib/api";

interface PhotoUploadDialogProps {
  childId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function PhotoUploadDialog({ childId, onClose, onSuccess }: PhotoUploadDialogProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [step, setStep] = useState<"select" | "uploading" | "confirm">("select");
  const [error, setError] = useState<string | null>(null);

  // OCR results (editable)
  const [ocrText, setOcrText] = useState("");
  const [recordId, setRecordId] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("请选择图片文件");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("图片不能超过 10MB");
      return;
    }

    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    setError(null);
    setOcrText("");
    setRecordId(null);
    setStep("select");
  };

  const handleUploadAndOCR = async () => {
    if (!selectedFile || !childId) return;
    setStep("uploading");
    setError(null);

    try {
      const result = await uploadErrorPhoto(childId, selectedFile);
      setRecordId(result.id);
      // Extract OCR text from error_context
      const ctx = result.error_context as Record<string, unknown> | undefined;
      setOcrText((ctx?.original_image_text as string) || "");
      setStep("confirm");
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败，请重试");
      setStep("select");
    }
  };

  const handleConfirm = () => {
    // OCR text is already saved in the record's error_context
    // The record was created during upload, just close and refresh
    onSuccess();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b shrink-0">
          <h3 className="text-lg font-semibold text-gray-900">拍照上传错题</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {step === "select" && !preview ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col items-center gap-2 p-6 border-2 border-dashed border-gray-300 rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-colors cursor-pointer">
                  <Upload size={32} className="text-gray-400" />
                  <span className="text-sm text-gray-600">选择图片</span>
                  <input type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
                </label>
                <label className="flex flex-col items-center gap-2 p-6 border-2 border-dashed border-gray-300 rounded-xl hover:border-green-400 hover:bg-green-50 transition-colors cursor-pointer">
                  <Camera size={32} className="text-gray-400" />
                  <span className="text-sm text-gray-600">拍照</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-center text-xs text-gray-400">
                支持 JPG、PNG 格式，最大 10MB
              </p>
            </>
          ) : step === "select" && preview ? (
            <>
              <img
                src={preview}
                alt="预览"
                className="w-full h-56 object-contain rounded-lg border border-gray-200 bg-gray-50"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setPreview(null);
                    setSelectedFile(null);
                  }}
                  className="flex-1 py-2 px-4 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium"
                >
                  重新选择
                </button>
                <button
                  onClick={handleUploadAndOCR}
                  className="flex-1 py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Camera size={16} />
                  开始识别
                </button>
              </div>
            </>
          ) : step === "uploading" ? (
            <>
              {preview && (
                <img
                  src={preview}
                  alt="预览"
                  className="w-full h-56 object-contain rounded-lg border border-gray-200 bg-gray-50"
                />
              )}
              <div className="flex flex-col items-center gap-3 py-8">
                <Loader2 size={32} className="animate-spin text-blue-600" />
                <p className="text-gray-600 text-sm">正在识别图片中的文字...</p>
                <p className="text-gray-400 text-xs">使用百度 OCR，中文识别更准确</p>
              </div>
            </>
          ) : (
            <>
              {/* Image preview */}
              <img
                src={preview!}
                alt="预览"
                className="w-full h-40 object-contain rounded-lg border border-gray-200 bg-gray-50"
              />

              {/* OCR result - editable */}
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <label className="text-sm font-medium text-gray-700">识别结果</label>
                  <Edit3 size={12} className="text-gray-400" />
                  <span className="text-xs text-gray-400">（可点击修改）</span>
                </div>
                <textarea
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 font-mono"
                  placeholder="AI 未识别到文字，请手动输入题目内容"
                />
              </div>

              {/* Tips */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700 space-y-1">
                <p>💡 提示：</p>
                <p>• 识别到的文字已自动填充，可以修改</p>
                <p>• 图片中的几何图形、图表会保留为原图</p>
                <p>• 如识别不准确，请手动修正题目内容</p>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setPreview(null);
                    setSelectedFile(null);
                    setStep("select");
                  }}
                  className="flex-1 py-2 px-4 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium"
                >
                  重新上传
                </button>
                <button
                  onClick={handleConfirm}
                  className="flex-1 py-2 px-4 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Upload size={16} />
                  确认添加
                </button>
              </div>
            </>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-600">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
