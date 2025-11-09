
import React, { useState, useCallback, useEffect } from 'react';
import { ImageFile, GeneratedImage } from './types';
import { generateFashionPhotos, generateSingleVariation } from './services/geminiService';
import ImageUploader from './components/ImageUploader';
import GeneratedImageGallery from './components/GeneratedImageGallery';
import SpinnerIcon from './components/icons/SpinnerIcon';
import TrashIcon from './components/icons/TrashIcon';
import FaceEditorModal from './components/FaceEditorModal';

const resolutionDimensions: Record<string, Record<string, string>> = {
  '4K': {
    '16:9': '3840x2160',
    '9:16': '2160x3840',
    '1:1': '3840x3840',
  },
  '8K': {
    '16:9': '7680x4320',
    '9:16': '4320x7680',
    '1:1': '7680x7680',
  }
};

const CONTEXT_STORAGE_KEY = 'fashionAiPhotographerContexts';

// Define a type for the context object for clarity
// FIX: Replaced dynamic type definition with a static one to resolve a scope
// issue. The `gatherCurrentContext` function is defined within the `App`
// component and is not accessible at the module level where this type is declared.
type PhotoshootContext = {
  backgroundDescription: string;
  backgroundSeason: string;
  backgroundColor: string;
  backgroundStyle: string;
  backgroundBlur: string;
  lightingType: string;
  numImages: number;
  imageResolution: string;
  aspectRatio: string;
  photoshootStyle: string;
  cameraAngles: string[];
  dressLength: string;
  mannequinStandType: string;
  composition: { modelAndMannequin: number; modelOnly: number; mannequinOnly: number; };
  modelMannequinLayout: string;
  modelAge: string;
  modelEthnicity: string;
  modelGender: string;
  modelHairStyle: string;
  modelHairColor: string;
  modelHeight: string;
  modelWeight: string;
  modelBust: string;
  modelWaist: string;
  modelHips: string;
  negativePrompt: string;
};

