
import { GenerateParams } from './services/geminiService';

export interface ImageFile {
  file: File;
  previewUrl: string;
}

export type CompositionType = 'modelAndMannequin' | 'modelOnly' | 'mannequinOnly';

// Parameters required to regenerate a single, specific image.
// This includes the original batch parameters plus specifics for that image.
export type IndividualGenerateParams = Omit<GenerateParams, 'numImages' | 'composition' | 'cameraAngles'> & {
  cameraAngle: string;
  compositionType: CompositionType;
  modelMannequinLayout: string;
  // Store the base64 background part to avoid re-generating or re-uploading it for variations.
  backgroundPart: { inlineData: { mimeType: string; data: string } } | null;
  negativePrompt?: string;
  modelAge?: string;
  modelEthnicity?: string;
  modelGender?: string;
  modelHairStyle?: string;
  modelHairColor?: string;
  modelHeight?: string;
  modelWeight?: string;
  modelBust?: string;
  modelWaist?: string;
  modelHips?: string;
};


// The data structure for a single generated image in the gallery.
export interface GeneratedImage {
  src: string;
  params: IndividualGenerateParams;
}