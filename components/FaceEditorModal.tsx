
import React, { useState } from 'react';
import { ImageFile } from '../types';
import { editImage } from '../services/geminiService';
import { dataUrlToFile, fileToBase64 } from '../utils/fileUtils';
import SpinnerIcon from './icons/SpinnerIcon';

interface FaceEditorModalProps {
  imageFile: ImageFile;
  onClose: () => void;
  onSave: (newImageFile: ImageFile) => void;
}

const FaceEditorModal: React.FC<FaceEditorModalProps> = ({ imageFile, onClose, onSave }) => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editedImageUrl, setEditedImageUrl] = useState<string | null>(null);

  const handleApplyEdit = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const imageBase64 = await fileToBase64(imageFile.file);
      const newImageUrl = await editImage({
        imageBase64,
        mimeType: imageFile.file.type,
        prompt,
      });
      setEditedImageUrl(newImageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred during editing.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!editedImageUrl) return;
    try {
        const newFilename = `edited-${imageFile.file.name}`;
        const newFile = await dataUrlToFile(editedImageUrl, newFilename);
        const newImageFile: ImageFile = {
            file: newFile,
            previewUrl: editedImageUrl,
        };
        onSave(newImageFile);
    } catch(err) {
        console.error("Failed to save edited image:", err);
        setError("Could not save the edited image file. Please try again.");
    }
  };
  
  const handleDiscard = () => {
    setEditedImageUrl(null);
    setError(null);
  }

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 animate-fade-in-fast"
      onClick={onClose}
    >
      <div 
        className="bg-gray-800 text-gray-100 rounded-xl shadow-2xl w-full max-w-4xl p-6 border border-gray-700 m-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold">Trình Chỉnh Sửa Gương Mặt Bằng AI</h2>
          <button
              onClick={onClose}
              className="bg-gray-700 hover:bg-gray-600 text-white rounded-full p-2"
              aria-label="Đóng"
          >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="space-y-2">
            <h3 className="font-semibold text-center text-gray-400">Gốc</h3>
            <div className="aspect-square bg-gray-900 rounded-lg overflow-hidden">
                <img src={imageFile.previewUrl} alt="Original Face" className="w-full h-full object-cover" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-center text-gray-400">Xem trước</h3>
            <div className="aspect-square bg-gray-900 rounded-lg overflow-hidden flex items-center justify-center">
              {isLoading ? (
                <div className="text-center text-gray-400">
                    <SpinnerIcon className="w-10 h-10 mx-auto" />
                    <p className="mt-2 text-sm">Đang áp dụng chỉnh sửa...</p>
                </div>
              ) : editedImageUrl ? (
                <img src={editedImageUrl} alt="Edited Face Preview" className="w-full h-full object-cover animate-fade-in-fast" />
              ) : (
                <p className="text-gray-500 text-sm">Bản xem trước sẽ xuất hiện ở đây</p>
              )}
            </div>
          </div>
        </div>
        
        {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-300 px-4 py-2 rounded-lg text-center mb-4 text-sm" role="alert">
                {error}
            </div>
        )}

        <div className="space-y-3">
          <label htmlFor="edit-prompt" className="block text-sm font-medium text-gray-300">
            Mô tả thay đổi bạn muốn:
          </label>
          <textarea
            id="edit-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="ví dụ: 'thay đổi màu tóc thành vàng', 'thêm một nụ cười', 'áp dụng bộ lọc cổ điển'..."
            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 transition duration-200 resize-none h-20"
            disabled={isLoading}
          />
        </div>

        <div className="flex justify-end items-center gap-4 mt-6">
            <button
                onClick={onClose}
                className="py-2 px-5 rounded-lg bg-gray-600 hover:bg-gray-500 text-white font-semibold transition-colors"
            >
                Hủy
            </button>
            {editedImageUrl ? (
                <>
                <button
                    onClick={handleDiscard}
                    disabled={isLoading}
                    className="py-2 px-5 rounded-lg bg-yellow-700 hover:bg-yellow-600 text-white font-semibold transition-colors disabled:opacity-50"
                >
                    Thử Lại
                </button>
                <button
                    onClick={handleSaveChanges}
                    className="py-2 px-5 rounded-lg bg-green-600 hover:bg-green-500 text-white font-semibold transition-colors"
                >
                    Lưu Thay Đổi
                </button>
                </>
            ) : (
                <button
                    onClick={handleApplyEdit}
                    disabled={isLoading || !prompt.trim()}
                    className="py-2 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors disabled:opacity-50 flex items-center justify-center min-w-[150px]"
                >
                    {isLoading ? <SpinnerIcon className="w-5 h-5" /> : 'Áp dụng Chỉnh sửa'}
                </button>
            )}
        </div>

      </div>
    </div>
  );
};

export default FaceEditorModal;