const App: React.FC = () => {
  // --- STATE MANAGEMENT ---
  const [faceImage, setFaceImage] = useState<ImageFile | null>(null);
  const [productImage, setProductImage] = useState<ImageFile | null>(null);
  const [productImageBack, setProductImageBack] = useState<ImageFile | null>(null); // New state for back product image
  const [accessoryImages, setAccessoryImages] = useState<ImageFile[]>([]);
  const [backgroundImage, setBackgroundImage] = useState<ImageFile | null>(null);
  const [backgroundDescription, setBackgroundDescription] = useState<string>('');
  const [backgroundSeason, setBackgroundSeason] = useState<string>('Any');
  const [backgroundColor, setBackgroundColor] = useState<string>('');
  const [backgroundStyle, setBackgroundStyle] = useState<string>('Automatic');
  const [backgroundBlur, setBackgroundBlur] = useState<string>('Medium');
  const [lightingType, setLightingType] = useState<string>('Automatic');
  const [numImages, setNumImages] = useState<number>(5);
  const [imageResolution, setImageResolution] = useState<string>('4K');
  const [aspectRatio, setAspectRatio] = useState<string>('9:16');
  const [photoshootStyle, setPhotoshootStyle] = useState<string>('Elegant Fashion');
  const [cameraAngles, setCameraAngles] = useState<string[]>(['Automatic']);
  const [dressLength, setDressLength] = useState<string>('As specified');
  const [mannequinStandType, setMannequinStandType] = useState<string>('Automatic');
  const [composition, setComposition] = useState({ modelAndMannequin: 5, modelOnly: 0, mannequinOnly: 0 });
  const [modelMannequinLayout, setModelMannequinLayout] = useState<string>('Automatic');

  // Model Demographics State
  const [modelAge, setModelAge] = useState<string>('25');
  const [modelEthnicity, setModelEthnicity] = useState<string>('Asian');
  const [modelGender, setModelGender] = useState<string>('Female');
  const [modelHairStyle, setModelHairStyle] = useState<string>('');
  const [modelHairColor, setModelHairColor] = useState<string>('');
  const [modelHeight, setModelHeight] = useState<string>('165');
  const [modelWeight, setModelWeight] = useState<string>('55');
  const [modelBust, setModelBust] = useState<string>('91');
  const [modelWaist, setModelWaist] = useState<string>('73');
  const [modelHips, setModelHips] = useState<string>('100');
  
  const [negativePrompt, setNegativePrompt] = useState<string>('');

  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [varyingIndex, setVaryingIndex] = useState<number | null>(null);
  
  // Context Management State
  const [contexts, setContexts] = useState<Record<string, PhotoshootContext>>({});
  const [selectedContext, setSelectedContext] = useState<string>('__new__');
  
  // Face Editor State
  const [isFaceEditorOpen, setIsFaceEditorOpen] = useState<boolean>(false);
  const [imageToEdit, setImageToEdit] = useState<ImageFile | null>(null);


  // --- CONTEXT MANAGEMENT ---

  // Load contexts from localStorage on initial render
  useEffect(() => {
    try {
      const savedContexts = localStorage.getItem(CONTEXT_STORAGE_KEY);
      if (savedContexts) {
        setContexts(JSON.parse(savedContexts));
      }
    } catch (e) {
      console.error("Failed to load contexts from localStorage", e);
    }
  }, []);

  // Function to gather all current settings into an object
  const gatherCurrentContext = () => ({
    backgroundDescription, backgroundSeason, backgroundColor, backgroundStyle, backgroundBlur, lightingType,
    numImages, imageResolution, aspectRatio, photoshootStyle, cameraAngles, 
    dressLength, mannequinStandType, composition, modelMannequinLayout, modelAge, modelEthnicity, 
    modelGender, modelHairStyle, modelHairColor, modelHeight, modelWeight, 
    modelBust, modelWaist, modelHips, negativePrompt,
  });

  // Function to apply a context object to the state
  const applyContext = (context: PhotoshootContext | null) => {
    // If context is null, reset to default state
    const s = context || {
      backgroundDescription: '', backgroundSeason: 'Any', backgroundColor: '',
      backgroundStyle: 'Automatic', backgroundBlur: 'Medium', lightingType: 'Automatic', numImages: 5,
      imageResolution: '4K', aspectRatio: '9:16', photoshootStyle: 'Elegant Fashion',
      cameraAngles: ['Automatic'], dressLength: 'As specified', mannequinStandType: 'Automatic',
      composition: { modelAndMannequin: 5, modelOnly: 0, mannequinOnly: 0 },
      modelMannequinLayout: 'Automatic',
      modelAge: '25', modelEthnicity: 'Asian', modelGender: 'Female',
      modelHairStyle: '', modelHairColor: '', modelHeight: '165',
      modelWeight: '55', modelBust: '91', modelWaist: '73', modelHips: '100',
      negativePrompt: '',
    };
    
    setBackgroundDescription(s.backgroundDescription);
    setBackgroundSeason(s.backgroundSeason);
    setBackgroundColor(s.backgroundColor || '');
    setBackgroundStyle(s.backgroundStyle || 'Automatic');
    setBackgroundBlur(s.backgroundBlur || 'Medium');
    setLightingType(s.lightingType || 'Automatic');
    setNumImages(s.numImages);
    setImageResolution(s.imageResolution);
    // Backward compatibility: Remap old '3:4' value if found in a saved context.
    setAspectRatio(s.aspectRatio === '3:4' ? '9:16' : s.aspectRatio);
    setPhotoshootStyle(s.photoshootStyle);
    setCameraAngles(s.cameraAngles);
    setDressLength(s.dressLength);
    setMannequinStandType(s.mannequinStandType);
    setComposition(s.composition || { modelAndMannequin: s.numImages, modelOnly: 0, mannequinOnly: 0 }); // Handle legacy saves
    setModelMannequinLayout(s.modelMannequinLayout || 'Automatic');
    setModelAge(s.modelAge);
    setModelEthnicity(s.modelEthnicity);
    setModelGender(s.modelGender);
    setModelHairStyle(s.modelHairStyle);
    setModelHairColor(s.modelHairColor);
    setModelHeight(s.modelHeight);
    setModelWeight(s.modelWeight);
    setModelBust(s.modelBust);
    setModelWaist(s.modelWaist);
    setModelHips(s.modelHips);
    setNegativePrompt(s.negativePrompt || '');

    // Clear file inputs when loading a context
    setFaceImage(null);
    setProductImage(null);
    setProductImageBack(null); // Clear back product image
    setAccessoryImages([]);
    setBackgroundImage(null);
  };
  
  // Handle changing the selected context from the dropdown
  useEffect(() => {
    if (selectedContext === '__new__') {
      applyContext(null);
    } else if (contexts[selectedContext]) {
      applyContext(contexts[selectedContext]);
    }
  }, [selectedContext, contexts]);
  
  const handleSaveContext = () => {
    const name = prompt("Nhập tên cho bối cảnh này:", "Bối cảnh chụp ảnh mới");
    if (name && name.trim()) {
      const newContext = gatherCurrentContext();
      const updatedContexts = { ...contexts, [name.trim()]: newContext };
      setContexts(updatedContexts);
      setSelectedContext(name.trim());
      localStorage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify(updatedContexts));
      alert(`Đã lưu bối cảnh "${name.trim()}"!`);
    }
  };

  const handleDeleteContext = (name: string) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa bối cảnh "${name}"?`)) {
      const updatedContexts = { ...contexts };
      delete updatedContexts[name];
      setContexts(updatedContexts);
      localStorage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify(updatedContexts));
      if (selectedContext === name) {
        setSelectedContext('__new__');
      }
    }
  };


  // --- CORE LOGIC & HANDLERS ---
  
  const handleNumImagesChange = (newNumImages: number) => {
    setNumImages(newNumImages);
    // When the user manually changes the total number of images, reset the composition
    // to match, preventing an invalid state. This avoids a conflicting useEffect.
    setComposition({ modelAndMannequin: newNumImages, modelOnly: 0, mannequinOnly: 0 });
  };

  const handleCameraAngleChange = (angle: string) => {
    if (angle === 'Automatic') {
      setCameraAngles(['Automatic']);
      return;
    }
    setCameraAngles(prev => {
      const newAngles = prev.filter(a => a !== 'Automatic');
      if (newAngles.includes(angle)) {
        const filtered = newAngles.filter(a => a !== angle);
        return filtered.length > 0 ? filtered : ['Automatic'];
      } else {
        return [...newAngles, angle];
      }
    });
  };

  const handleCompositionChange = (type: keyof typeof composition, value: string) => {
    const numValue = parseInt(value, 10);
    if (isNaN(numValue) || numValue < 0) return;
    setComposition(prev => ({ ...prev, [type]: numValue }));
  };

  const totalComposition = composition.modelAndMannequin + composition.modelOnly + composition.mannequinOnly;
  const isCompositionInvalid = totalComposition !== numImages;


  const handleGenerate = useCallback(async () => {
    if (!faceImage || !productImage) {
      setError('Vui lòng tải lên ảnh gương mặt và ảnh sản phẩm thời trang để tiếp tục.');
      return;
    }
    if (isCompositionInvalid) {
      setError(`Tổng phân bổ bố cục (${totalComposition}) phải bằng tổng số lượng ảnh (${numImages}).`);
      return;
    }

    setIsLoading(true);
    setError(null);
    setGeneratedImages([]);

    const currentParams = {
        faceImage: faceImage.file,
        productImage: productImage.file,
        productImageBack: productImageBack?.file, // Include back product image
        accessoryImages: accessoryImages.map(f => f.file),
        backgroundImage: backgroundImage?.file,
        backgroundDescription, backgroundSeason, backgroundColor, backgroundStyle, backgroundBlur, lightingType,
        numImages, composition,
        imageResolution, aspectRatio, photoshootStyle, cameraAngles,
        dressLength, mannequinStandType, modelMannequinLayout, modelAge, modelEthnicity,
        modelGender, modelHairStyle, modelHairColor, modelHeight,
        modelWeight, modelBust, modelWaist, modelHips,
        negativePrompt,
    };

    try {
      const result = await generateFashionPhotos(currentParams);
      setGeneratedImages(result);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  }, [
      faceImage, productImage, productImageBack, accessoryImages, backgroundImage, backgroundDescription, 
      backgroundSeason, backgroundColor, backgroundStyle, backgroundBlur, lightingType,
      numImages, composition, isCompositionInvalid, imageResolution, aspectRatio, photoshootStyle, 
      cameraAngles, dressLength, mannequinStandType, modelMannequinLayout, modelAge, modelEthnicity, modelGender, modelHairStyle, modelHairColor,
      modelHeight, modelWeight, modelBust, modelWaist, modelHips, negativePrompt
  ]);
  
  const handleGenerateVariation = async (indexToVary: number) => {
    if (varyingIndex !== null) return; // Don't allow multiple variation requests at once

    setVaryingIndex(indexToVary);
    setError(null);

    try {
      const paramsToVary = generatedImages[indexToVary].params;
      const newImage = await generateSingleVariation(paramsToVary);
      
      setGeneratedImages(prev => {
          const newImages = [...prev];
          // Insert the new image with its params right after the source image
          newImages.splice(indexToVary + 1, 0, newImage);
          return newImages;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred during variation generation.');
    } finally {
      setVaryingIndex(null);
    }
  };


  const handleImageEdited = (index: number, newImageUrl: string) => {
    setGeneratedImages(prevImages => {
      const updatedImages = [...prevImages];
      updatedImages[index] = { ...updatedImages[index], src: newImageUrl };
      return updatedImages;
    });
  };

  const handleOpenFaceEditor = (file: ImageFile) => {
    setImageToEdit(file);
    setIsFaceEditorOpen(true);
  };
  
  const handleCloseFaceEditor = () => {
    setIsFaceEditorOpen(false);
    setImageToEdit(null);
  };

  const handleFaceImageEdited = (newImageFile: ImageFile) => {
    setFaceImage(newImageFile);
    handleCloseFaceEditor();
  };


  const isGenerateDisabled = isLoading || !faceImage || !productImage || cameraAngles.length === 0 || isCompositionInvalid || varyingIndex !== null;

  const cameraAngleOptions = [
    { value: 'Automatic', label: 'Tự động (Thay đổi)' },
    { value: 'Full-Body', label: 'Toàn thân' },
    { value: 'Medium Shot', label: 'Trung cảnh' },
    { value: 'Close-Up', label: 'Cận cảnh' },
    { value: 'Eye-Level Shot', label: 'Góc ngang tầm mắt' },
    { value: 'Low-Angle Shot', label: 'Góc máy thấp' },
    { value: 'High-Angle Shot', label: 'Góc máy cao' },
  ];
  
    const aspectRatioOptions = [
        { value: '9:16', label: 'Dọc' },
        { value: '1:1', label: 'Vuông' },
        { value: '16:9', label: 'Ngang' },
    ];

    const getAspectRatioPreviewStyle = (ratio: string): React.CSSProperties => {
        const maxSize = 40; // pixels
        switch (ratio) {
        case '9:16': return { height: `${maxSize}px`, width: `${(maxSize * 9) / 16}px` };
        case '1:1': return { height: `${maxSize}px`, width: `${maxSize}px` };
        case '16:9': return { width: `${maxSize}px`, height: `${(maxSize * 9) / 16}px` };
        default: return {};
        }
    };


  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 font-sans">
      <style>{`
          @keyframes fade-in-fast { from { opacity: 0; } to { opacity: 1; } }
          .animate-fade-in-fast { animation: fade-in-fast 0.3s ease-out forwards; }
      `}</style>
      <div className="container mx-auto px-4 py-8">
        <header className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white">Nhiếp Ảnh Gia Thời Trang AI</h1>
          <p className="text-lg md:text-xl text-gray-400 mt-2">Tạo ra những bức ảnh thời trang siêu thực với các tài sản tùy chỉnh của bạn.</p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Controls Panel */}
          <div className="bg-gray-800 p-6 rounded-lg shadow-2xl border border-gray-700">
            <h2 className="text-2xl font-semibold mb-6 border-b border-gray-600 pb-3">Tùy Chỉnh Buổi Chụp Ảnh Của Bạn</h2>
            
            {/* --- CONTEXT MANAGEMENT UI --- */}
            <div className="mb-6">
                <h3 className="text-lg font-medium mb-2 text-gray-300">Quản lý Bối cảnh</h3>
                <div className="p-4 border border-gray-700 rounded-lg space-y-3 bg-gray-900/50">
                    <div className="flex items-center gap-2">
                        <select
                            id="savedContexts"
                            value={selectedContext}
                            onChange={(e) => setSelectedContext(e.target.value)}
                            className="flex-grow p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 transition-colors"
                            disabled={isLoading}
                            aria-label="Tải bối cảnh đã lưu"
                        >
                            <option value="__new__">✨ Buổi chụp ảnh mới</option>
                            {Object.keys(contexts).map(name => (
                                <option key={name} value={name}>{name}</option>
                            ))}
                        </select>
                        {selectedContext !== '__new__' && (
                            <button
                                onClick={() => handleDeleteContext(selectedContext)}
                                className="p-3 bg-red-800 hover:bg-red-700 rounded-md transition-colors disabled:opacity-50"
                                title="Xóa bối cảnh này"
                                disabled={isLoading}
                                aria-label="Xóa bối cảnh đã chọn"
                            >
                                <TrashIcon className="w-5 h-5" />
                            </button>
                        )}
                    </div>
                    <button
                        onClick={handleSaveContext}
                        disabled={isLoading}
                        className="w-full py-2 px-4 text-base font-bold rounded-md transition-all duration-300 bg-teal-700 text-white hover:bg-teal-600 disabled:bg-gray-600"
                    >
                        Lưu bối cảnh hiện tại...
                    </button>
                </div>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <ImageUploader 
                    label="Gương Mặt Người Mẫu (Bắt buộc)" 
                    onFileSelect={setFaceImage} 
                    onEdit={handleOpenFaceEditor}
                />
                <ImageUploader label="Sản Phẩm Thời Trang (Mặt trước - Bắt buộc)" onFileSelect={setProductImage} />
              </div>
              {/* New ImageUploader for back product image */}
              <ImageUploader label="Sản Phẩm Thời Trang (Mặt sau - Tùy chọn)" onFileSelect={setProductImageBack} />

              <ImageUploader label="Phụ Kiện (Tùy chọn)" onFileSelect={setAccessoryImages} multiple />
              
              <div>
                <h3 className="text-lg font-medium mb-2 text-gray-300">Thông Tin Người Mẫu (Tùy chọn)</h3>
                <div className="p-4 border border-gray-700 rounded-lg space-y-4 bg-gray-900/50">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label htmlFor="modelAge" className="block text-sm font-medium text-gray-400 mb-1">Tuổi</label>
                            <input type="number" id="modelAge" value={modelAge} onChange={e => setModelAge(e.target.value)} placeholder="ví dụ: 25" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                        </div>
                        <div>
                            <label htmlFor="modelEthnicity" className="block text-sm font-medium text-gray-400 mb-1">Sắc Tộc</label>
                            <select id="modelEthnicity" value={modelEthnicity} onChange={e => setModelEthnicity(e.target.value)} className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading}>
                                <option value="As specified by face">Theo ảnh gương mặt</option>
                                <option value="Asian">Châu Á</option>
                                <option value="Black">Da đen</option>
                                <option value="Caucasian">Da trắng</option>
                                <option value="Hispanic/Latino">La-tinh</option>
                                <option value="Middle Eastern">Trung Đông</option>
                                <option value="South Asian">Nam Á</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="modelHairStyle" className="block text-sm font-medium text-gray-400 mb-1">Kiểu Tóc</label>
                            <input type="text" id="modelHairStyle" value={modelHairStyle} onChange={e => setModelHairStyle(e.target.value)} placeholder="ví dụ: Tóc bob ngang vai" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="modelGender" className="block text-sm font-medium text-gray-400 mb-1">Giới tính</label>
                            <select id="modelGender" value={modelGender} onChange={e => setModelGender(e.target.value)} className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading}>
                                <option value="Female">Nữ</option>
                                <option value="Male">Nam</option>
                                <option value="Non-binary">Phi nhị phân</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="modelHairColor" className="block text-sm font-medium text-gray-400 mb-1">Màu Tóc</label>
                            <input type="text" id="modelHairColor" value={modelHairColor} onChange={e => setModelHairColor(e.target.value)} placeholder="ví dụ: Nâu sô cô la" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                        </div>
                    </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="modelHeight" className="block text-sm font-medium text-gray-400 mb-1">Chiều cao (cm)</label>
                            <input type="number" id="modelHeight" value={modelHeight} onChange={e => setModelHeight(e.target.value)} placeholder="ví dụ: 175" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                        </div>
                        <div>
                            <label htmlFor="modelWeight" className="block text-sm font-medium text-gray-400 mb-1">Cân nặng (kg)</label>
                            <input type="number" id="modelWeight" value={modelWeight} onChange={e => setModelWeight(e.target.value)} placeholder="ví dụ: 58" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1">Số đo 3 vòng (Ngực - Eo - Hông, cm)</label>
                        <div className="grid grid-cols-3 gap-2">
                            <input type="number" value={modelBust} onChange={e => setModelBust(e.target.value)} placeholder="Ngực" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                            <input type="number" value={modelWaist} onChange={e => setModelWaist(e.target.value)} placeholder="Eo" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                            <input type="number" value={modelHips} onChange={e => setModelHips(e.target.value)} placeholder="Hông" className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm" disabled={isLoading} />
                        </div>
                    </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2 text-gray-300">Phông Nền (Tùy chọn)</h3>
                <div className="p-4 border-2 border-dashed border-gray-600 rounded-lg space-y-4">
                  <ImageUploader label="Tải Lên Ảnh Nền" onFileSelect={setBackgroundImage} />
                  <div className="flex items-center">
                    <div className="flex-grow border-t border-gray-600"></div>
                    <span className="flex-shrink mx-4 text-gray-500">HOẶC MÔ TẢ</span>
                    <div className="flex-grow border-t border-gray-600"></div>
                  </div>
                  <textarea
                    value={backgroundDescription}
                    onChange={(e) => setBackgroundDescription(e.target.value)}
                    placeholder="Mô tả cảnh nền (ví dụ: 'Một shop váy thời trang công sở'). Nếu để trống, AI sẽ tự tạo."
                    className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200 resize-none h-24"
                    disabled={isLoading}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="backgroundColor" className="block text-sm font-medium text-gray-400 mb-1">Màu Sắc Chủ Đạo</label>
                        <input
                            type="text"
                            id="backgroundColor"
                            value={backgroundColor}
                            onChange={(e) => setBackgroundColor(e.target.value)}
                            placeholder="ví dụ: be ấm, #F5F5DC"
                            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md text-sm"
                            disabled={isLoading}
                        />
                    </div>
                    <div>
                      <label htmlFor="season" className="block text-sm font-medium text-gray-400 mb-1">Mùa</label>
                      <select
                        id="season"
                        value={backgroundSeason}
                        onChange={(e) => setBackgroundSeason(e.target.value)}
                        className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                        disabled={isLoading}
                      >
                        <option value="Any">Bất kỳ</option>
                        <option value="Spring">Xuân</option>
                        <option value="Summer">Hạ</option>
                        <option value="Autumn">Thu</option>
                        <option value="Winter">Đông</option>
                      </select>
                    </div>
                    <div>
                        <label htmlFor="backgroundStyle" className="block text-sm font-medium text-gray-400 mb-1">Phong Cách Nền</label>
                        <select
                            id="backgroundStyle"
                            value={backgroundStyle}
                            onChange={(e) => setBackgroundStyle(e.target.value)}
                            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 transition duration-200"
                            disabled={isLoading}
                        >
                            <option value="Automatic">Tự động (Theo mô tả)</option>
                            <option value="Urban">Đô thị / Đường phố</option>
                            <option value="Minimalist">Tối giản</option>
                            <option value="Nature">Thiên nhiên</option>
                            <option value="Abstract">Trừu tượng</option>
                            <option value="Studio Set">Studio / Phông trơn</option>
                        </select>
                     </div>
                     <div>
                        <label htmlFor="backgroundBlur" className="block text-sm font-medium text-gray-400 mb-1">Mức Độ Mờ Nền</label>
                        <select
                            id="backgroundBlur"
                            value={backgroundBlur}
                            onChange={(e) => setBackgroundBlur(e.target.value)}
                            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 transition duration-200"
                            disabled={isLoading}
                        >
                            <option value="Low">Nhẹ</option>
                            <option value="Medium">Vừa</option>
                            <option value="High">Mạnh</option>
                        </select>
                     </div>
                     <div className="md:col-span-2">
                        <label htmlFor="lightingType" className="block text-sm font-medium text-gray-400 mb-1">Loại Ánh Sáng</label>
                        <select
                            id="lightingType"
                            value={lightingType}
                            onChange={(e) => setLightingType(e.target.value)}
                            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 transition duration-200"
                            disabled={isLoading}
                        >
                            <option value="Automatic">Tự động</option>
                            <option value="Studio">Ánh sáng Studio</option>
                            <option value="Natural">Ánh sáng Tự nhiên</option>
                            <option value="Dramatic">Kịch tính</option>
                            <option value="Clear White">Ánh sáng Trắng Trong Trẻo</option>
                        </select>
                     </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="numImages" className="block text-lg font-medium text-gray-300 mb-2">Số Lượng Ảnh</label>
                  <select
                    id="numImages"
                    value={numImages}
                    onChange={(e) => handleNumImagesChange(Number(e.target.value))}
                    className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                    disabled={isLoading}
                  >
                    <option value={5}>5 Ảnh</option>
                    <option value={10}>10 Ảnh</option>
                    <option value={15}>15 Ảnh</option>
                  </select>
                </div>
                <div>
                  <label className="block text-lg font-medium text-gray-300 mb-2">
                    Phân Bổ Bố Cục
                    <span className={`ml-2 font-mono text-sm ${isCompositionInvalid ? 'text-red-400' : 'text-gray-400'}`}>
                      (Tổng: {totalComposition}/{numImages})
                    </span>
                  </label>
                   {isCompositionInvalid && <p className="text-xs text-red-400 -mt-2 mb-2">Tổng số lượng phải bằng {numImages}.</p>}
                  <div className="p-3 border border-gray-700 rounded-md space-y-2 bg-gray-900/50">
                    <div className="grid grid-cols-3 items-center gap-2">
                        <label htmlFor="comp-both" className="text-sm text-gray-400 col-span-2" title="Số lượng ảnh có cả người mẫu và ma-nơ-canh.">Người mẫu & Ma-nơ-canh</label>
                        <input type="number" id="comp-both" value={composition.modelAndMannequin} onChange={e => handleCompositionChange('modelAndMannequin', e.target.value)} min="0" className="w-full p-1 bg-gray-700 border border-gray-600 rounded-md text-sm text-center" disabled={isLoading} />
                    </div>
                    <div className="grid grid-cols-3 items-center gap-2">
                        <label htmlFor="comp-model" className="text-sm text-gray-400 col-span-2" title="Số lượng ảnh chỉ có người mẫu.">Chỉ Người mẫu</label>
                        <input type="number" id="comp-model" value={composition.modelOnly} onChange={e => handleCompositionChange('modelOnly', e.target.value)} min="0" className="w-full p-1 bg-gray-700 border border-gray-600 rounded-md text-sm text-center" disabled={isLoading} />
                    </div>
                    <div className="grid grid-cols-3 items-center gap-2">
                        <label htmlFor="comp-mannequin" className="text-sm text-gray-400 col-span-2" title="Số lượng ảnh chỉ có ma-nơ-canh.">Chỉ Ma-nơ-canh</label>
                        <input type="number" id="comp-mannequin" value={composition.mannequinOnly} onChange={e => handleCompositionChange('mannequinOnly', e.target.value)} min="0" className="w-full p-1 bg-gray-700 border border-gray-600 rounded-md text-sm text-center" disabled={isLoading} />
                    </div>
                    {composition.modelAndMannequin > 0 && (
                        <div className="pt-2 border-t border-gray-700/50">
                            <label htmlFor="layout" className="text-sm text-gray-400 mb-1 block">Bố cục Người mẫu & Ma-nơ-canh</label>
                            <select
                                id="layout"
                                value={modelMannequinLayout}
                                onChange={(e) => setModelMannequinLayout(e.target.value)}
                                className="w-full p-2 bg-gray-700 border border-gray-600 rounded-md text-sm"
                                disabled={isLoading}
                            >
                                <option value="Automatic">Tự động (AI đề xuất)</option>
                                <option value="Side-by-Side">Song song</option>
                                <option value="Model Focused">Tập trung vào Người mẫu</option>
                                <option value="Interactive">Tương tác</option>
                            </select>
                        </div>
                    )}
                  </div>
                </div>
              </div>

               <div>
                    <label className="block text-lg font-medium text-gray-300 mb-2">Góc Máy (chọn một hoặc nhiều)</label>
                    <div className="flex flex-wrap gap-2">
                        {cameraAngleOptions.map(option => (
                            <button
                                key={option.value}
                                onClick={() => handleCameraAngleChange(option.value)}
                                disabled={isLoading}
                                className={`px-4 py-2 text-sm rounded-full transition-colors duration-200 ${
                                    cameraAngles.includes(option.value)
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                                }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>
                
                <div>
                    <label className="block text-lg font-medium text-gray-300 mb-2">Tỷ Lệ Khung Hình</label>
                    <div className="grid grid-cols-3 gap-3">
                        {aspectRatioOptions.map(option => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => setAspectRatio(option.value)}
                                disabled={isLoading}
                                className={`p-3 rounded-lg border-2 text-center transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500
                                ${aspectRatio === option.value ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-gray-700 border-gray-600 hover:border-indigo-500 text-gray-300'}
                                ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}
                                `}
                                aria-pressed={aspectRatio === option.value}
                            >
                                <div className="flex flex-col items-center justify-between h-full space-y-2">
                                    <div className="h-12 w-full flex items-center justify-center">
                                        <div style={getAspectRatioPreviewStyle(option.value)} className={`rounded-sm transition-colors ${aspectRatio === option.value ? 'bg-white/50' : 'bg-gray-500'}`}></div>
                                    </div>
                                    <div>
                                        <div className="font-semibold text-sm leading-tight">{option.value}</div>
                                        <div className="text-xs text-gray-400 leading-tight">{option.label}</div>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                    <label htmlFor="style" className="block text-lg font-medium text-gray-300 mb-2">Phong Cách Chụp Ảnh</label>
                    <select
                      id="style"
                      value={photoshootStyle}
                      onChange={(e) => setPhotoshootStyle(e.target.value)}
                      className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                      disabled={isLoading}
                    >
                      <option value="Elegant Fashion">Thời Trang Thanh Lịch (Mặc định)</option>
                      <option value="Minimalist">Tối giản</option>
                      <option value="Vintage">Cổ điển</option>
                      <option value="Avant-Garde">Tiên phong</option>
                      <option value="Streetwear">Đường phố</option>
                      <option value="Bohemian">Bohemian</option>
                    </select>
                  </div>
                <div>
                  <label htmlFor="dressLength" className="block text-lg font-medium text-gray-300 mb-2">Độ Dài Váy</label>
                  <select
                    id="dressLength"
                    value={dressLength}
                    onChange={(e) => setDressLength(e.target.value)}
                    className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                    disabled={isLoading}
                  >
                    <option value="As specified">Theo ảnh gốc</option>
                    <option value="Short">Ngắn</option>
                    <option value="Knee-length">Ngang gối</option>
                    <option value="Long">Dài</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                  <label htmlFor="resolution" className="block text-lg font-medium text-gray-300 mb-2">Độ Phân Giải Ảnh</label>
                  <select
                    id="resolution"
                    value={imageResolution}
                    onChange={(e) => setImageResolution(e.target.value)}
                    className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                    disabled={isLoading}
                  >
                    <option value="4K">4K ({resolutionDimensions['4K'][aspectRatio]})</option>
                    <option value="8K">8K ({resolutionDimensions['8K'][aspectRatio]})</option>
                  </select>
                </div>
                 <div>
                  <label htmlFor="mannequinStand" className="block text-lg font-medium text-gray-300 mb-2">Chân Ma-nơ-canh</label>
                  <select
                    id="mannequinStand"
                    value={mannequinStandType}
                    onChange={(e) => setMannequinStandType(e.target.value)}
                    className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200"
                    disabled={isLoading}
                  >
                    <option value="Automatic">Tự động (AI chọn)</option>
                    <option value="Metal">Chân kim loại</option>
                    <option value="Wooden">Chân gỗ</option>
                  </select>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2 text-gray-300">Nâng cao</h3>
                <div className="p-4 border border-gray-700 rounded-lg space-y-4 bg-gray-900/50">
                   <div>
                        <label htmlFor="negativePrompt" className="block text-sm font-medium text-gray-400 mb-1">Negative Prompt (Thành phần không mong muốn)</label>
                        <textarea
                            id="negativePrompt"
                            value={negativePrompt}
                            onChange={(e) => setNegativePrompt(e.target.value)}
                            placeholder="ví dụ: mờ, hoạt hình, thừa ngón tay, ánh sáng xấu..."
                            className="w-full p-3 bg-gray-700 border border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200 resize-none h-20"
                            disabled={isLoading}
                        />
                   </div>
                </div>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerateDisabled}
                className={`w-full py-4 px-6 text-lg font-bold rounded-lg transition-all duration-300 flex items-center justify-center
                  ${isGenerateDisabled
                    ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    : 'bg-indigo-600 text-white hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 transform hover:scale-105'
                  }`}
              >
                {isLoading ? (
                  <>
                    <SpinnerIcon />
                    Đang tạo...
                  </>
                ) : (
                  'Tạo Ảnh'
                )}
              </button>
            </div>
          </div>

          {/* Results Panel */}
          <div className="bg-gray-800 p-6 rounded-lg shadow-2xl border border-gray-700 flex flex-col min-h-[500px]">
             <div className="flex items-center justify-between mb-6 border-b border-gray-600 pb-3">
                 <h2 className="text-2xl font-semibold">Thư Viện Ảnh Đã Tạo</h2>
            </div>
            <div className="flex-grow flex items-center justify-center">
              {error && (
                <div className="bg-red-900/50 border border-red-500 text-red-300 px-4 py-3 rounded-lg text-center" role="alert">
                  <strong className="font-bold">Đã xảy ra lỗi: </strong>
                  <span className="block sm:inline">{error}</span>
                </div>
              )}
              {isLoading && !generatedImages.length && (
                 <div className="text-center text-gray-400">
                    <SpinnerIcon className="w-12 h-12 mx-auto mb-4" />
                    <p className="text-lg">Đang tạo buổi chụp ảnh thời trang của bạn... việc này có thể mất một chút thời gian.</p>
                 </div>
              )}
              {!isLoading && !generatedImages.length && !error && (
                <p className="text-gray-500 text-center">Ảnh của bạn sẽ xuất hiện ở đây.</p>
              )}
              <GeneratedImageGallery 
                images={generatedImages} 
                onImageEdited={handleImageEdited}
                onGenerateVariation={handleGenerateVariation}
                varyingIndex={varyingIndex}
              />
            </div>
          </div>
        </main>
      </div>
      {isFaceEditorOpen && imageToEdit && (
        <FaceEditorModal
          imageFile={imageToEdit}
          onClose={handleCloseFaceEditor}
          onSave={handleFaceImageEdited}
        />
      )}
    </div>
  );
};

export default App;