
import React, { useState, useEffect } from 'react';
import DownloadIcon from './icons/DownloadIcon';
import EyeIcon from './icons/EyeIcon';
import EditIcon from './icons/EditIcon';
import SpinnerIcon from './icons/SpinnerIcon';
import VariationIcon from './icons/VariationIcon';
import { editImage } from '../services/geminiService';
import { GeneratedImage } from '../types';

interface GeneratedImageGalleryProps {
  images: GeneratedImage[];
  onImageEdited: (index: number, newImageUrl: string) => void;
  onGenerateVariation: (index: number) => void;
  varyingIndex: number | null;
}

const GeneratedImageGallery: React.FC<GeneratedImageGalleryProps> = ({ images, onImageEdited, onGenerateVariation, varyingIndex }) => {
  const [previewImageIndex, setPreviewImageIndex] = useState<number | null>(null);

  // State for editing UI
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [isEditingLoading, setIsEditingLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editedImageUrl, setEditedImageUrl] = useState<string | null>(null);

  const openPreview = (index: number) => setPreviewImageIndex(index);
  const closePreview = () => {
    setPreviewImageIndex(null);
    // Reset all editing state on modal close
    setIsEditing(false);
    setEditText('');
    setEditError(null);
    setEditedImageUrl(null);
  };

  const showNextImage = () => {
    if (previewImageIndex === null) return;
    setPreviewImageIndex((prevIndex) => (prevIndex! + 1) % images.length);
  };

  const showPrevImage = () => {
    if (previewImageIndex === null) return;
    setPreviewImageIndex((prevIndex) => (prevIndex! - 1 + images.length) % images.length);
  };

  // Reset editing state when the modal opens for a new image
  useEffect(() => {
    if (previewImageIndex !== null) {
      setIsEditing(false);
      setEditText('');
      setEditError(null);
      setEditedImageUrl(null);
    }
  }, [previewImageIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (previewImageIndex === null || isEditing) return; // Ignore keyboard nav while editing

      if (e.key === 'Escape') {
        closePreview();
      } else if (e.key === 'ArrowRight') {
        showNextImage();
      } else if (e.key === 'ArrowLeft') {
        showPrevImage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewImageIndex, isEditing, images.length]);


  if (images.length === 0) {
    return null;
  }

  const handleDownload = async (imageSrc: string, index: number) => {
    try {
      const response = await fetch(imageSrc);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const extension = blob.type.split('/')[1] || 'png';
      link.href = url;
      link.download = `fashion-photo-${index + 1}.${extension}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download image:', error);
      alert('Không thể tải ảnh xuống. Vui lòng thử lại.');
    }
  };

  const handleApplyEdit = async () => {
    if (!editText.trim() || previewImageIndex === null) return;
    setIsEditingLoading(true);
    setEditError(null);
    
    try {
      const imageSrc = images[previewImageIndex].src;
      const parts = imageSrc.split(',');
      if (parts.length !== 2) throw new Error('Invalid image source format.');
      
      const mimeType = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
      const imageBase64 = parts[1];

      const newImageUrl = await editImage({
        imageBase64,
        mimeType,
        prompt: editText,
      });

      setEditedImageUrl(newImageUrl);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'An unknown error occurred during editing.');
    } finally {
      setIsEditingLoading(false);
    }
  };

  const handleSaveChanges = () => {
    if (previewImageIndex === null || !editedImageUrl) return;
    onImageEdited(previewImageIndex, editedImageUrl);
    // Reset state to exit editing mode completely
    setIsEditing(false);
    setEditText('');
    setEditedImageUrl(null);
  };

  const handleDiscardChanges = () => {
    // Go back to the prompt input, keeping the original image
    setEditedImageUrl(null);
    setEditError(null);
  };

  const handleCancelEditing = () => {
    setIsEditing(false);
    setEditText('');
    setEditedImageUrl(null);
    setEditError(null);
  };

  return (
    <>
      <div className="w-full h-full overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {images.map((image, index) => (
              <div key={`${image.src}-${index}`} className="relative group aspect-[9/16] bg-gray-700 rounded-lg overflow-hidden animate-fade-in shadow-lg border border-gray-600 transition-transform duration-300 ease-in-out hover:scale-105">
                <img 
                    src={image.src} 
                    alt={`Ảnh thời trang đã tạo ${index + 1}`} 
                    className="w-full h-full object-cover"
                />
                {varyingIndex === index && (
                  <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-10 animate-fade-in-fast">
                    <SpinnerIcon className="w-10 h-10" />
                    <p className="text-white mt-2 text-sm">Đang tạo biến thể...</p>
                  </div>
                )}
                <div 
                  className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 cursor-pointer"
                  onClick={() => openPreview(index)}
                >
                  <EyeIcon className="w-12 h-12 text-white" />
                </div>
                <div className="absolute bottom-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 transform group-hover:scale-100 scale-90">
                    <button
                        onClick={() => onGenerateVariation(index)}
                        disabled={varyingIndex !== null}
                        className="bg-green-600 hover:bg-green-500 text-white rounded-full p-2 disabled:bg-gray-500 disabled:cursor-not-allowed"
                        aria-label={`Tạo biến thể cho ảnh ${index + 1}`}
                        title="Tạo Biến Thể"
                      >
                        <VariationIcon className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => handleDownload(image.src, index)}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-full p-2"
                        aria-label={`Tải xuống ảnh ${index + 1}`}
                        title="Tải Ảnh"
                      >
                        <DownloadIcon className="w-5 h-5" />
                    </button>
                </div>
              </div>
          ))}
          </div>
          <style>{`
              @keyframes fade-in {
                  from { opacity: 0; transform: scale(0.95); }
                  to { opacity: 1; transform: scale(1); }
              }
              .animate-fade-in {
                  animation: fade-in 0.5s ease-out forwards;
              }
              @keyframes fade-in-fast {
                  from { opacity: 0; }
                  to { opacity: 1; }
              }
              .animate-fade-in-fast {
                  animation: fade-in-fast 0.3s ease-out forwards;
              }
          `}</style>
      </div>

      {previewImageIndex !== null && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50 animate-fade-in-fast"
          onClick={closePreview}
        >
          <div className="flex flex-col items-center gap-4" onClick={e => e.stopPropagation()}>
            <img 
                src={editedImageUrl || images[previewImageIndex].src}
                alt={`Xem trước ảnh thời trang ${previewImageIndex + 1}`} 
                className="max-w-[80vw] max-h-[80vh] object-contain rounded-lg shadow-2xl"
            />

            <div className="flex flex-col items-center w-full max-w-2xl">
              {isEditing ? (
                editedImageUrl ? (
                    <div className="w-full space-y-3 text-center animate-fade-in-fast">
                        <p className="text-gray-300">Xem trước ảnh đã chỉnh sửa. Bạn có muốn lưu không?</p>
                        {editError && <p className="text-red-400 text-sm">{editError}</p>}
                        <div className="flex justify-center gap-4">
                            <button
                                onClick={handleDiscardChanges}
                                className="py-2 px-6 rounded-lg bg-gray-600 hover:bg-gray-500 text-white font-semibold transition-colors"
                            >
                                Thử Lại
                            </button>
                            <button
                                onClick={handleSaveChanges}
                                className="py-2 px-6 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors"
                            >
                                Lưu Thay Đổi
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="w-full space-y-2 animate-fade-in-fast">
                    <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        placeholder="Mô tả chỉnh sửa, ví dụ: 'thêm bộ lọc retro' hoặc 'xóa người ở phía sau'..."
                        className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md text-gray-100 focus:ring-2 focus:ring-indigo-500 transition duration-200 resize-none h-20"
                        disabled={isEditingLoading}
                    />
                    {editError && <p className="text-red-400 text-sm text-center">{editError}</p>}
                    <div className="flex justify-center gap-4">
                        <button
                        onClick={handleCancelEditing}
                        disabled={isEditingLoading}
                        className="py-2 px-6 rounded-lg bg-gray-600 hover:bg-gray-500 text-white font-semibold transition-colors disabled:opacity-50"
                        >
                        Hủy
                        </button>
                        <button
                        onClick={handleApplyEdit}
                        disabled={isEditingLoading || !editText.trim()}
                        className="py-2 px-6 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors disabled:opacity-50 flex items-center justify-center w-40"
                        >
                        {isEditingLoading ? <SpinnerIcon className="w-5 h-5" /> : 'Áp dụng Chỉnh sửa'}
                        </button>
                    </div>
                    </div>
                )
              ) : (
                <div className="flex items-center gap-4 animate-fade-in-fast">
                   <button
                      onClick={(e) => { e.stopPropagation(); handleDownload(images[previewImageIndex].src, previewImageIndex); }}
                      className="flex items-center gap-2 py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors"
                      title="Tải Ảnh"
                    >
                      <DownloadIcon className="w-5 h-5" />
                      <span>Tải xuống</span>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                      className="flex items-center gap-2 py-2 px-4 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-semibold transition-colors"
                      title="Chỉnh sửa Ảnh"
                    >
                      <EditIcon className="w-5 h-5" />
                      <span>Chỉnh sửa</span>
                    </button>
                </div>
              )}
            </div>
          </div>
            
            <button
                onClick={(e) => { e.stopPropagation(); showPrevImage(); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 hover:bg-opacity-75 text-white rounded-full p-3 z-10 transition-colors"
                aria-label="Ảnh trước"
            >
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            
            <button
                onClick={(e) => { e.stopPropagation(); showNextImage(); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 hover:bg-opacity-75 text-white rounded-full p-3 z-10 transition-colors"
                aria-label="Ảnh sau"
            >
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </button>

            <button
                onClick={closePreview}
                className="absolute top-4 right-4 bg-black bg-opacity-50 hover:bg-opacity-75 text-white rounded-full p-2 z-10 transition-colors"
                aria-label="Đóng xem trước"
            >
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
        </div>
      )}
    </>
  );
};

export default GeneratedImageGallery;