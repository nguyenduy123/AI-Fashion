
import React, { useRef, useCallback, useState, useEffect } from 'react';
import { ImageFile } from '../types';
import UploadIcon from './icons/UploadIcon';
import TrashIcon from './icons/TrashIcon';
import MagicWandIcon from './icons/MagicWandIcon';

interface ImageUploaderProps {
  label: string;
  multiple?: boolean;
  onFileSelect: (file: ImageFile | ImageFile[] | null) => void;
  onEdit?: (file: ImageFile) => void;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ label, multiple = false, onFileSelect, onEdit }) => {
  const [previews, setPreviews] = useState<ImageFile[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Cleanup object URLs on unmount
    return () => {
      previews.forEach(p => URL.revokeObjectURL(p.previewUrl));
    };
  }, [previews]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      const files = Array.from(event.target.files);
      // FIX: Add explicit type 'File' to the 'file' parameter to fix type inference issue.
      const newImageFiles: ImageFile[] = files.map((file: File) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));

      if (multiple) {
        const updatedPreviews = [...previews, ...newImageFiles];
        setPreviews(updatedPreviews);
        onFileSelect(updatedPreviews);
      } else {
        // Revoke old URL if it exists
        if (previews.length > 0) {
            URL.revokeObjectURL(previews[0].previewUrl);
        }
        setPreviews(newImageFiles.slice(0, 1));
        onFileSelect(newImageFiles[0] || null);
      }
    }
  };

  const removeImage = (index: number) => {
    const newPreviews = [...previews];
    const removed = newPreviews.splice(index, 1);
    URL.revokeObjectURL(removed[0].previewUrl);
    setPreviews(newPreviews);
    
    if (multiple) {
        onFileSelect(newPreviews);
    } else {
        onFileSelect(null);
    }
  };

  const handleContainerClick = () => {
    inputRef.current?.click();
  };

  return (
    <div>
      <span className="block text-sm font-medium text-gray-400 mb-1">{label}</span>
      <div
        className={`relative group p-2 border-2 border-dashed border-gray-600 rounded-lg cursor-pointer hover:border-indigo-500 transition-colors duration-200 ${previews.length > 0 ? '' : 'min-h-[120px] flex flex-col items-center justify-center text-center'}`}
        onClick={handleContainerClick}
      >
        <input
          type="file"
          ref={inputRef}
          multiple={multiple}
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        {previews.length === 0 ? (
          <div className="text-gray-500">
            <UploadIcon className="w-8 h-8 mx-auto mb-2" />
            <p>Nhấp để tải lên</p>
          </div>
        ) : (
          <div className={`grid gap-2 ${multiple ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1'}`}>
            {previews.map((imageFile, index) => (
              <div key={index} className="relative group/item aspect-square">
                <img src={imageFile.previewUrl} alt="preview" className="w-full h-full object-cover rounded-md" />
                <div className="absolute top-1 right-1 flex flex-col gap-1.5 opacity-0 group-hover/item:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); removeImage(index); }}
                      className="bg-red-600 hover:bg-red-500 text-white rounded-full p-1.5"
                      title="Xóa"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                    {onEdit && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onEdit(imageFile); }}
                            className="bg-blue-600 hover:bg-blue-500 text-white rounded-full p-1.5"
                            title="Chỉnh sửa AI"
                        >
                            <MagicWandIcon className="w-4 h-4" />
                        </button>
                    )}
                </div>
              </div>
            ))}
            {multiple && (
                 <div className="flex items-center justify-center aspect-square border-2 border-dashed border-gray-600 rounded-md text-gray-500 hover:border-indigo-500 hover:text-indigo-400 transition-colors">
                     <UploadIcon className="w-8 h-8" />
                 </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageUploader;