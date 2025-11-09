
import { GoogleGenAI, Modality } from "@google/genai";
import { fileToBase64 } from "../utils/fileUtils";
import { CompositionType, GeneratedImage, IndividualGenerateParams } from "../types";

export interface GenerateParams {
  faceImage: File;
  productImage: File;
  productImageBack?: File; // New optional field for the back view of the product
  accessoryImages: File[];
  backgroundImage?: File;
  backgroundDescription: string;
  backgroundSeason: string;
  backgroundColor: string;
  backgroundStyle: string;
  backgroundBlur: string;
  lightingType: string;
  numImages: number;
  composition: {
    modelAndMannequin: number;
    modelOnly: number;
    mannequinOnly: number;
  };
  imageResolution: string;
  aspectRatio: string;
  photoshootStyle: string;
  cameraAngles: string[];
  dressLength: string;
  mannequinStandType: string;
  modelMannequinLayout: string;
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
  negativePrompt?: string;
  isVariationRequest?: boolean;
}

export interface EditImageParams {
  imageBase64: string;
  mimeType: string;
  prompt: string;
}

const resolutionDimensions: Record<string, Record<string, string>> = {
  '4K': {
    '16:9': '3840x2160',
    '9:16': '2160x3840',
    '1:1': '3840x3840',
  },
  '8K': {
    '16:9': '7680x4320',
    '9:16': '4320x7680',
    '1:1': '7680x3840',
  }
};

const DEFAULT_NEGATIVE_PROMPT_CONTENT = "blurry, low quality, bad anatomy, unrealistic pose, extra arms, extra legs, missing limbs, deformed hands, bad hands, extra fingers, wrong body proportion, distorted face, messy hair, open mouth, weird smile, overly sexy, nsfw, underwear visible, see-through clothes, unprofessional lighting, low contrast, watermark, text, frame, cropped body, cartoon style, 3d render, bad fabric texture, incorrect color tone, unnatural shadow";

const handleApiError = (error: unknown, context: string): Error => {
    console.error(`Error during ${context}:`, error);
    const errorMessage = error instanceof Error ? error.message : String(error);

    let userFriendlyMessage = `Đã xảy ra lỗi không mong muốn trong quá trình ${context}.`;

    if (errorMessage.toLowerCase().includes('api key')) {
        userFriendlyMessage = 'API Key không hợp lệ hoặc bị thiếu. Vui lòng đảm bảo bạn đã cấu hình chính xác.';
    } else if (errorMessage.toLowerCase().includes('safety')) {
        userFriendlyMessage = `Quá trình tạo ảnh bị chặn do cài đặt an toàn trong lúc ${context}. Vui lòng điều chỉnh đầu vào của bạn.`;
    } else if (errorMessage.includes('400')) { // Bad Request
        userFriendlyMessage = `Yêu cầu không hợp lệ trong lúc ${context}. Vui lòng kiểm tra các tệp đã tải lên và cài đặt.`;
    } else if (errorMessage.toLowerCase().includes('network') || errorMessage.toLowerCase().includes('failed to fetch')) {
        userFriendlyMessage = `Đã xảy ra lỗi mạng. Vui lòng kiểm tra kết nối internet của bạn và thử lại.`;
    } else if (errorMessage.toLowerCase().includes('no image data')) {
        userFriendlyMessage = `Mô hình AI không trả về ảnh cho ${context}. Đây có thể là sự cố tạm thời.`;
    }

    return new Error(userFriendlyMessage);
};

const getAccessoryInstructions = (accessoryFiles: File[], compositionType: CompositionType): string => {
    if (accessoryFiles.length === 0) {
      return 'No accessories are to be worn.';
    }
  
    const isMannequin = compositionType === 'mannequinOnly';
    const subject = isMannequin ? 'mannequin' : 'model';
    const possessive = isMannequin ? 'its' : "the model's";


    const instructions = accessoryFiles.map(file => {
      const name = file.name.toLowerCase();
      if (name.includes('bag') || name.includes('purse') || name.includes('handbag')) {
        return isMannequin
            ? `Position the handbag from the accessory image elegantly, either on the ${subject}'s arm or placed near its base.`
            : `Place the handbag from the accessory image naturally in the ${subject}'s hand or over their shoulder.`;
      }
      if (name.includes('necklace') || name.includes('pendant') || name.includes('choker')) {
        return `Wear the necklace from the accessory image around the ${subject}'s neck.`;
      }
      if (name.includes('earring')) {
        return isMannequin
            ? `If the mannequin has visible, detailed ears, wear the earrings from the accessory image. If not, omit them.`
            : `Wear the earrings from the accessory image on the ${subject}'s ears.`;
      }
      if (name.includes('shoe') || name.includes('heel') || name.includes('boot') || name.includes('sandal')) {
        return `The ${subject} should be wearing the shoes from the accessory image on ${possessive} feet.`;
      }
      if (name.includes('hat') || name.includes('cap') || name.includes('beanie')) {
        return `Wear the hat from the accessory image on the ${subject}'s head.`;
      }
      if (name.includes('glasses') || name.includes('sunglasses')) {
        return isMannequin
            ? `If the mannequin's head is shaped to naturally support them, wear the glasses from the accessory image. If it would look unnatural, omit them.`
            : `Wear the glasses from the accessory image on the ${subject}'s face or perched on their head.`;
      }
      if (name.includes('watch') || name.includes('bracelet')) {
        return `Wear the watch or bracelet from the accessory image on the ${subject}'s wrist.`;
      }
      if (name.includes('belt')) {
          return `Wear the belt from the accessory image around the ${subject}'s waist, fitting with the outfit.`;
      }
      if (name.includes('scarf')) {
          return `Drape the scarf from the accessory image around the ${subject}'s neck or shoulders.`;
      }
      // Generic fallback for unrecognized accessory names
      return `Apply the accessory from the image named '${file.name}' to the ${subject} in a natural and appropriate way.`;
    });
  
    // Use a Set to ensure instructions for similar items aren't duplicated
    const uniqueInstructions = [...new Set(instructions)];
  
    return `Apply the provided accessories following these specific instructions:
    - ${uniqueInstructions.join('\n    - ')}`;
};

// FIX: Define the getDemographicsInstruction function to provide model demographic details to the prompt.
const getDemographicsInstruction = (demographics: {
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
}) => {
    let instruction = '';
    const details: string[] = [];

    if (demographics.modelAge && demographics.modelAge.trim() !== '') details.push(`Tuổi: ${demographics.modelAge}`);
    if (demographics.modelEthnicity && demographics.modelEthnicity !== 'As specified by face' && demographics.modelEthnicity.trim() !== '') details.push(`Sắc tộc: ${demographics.modelEthnicity}`);
    if (demographics.modelGender && demographics.modelGender.trim() !== '') details.push(`Giới tính: ${demographics.modelGender}`);
    if (demographics.modelHairStyle && demographics.modelHairStyle.trim() !== '') details.push(`Kiểu tóc: ${demographics.modelHairStyle}`);
    if (demographics.modelHairColor && demographics.modelHairColor.trim() !== '') details.push(`Màu tóc: ${demographics.modelHairColor}`);
    if (demographics.modelHeight && demographics.modelHeight.trim() !== '') details.push(`Chiều cao: ${demographics.modelHeight} cm`);
    if (demographics.modelWeight && demographics.modelWeight.trim() !== '') details.push(`Cân nặng: ${demographics.modelWeight} kg`);
    if (demographics.modelBust && demographics.modelWaist && demographics.modelHips &&
        demographics.modelBust.trim() !== '' && demographics.modelWaist.trim() !== '' && demographics.modelHips.trim() !== '') {
        details.push(`Số đo 3 vòng (cm): Ngực ${demographics.modelBust}, Eo ${demographics.modelWaist}, Hông ${demographics.modelHips}`);
    }

    if (details.length > 0) {
        instruction = `\n**RULE 1.1: THÔNG TIN VÀ ĐẶC ĐIỂM NGƯỜI MẪU (RẤT QUAN TRỌNG VỀ ĐỘ NHẤT QUÁN)**
        - Ngoại hình của người mẫu phải tuân thủ nghiêm ngặt các thông số kỹ thuật sau và phải **hoàn toàn nhất quán** trên tất cả các ảnh trong loạt ảnh. Không cho phép bất kỳ thay đổi nào trong các tính năng này.
        - Hồ sơ chi tiết:\n    - ${details.join('\n    - ')}`;
    }
    return instruction;
};

// FIX: Removed 'accessoryImages' from Omit as it is required by the function.
// FIX: Added 'cameraAngles' to the Omit type. The function expects a single 'cameraAngle' for building the prompt, not the array of angles, which resolves the type error at the call site.
const buildPrompt = (params: Omit<GenerateParams, 'faceImage' | 'productImage' | 'productImageBack' | 'backgroundImage' | 'numImages' | 'composition' | 'cameraAngles'> & { hasBackgroundImage: boolean, hasProductImageBack: boolean, cameraAngle: string, compositionType: CompositionType }): string => {
  const { 
    backgroundDescription, backgroundSeason, hasBackgroundImage, hasProductImageBack, cameraAngle, imageResolution,
    aspectRatio, photoshootStyle, dressLength, accessoryImages, mannequinStandType, compositionType,
    lightingType, modelMannequinLayout, negativePrompt,
    modelAge, modelEthnicity, modelGender, modelHairStyle, modelHairColor, modelHeight, modelWeight, modelBust, modelWaist, modelHips,
    isVariationRequest,
  } = params;

  const variationInstruction = isVariationRequest
    ? `**GHI CHÚ VỀ BIẾN THỂ:** Đây là yêu cầu tạo một bộ biến thể mới dựa trên lần tạo thành công trước đó. Trong khi tuân thủ tất cả các quy tắc cốt lõi, hãy giới thiệu những thay đổi tinh tế trong cách tạo dáng của người mẫu, bố cục nền và ánh sáng để tạo ra một bộ ảnh mới mẻ nhưng nhất quán.\n\n`
    : '';

  const specificResolution = resolutionDimensions[imageResolution]?.[aspectRatio] || (imageResolution === '8K' ? '7680x4320' : '3840x2160');
  const resolutionDetails = `${imageResolution} quality (${specificResolution} resolution)`;
  const backgroundInstruction = hasBackgroundImage
    ? "The background should be based on the provided 'background' image."
    : `The background should be a realistic rendering of the following description: '${backgroundDescription}'.`;
  const seasonInstruction = backgroundSeason !== 'Any' ? ` The overall atmosphere and lighting should reflect the ${backgroundSeason} season.` : '';
  const accessoryInstruction = getAccessoryInstructions(accessoryImages, compositionType);
  const demographicInstruction = getDemographicsInstruction({ modelAge, modelEthnicity, modelGender, modelHairStyle, modelHairColor, modelHeight, modelWeight, modelBust, modelWaist, modelHips });

    const getLightingInstruction = (type: string) => {
        switch (type) {
            case 'Studio': return 'The lighting on the subject must be professional, controlled studio lighting, as if from softboxes or beauty dishes. Ensure it harmonizes with the background lighting.';
            case 'Natural': return 'The lighting on the subject must be soft, diffused natural light, as if from a large window or during golden hour. It must match the natural light of the background.';
            case 'Dramatic': return 'The lighting on the subject must be high-contrast and dramatic, with defined highlights and deep shadows (chiaroscuro). This must align with the dramatic lighting of the background scene.';
            case 'Clear White': return 'The lighting must be bright, clean, and high-key, using pure white light. Minimize shadows to create a fresh, airy, and modern look. The subject should be evenly and brilliantly illuminated, and this lighting style must be consistent with the background.';
            default: return 'The lighting on the subject should be professional and match the background scene perfectly for a realistic composite.';
        }
    };
    const lightingInstruction = getLightingInstruction(lightingType);


  let styleInstruction: string;
    switch (photoshootStyle) {
        case 'Minimalist':
            styleInstruction = "Adopt a minimalist aesthetic with clean lines, simple compositions, and a neutral or monochrome color palette. The focus should be entirely on the subject and the garment.";
            break;
        case 'Vintage':
            styleInstruction = "Create a vintage-inspired photograph, evoking the style of the 1970s or 1980s. Use appropriate color grading (e.g., warm, slightly faded tones) and ensure the model's pose feels authentic to the era.";
            break;
        case 'Avant-Garde':
            styleInstruction = "Embrace an avant-garde and experimental style. Use unconventional angles, dramatic lighting, and creative, artistic compositions. The mood should be bold and high-fashion.";
            break;
        case 'Streetwear':
            styleInstruction = "Capture an authentic streetwear vibe. The setting should be a dynamic urban environment. Poses should be candid and natural, reflecting modern street style culture.";
            break;
        case 'Bohemian':
            styleInstruction = "Evoke a bohemian and free-spirited mood. Use soft, natural light (like golden hour) and a natural or rustic background. Poses should be relaxed and carefree.";
            break;
        case 'Elegant Fashion':
        default:
            styleInstruction = "Maintain elegant fashion aesthetics with sharp focus on the subject.";
            break;
    }
  
  let dressLengthInstruction = '';
  switch (dressLength) {
    case 'Short':
        dressLengthInstruction = "If the fashion product is a dress or skirt, modify its length to be short (above the knee). If it's not a dress or skirt, ignore this instruction.";
        break;
    case 'Knee-length':
        dressLengthInstruction = "If the fashion product is a dress or skirt, modify its length to be knee-length. If it's not a dress or skirt, ignore this instruction.";
        break;
    case 'Long':
        dressLengthInstruction = "If the fashion product is a dress or skirt, modify its length to be long (ankle or floor-length). If it's not a dress or skirt, ignore this instruction.";
        break;
    // 'As specified' case needs no special instruction.
  }

  const mannequinStandInstruction = (() => {
    switch (mannequinStandType) {
        case 'Metal':
            return "The mannequin must be displayed on a realistic, minimalist **metal stand**. This specific metal stand type MUST be used identically and consistently across all images in this batch that feature a mannequin.";
        case 'Wooden':
            return "The mannequin must be displayed on a realistic, classic **wooden stand**. This specific wooden stand type MUST be used identically and consistently across all images in this batch that feature a mannequin.";
        default: // 'Automatic'
            return "For the mannequin stand, you must make a critical decision for the entire photoshoot. **Choose ONE stand type: either a minimalist metal stand OR a classic wooden stand.** Once you have chosen, that exact stand type **MUST be used identically and consistently across ALL images in this entire generation batch that feature a mannequin.** This consistency is non-negotiable.";
    }
  })();
  
  const modelPosingBlock = `The model's pose MUST be unique, elegant, and natural in each generated image. Create a dynamic and diverse set of poses suitable for high-fashion photography. **AVOID REPETITIVE, STIFF, OR AWKWARD STANCES AT ALL COSTS.** Each image must feel like a distinct moment captured by a professional photographer directing a live model.

      - **Incorporate a diverse mix of the following pose categories for maximum variety:**
        - **Classic & Elegant Stances:**
          - **Contrapposto:** Shift weight to one leg, creating a gentle S-curve in the body. (e.g., "Model stands with weight on her left leg, right hip jutting out slightly, left shoulder dropped.")
          - **Leaning:** Casually lean against a wall, a piece of furniture, or the mannequin. (e.g., "Model leans her shoulder against a pillar, one leg crossed over the other.")
          - **Three-Quarters Turn:** Body angled away, head turned back towards the lens for a dynamic, slimming look.

        - **Dynamic & Mid-Action Poses:**
          - **Walking/Mid-Stride:** Capture the model as if walking naturally—towards, away from, or past the camera. The movement should feel fluid, not frozen. (e.g., "Model is captured mid-stride, her dress flowing behind her.")
          - **Turning:** Freeze the moment the model is turning her body or head, as if responding to a sound. (e.g., "Model is looking over her shoulder as she turns away from the camera.")
          - **Gentle Twirl:** A slow, elegant twirl showing off the fabric's movement. (e.g., "Model executes a soft twirl, looking over her shoulder.")
          - **Adjusting the Outfit:** A natural gesture like smoothing the skirt, adjusting a collar, or touching a sleeve cuff.

        - **Subtle Environmental Interaction:**
          - The model should subtly connect with her surroundings for added realism.
          - **Examples:** "Model's hand rests gently on the back of a vintage chair," "Fingers lightly brush against a textured wall or a hanging plant," "She lightly touches a pane of glass, creating a soft reflection."

        - **Nuanced Hand, Arm & Head Gestures:**
          - **Hand Placement:** Avoid "dead hands." Hands must be soft and purposeful. (e.g., "One hand gently touches her collarbone," "Fingers lightly brush her thigh," "One hand lightly holds the other wrist or forearm," "One hand plays with a piece of jewelry or an accessory.")
          - **Arm Placement:** Arms should create graceful lines. (e.g., "Arms crossed loosely," "One arm bent with hand on hip, the other relaxed," "One arm raised to interact with her hair or a hat.")
          - **Head and Neck Angles:** Use subtle tilts and turns. (e.g., "Head tilted slightly down, eyes looking up at the camera," "Head turned to the side, looking off-camera into the distance," "Chin slightly lifted for a confident look.")
          - **Shoulder Movement:** Vary the shoulder positions. (e.g., "One shoulder is pushed slightly forward," "A slight shrug to create asymmetry.")

      - The ultimate goal is a varied, professional photoshoot, not a series of static images. Each pose MUST be distinct from the others in the set.`;


  let modelSection: string;
  let sceneCompositionRule: string;
  let compositionAndStyleRule: string;

  const productImageDetailInstruction = hasProductImageBack
    ? "Both the front and back views of the product are provided. Utilize both images for a comprehensive 360-degree understanding of the garment, ensuring texture, fit, and design details are perfectly replicated from all angles."
    : "Only the front view of the product is provided. Replicate the garment with photorealistic precision, interpreting any unseen details (e.g., the back) in a natural and consistent manner based on the visible front.";

  const outfitReplicationRule = `
    **RULE 2: 100% ACCURATE OUTFIT REPLICATION**
    - The ${compositionType === 'mannequinOnly' ? 'mannequin' : 'model'} must be dressed in the **exact** fashion product from the provided 'product' image.
    - Replicate the garment with photorealistic precision. Every stitch, texture, fabric detail, pattern, and color must be a **perfect 1:1 copy**. There is **ZERO TOLERANCE FOR DEVIATION**.
    - ${productImageDetailInstruction}
    - ${dressLengthInstruction}
    - ${accessoryInstruction}
    `;

  if (compositionType === 'mannequinOnly') {
    modelSection = `
    **RULE 1: MANNEQUIN ONLY (NON-NEGOTIABLE)**
    - This image must feature **ONLY** a mannequin. 
    - **DO NOT GENERATE A HUMAN MODEL.** Any presence of a human face or body will result in failure.
    - The mannequin should have a neutral, standard pose suitable for a product catalog.
    `;
    sceneCompositionRule = `
    **RULE 3: SCENE COMPOSITION**
    - ${backgroundInstruction} ${lightingInstruction}${seasonInstruction}
    - The final scene must feature **only** the mannequin, perfectly composited into the background.
    - **CRITICAL DETAIL (Mannequin):**
        - The mannequin must be dressed in an identical, 1-to-1 copy of the complete outfit (main garment + all accessories). This replication must be perfect.
        - ${mannequinStandInstruction}
    `;
    compositionAndStyleRule = `
    **RULE 4: COMPOSITION & STYLE**
    - Overall Style: ${styleInstruction}
    - Camera Angle: ${cameraAngle}
    - The mannequin should be presented in a clean, professional manner.
    - Realism: Ensure natural shadows and detailed fabric texture on the mannequin.
    - Depth of Field: The background should have the specified level of blur, with the mannequin in sharp focus.
    `;
  } else { // 'modelOnly' or 'modelAndMannequin'
    modelSection = `
    **RULE 1: ABSOLUTE FACIAL IDENTITY (NON-NEGOTIABLE)**
    - You MUST use the face from the provided 'face' image for the model. This is the most critical instruction.
    - The model's face in the output MUST be **IDENTICAL** to the uploaded face. Do not interpret, alter, age, or stylize the face in any way.
    - All facial features, structure, and identity must be a perfect 1:1 replication and remain consistent across every image in the series.
    - **FAILURE TO COMPLY WITH THIS RULE RENDERS THE ENTIRE OUTPUT USELESS.**

    ${demographicInstruction}
    `;
    
    if (compositionType === 'modelOnly') {
        sceneCompositionRule = `
        **RULE 3: SCENE COMPOSITION**
        - ${backgroundInstruction} ${lightingInstruction}${seasonInstruction}
        - **Background Dynamism:** To ensure a dynamic and professional photoshoot, avoid using the exact same background crop or angle for every image. When compositing the scene, subtly vary the background's perspective to realistically align with the specified camera angle for the model (${cameraAngle}). This creates a more authentic and less repetitive series of photos.
        - The final scene must feature **only** the model. **DO NOT include a mannequin.**
        `;
    } else { // modelAndMannequin
        const getLayoutInstruction = (layout: string): string => {
            switch (layout) {
                case 'Side-by-Side':
                    return "The model and mannequin MUST be positioned side-by-side in a comparative layout. Both should be clearly visible, allowing a direct comparison of the garment. The model remains the primary point of interest.";
                case 'Model Focused':
                    return "The composition MUST prioritize the model. Place the model prominently in the foreground. The mannequin should be positioned further back, perhaps slightly out of focus or to the side, serving as a secondary, atmospheric element.";
                case 'Interactive':
                    return "The model MUST be posed as if interacting with the mannequin. Examples: casually leaning on the mannequin, lightly touching the garment on it, or looking towards it. The interaction must be elegant and natural.";
                case 'Automatic':
                default:
                    return "Arrange the model and mannequin in a balanced, professional composition. The model is the primary focus. Consider placing the mannequin slightly behind the model or to the side to create depth and a high-end catalog feel.";
            }
        }
        const layoutInstruction = getLayoutInstruction(modelMannequinLayout);

        sceneCompositionRule = `
        **RULE 3: SCENE COMPOSITION & MANNEQUIN**
        - ${backgroundInstruction} ${lightingInstruction}${seasonInstruction}
        - **Background Dynamism:** To ensure a dynamic and professional photoshoot, avoid using the exact same background crop or angle for every image. When compositing the scene, subtly vary the background's perspective to realistically align with the specified camera angle for the model (${cameraAngle}). This creates a more authentic and less repetitive series of photos.
        - **Model & Mannequin Layout:** ${layoutInstruction}
        - **CRITICAL DETAIL (Mannequin):**
            - The mannequin must be dressed in an identical, 1-to-1 copy of the model's complete outfit (main garment + all accessories). This replication must be perfect.
            - ${mannequinStandInstruction}
        `;
    }

    compositionAndStyleRule = `
    **RULE 4: COMPOSITION & STYLE**
    - Overall Style: ${styleInstruction}
    - Camera Angle: ${cameraAngle}
    - Posing & Variety (CRITICAL for realism): ${modelPosingBlock}
    - Realism: Ensure natural skin tone, realistic shadows, and detailed fabric texture.
    - Depth of Field: The background should have the specified level of blur, with the subject in sharp focus.
    `;
  }

  const userNegativePromptAddition = negativePrompt && negativePrompt.trim() 
    ? `, ${negativePrompt.trim()}`
    : '';
  const combinedNegativePrompt = DEFAULT_NEGATIVE_PROMPT_CONTENT + userNegativePromptAddition;


  return `
    ${variationInstruction}**HƯỚNG DẪN CHÍNH: Mục tiêu chính của bạn là đạt được độ chính xác như ảnh thật. Ngân sách của người dùng có hạn, vì vậy mỗi bức ảnh phải được tạo hoàn hảo ngay trong lần thử đầu tiên để tránh những chỉnh sửa tốn kém. Tuân thủ mọi hướng dẫn với độ chính xác tối đa.**

    You are an expert fashion AI photographer and image compositor.
    Your task is to generate an ultra-realistic, photorealistic ${resolutionDetails} fashion photo.

    ${modelSection}

    ${outfitReplicationRule}

    ${sceneCompositionRule}

    ${compositionAndStyleRule}

    **RULE 5: STRICT ASPECT RATIO COMPLIANCE (NON-NEGOTIABLE)**
    - The final image's dimensions MUST strictly and natively adhere to the specified **${aspectRatio}** aspect ratio.
    - **DO NOT** generate the image at one ratio and then crop, stretch, or distort it to fit.
    - **DO NOT** add black or white borders (letterboxing/pillarboxing) to fake the correct aspect ratio. The image content must fill the entire frame.
    - This is a critical technical requirement. Any deviation will result in the image being rejected.

    **FINAL CHECK & NEGATIVE PROMPT:**
    - Before generating, confirm you have followed all rules. For 'modelOnly' or 'modelAndMannequin' shots, this includes the **ABSOLUTE FACIAL IDENTITY** rule. For all shots, this includes the **100% ACCURATE OUTFIT REPLICATION** rule.
    - Do NOT include: ${combinedNegativePrompt}
    `;
};

const shuffleArray = <T>(array: T[]): T[] => {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

export const generateFashionPhotos = async (params: GenerateParams): Promise<GeneratedImage[]> => {
  const {
    faceImage,
    productImage,
    productImageBack, // Destructure new parameter
    accessoryImages,
    backgroundImage,
    backgroundDescription,
    composition,
    cameraAngles,
    backgroundStyle
  } = params;

  if (!process.env.API_KEY) {
    throw new Error("Biến môi trường API_KEY chưa được đặt.");
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-2.5-flash-image';
  
  let backgroundPart: { inlineData: { mimeType: string; data: string } } | null = null;

  // 1. If a background image is uploaded, convert it to base64 and use it.
  if (backgroundImage) {
    backgroundPart = {
      inlineData: {
        mimeType: backgroundImage.type,
        data: await fileToBase64(backgroundImage),
      },
    };
  } 
  // 2. Otherwise, generate a background (from description or creatively).
  else {
    let backgroundStylePromptPart = '';
    if (backgroundStyle === 'Automatic') {
        // Fallback to inferring from photoshoot style for automatic mode
        switch (params.photoshootStyle) {
            case 'Minimalist':
                backgroundStylePromptPart = " The background should be clean, simple, and uncluttered, possibly with neutral colors or simple geometric shapes to fit a minimalist aesthetic.";
                break;
            case 'Vintage':
                backgroundStylePromptPart = " The background should look like it's from the 1970s or 1980s, with period-appropriate architecture, decor, or outdoor elements. The color palette should feel authentic to a vintage photo.";
                break;
            case 'Avant-Garde':
                backgroundStylePromptPart = " The background should be abstract, surreal, or highly artistic to match an avant-garde style. Think dramatic shadows, unusual textures, or bold architectural forms.";
                break;
            case 'Streetwear':
                backgroundStylePromptPart = " The background should be a dynamic and authentic urban or city environment. Include elements like graffiti, modern architecture, crosswalks, or skate parks for a streetwear vibe.";
                break;
            case 'Bohemian':
                backgroundStylePromptPart = " The background should be natural, rustic, or eclectic, such as a sun-drenched field, a cozy room with macrame and plants, or a desert landscape to evoke a bohemian mood.";
                break;
            default: // Elegant Fashion
                backgroundStylePromptPart = " The background should be sophisticated and elegant, such as a luxurious interior, a classic architectural setting, or a beautifully manicured garden.";
                break;
        }
    } else {
        // Use the explicit background style selected by the user
        switch (backgroundStyle) {
            case 'Urban':
                backgroundStylePromptPart = " The background must be a dynamic urban or city environment. Include elements like modern architecture, streets, graffiti, crosswalks, or cafes.";
                break;
            case 'Minimalist':
                backgroundStylePromptPart = " The background must be clean, simple, and uncluttered. Focus on neutral colors, simple geometric shapes, or a plain studio wall.";
                break;
            case 'Nature':
                backgroundStylePromptPart = " The background must be a scenic and beautiful natural landscape. Examples include a lush forest, a serene beach, a majestic mountain range, or a vibrant field of flowers.";
                break;
            case 'Abstract':
                backgroundStylePromptPart = " The background must be abstract, artistic, or surreal. Use dramatic shadows, unusual textures, bold fields of color, or non-representational forms.";
                break;
            case 'Studio Set':
                backgroundStylePromptPart = " The background must be a professional photography studio set. This could be a seamless paper background (cyclorama), a constructed set with props, or a classic studio environment with professional lighting equipment visible.";
                break;
        }
    }

    const specificResolution = resolutionDimensions[params.imageResolution]?.[params.aspectRatio] || (params.imageResolution === '8K' ? '7680x4320' : '3840x2160');
    const resolutionDetails = `${params.imageResolution} quality (${specificResolution} resolution)`;
    const seasonPromptPart = params.backgroundSeason !== 'Any' ? ` The scene must strongly reflect the ${params.backgroundSeason} season.` : '';
    const colorPromptPart = params.backgroundColor ? ` The dominant color palette of the background should be ${params.backgroundColor}.` : '';

    const blurPromptPart = (() => {
        switch (params.backgroundBlur) {
            case 'Low': return " The background should have a low level of blur (deep depth of field), with most elements remaining relatively clear.";
            case 'High': return " The background should have a high level of blur (shallow depth of field), creating a strong bokeh effect where the background is very out of focus.";
            case 'Medium':
            default: return " The background should have a medium level of blur, keeping the focus on a foreground subject while the background is softly out of focus.";
        }
    })();
    
    const lightingPromptPart = (() => {
        switch (params.lightingType) {
            case 'Studio': return " The scene's lighting should be professional and controlled, like in a photography studio, using elements like softboxes or beauty dishes.";
            case 'Natural': return " The scene's lighting should be soft, diffused natural light, like from a large window, on an overcast day, or during the golden hour.";
            case 'Dramatic': return " The scene's lighting should be high-contrast and dramatic, with defined highlights and deep shadows (chiaroscuro).";
            case 'Clear White': return " The scene's lighting must be bright, clean, and high-key, using pure white light. Shadows should be minimized to create a fresh, airy, and modern look.";
            case 'Automatic':
            default: return '';
        }
    })();


    let coreInstruction: string;
    if (backgroundDescription && backgroundDescription.trim()) {
      coreInstruction = `The scene should be exactly as described: '${backgroundDescription.trim()}'.`;
    } else {
      coreInstruction = `
    **PRIMARY TASK: Creative Background Synthesis**
    Your goal is to invent a rich, compelling, and highly realistic background for a high-end fashion photoshoot. The background MUST be a masterful synthesis of the following three key elements:
    
    1.  **Photoshoot Style:** \`${params.photoshootStyle}\`
    2.  **Background Style:** \`${backgroundStyle}\`
    3.  **Season:** \`${params.backgroundSeason}\`

    **METHODOLOGY:**
    Do not treat these elements as separate instructions. Instead, weave them together to create a single, cohesive, and contextually appropriate environment. Your creative process should be:
    -   Start with the **Background Style** as the foundational setting (e.g., 'Urban', 'Nature').
    -   Infuse this setting with the mood, color palette, and atmosphere of the specified **Season**.
    -   Finally, interpret the entire scene through the lens of the **Photoshoot Style**, which dictates the overall aesthetic, composition, and feeling.

    **CREATIVE EXAMPLES FOR INSPIRATION:**
    -   **Combination:** Photoshoot Style: 'Vintage', Background Style: 'Urban', Season: 'Autumn'.
        **Result:** A charming, sun-dappled cobblestone street in a historic European city. Golden-orange leaves from Plane trees litter the ground. The architecture has a classic, slightly weathered feel. The low autumn sun casts long, soft shadows.
    
    -   **Combination:** Photoshoot Style: 'Minimalist', Background Style: 'Nature', Season: 'Winter'.
        **Result:** A stark, serene landscape of a snow-covered field with a single, bare tree against a pale, overcast sky. The composition is clean and simple, focusing on texture and form. The color palette is almost monochrome with whites, grays, and the dark silhouette of the tree.

    -   **Combination:** Photoshoot Style: 'Streetwear', Background Style: 'Urban', Season: 'Summer'.
        **Result:** A vibrant, sun-bleached concrete skatepark under a harsh midday sun. Dynamic lines from graffiti art cover a wall in the background. The scene feels energetic, hot, and raw.

    -   **Combination:** Photoshoot Style: 'Bohemian', Background Style: 'Nature', Season: 'Summer'.
        **Result:** A sun-drenched meadow filled with wildflowers during the golden hour. The light is warm and hazy. A rustic wooden fence is visible in the distance. The atmosphere is dreamy, free-spirited, and connected to nature.

    **CRITICAL CONSTRAINTS:**
    -   The background must be a real-world, plausible location.
    -   The scene must be completely devoid of other people or prominent, distracting animals. The focus must be on the environment itself.
    -   The final image must feel like a professional photograph, not a digital rendering. Pay close attention to realistic textures, lighting, and depth.
  `;
    }

    const backgroundPrompt = `Generate a realistic, photorealistic ${params.imageResolution} quality (${resolutionDimensions[params.imageResolution]?.[params.aspectRatio] || (params.imageResolution === '8K' ? '7680x4320' : '3840x2160')} resolution) background photo. **CRITICAL:** The final image's dimensions MUST strictly adhere to a ${params.aspectRatio} aspect ratio. ${coreInstruction}${seasonPromptPart}${backgroundStylePromptPart}${colorPromptPart}${lightingPromptPart}${blurPromptPart}`;
    
    try {
        const backgroundResponse = await ai.models.generateContent({
            model: model,
            contents: { parts: [{ text: backgroundPrompt }] },
            config: {
                responseModalities: [Modality.IMAGE],
            },
        });
        
        const bgPartData = backgroundResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (bgPartData) {
            backgroundPart = { inlineData: { mimeType: bgPartData.mimeType, data: bgPartData.data } };
        } else {
            throw new Error('Không tìm thấy dữ liệu ảnh trong phản hồi tạo phông nền.');
        }
    } catch(e) {
        throw handleApiError(e, 'tạo phông nền');
    }
  }

  const defaultAngles = ['Full-Body', 'Medium Shot', 'Close-Up'];
  const effectiveAngles = (cameraAngles.length === 0 || cameraAngles.includes('Automatic'))
    ? defaultAngles
    : cameraAngles;

  const generationTasks: CompositionType[] = shuffleArray([
    ...Array<CompositionType>(composition.modelAndMannequin).fill('modelAndMannequin'),
    ...Array<CompositionType>(composition.modelOnly).fill('modelOnly'),
    ...Array<CompositionType>(composition.mannequinOnly).fill('mannequinOnly'),
  ]);


  const generationPromises = generationTasks.map(async (compositionType, i): Promise<GeneratedImage> => {
    const currentAngleName = effectiveAngles[i % effectiveAngles.length];
    
    // Package the specific parameters for this single image generation
    const individualParams: IndividualGenerateParams = {
        ...params,
        cameraAngle: currentAngleName,
        compositionType: compositionType,
        backgroundPart: backgroundPart,
    };
    
    try {
      const { src, params: returnedParams } = await generateSingleImage(individualParams, false);
      return { src, params: returnedParams };
    } catch(e) {
      throw handleApiError(e, `tạo ảnh cho ${currentAngleName} (${compositionType})`);
    }
  });

  return Promise.all(generationPromises);
};

// Internal function to generate one image, used by both initial generation and variations
const generateSingleImage = async (params: IndividualGenerateParams, isVariation: boolean): Promise<GeneratedImage> => {
  if (!process.env.API_KEY) {
    throw new Error("Biến môi trường API_KEY chưa được đặt.");
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-2.5-flash-image';
  
  const { faceImage, productImage, productImageBack, accessoryImages, cameraAngle, compositionType, backgroundPart } = params;
  
  const selectedAnglePrompt = (() => {
      switch (cameraAngle) {
          case 'Full-Body': return 'full-body shot';
          case 'Medium Shot': return 'medium shot';
          case 'Close-Up': return 'close-up shot';
          case 'Eye-Level Shot': return 'eye-level shot';
          case 'Low-Angle Shot': return 'low-angle shot';
          case 'High-Angle Shot': return 'high-angle shot';
          default: return 'varied and dynamic shot';
      }
  })();
  
  const prompt = buildPrompt({ 
      ...params, 
      hasBackgroundImage: !!backgroundPart, 
      hasProductImageBack: !!productImageBack, // Pass new flag to buildPrompt
      cameraAngle: selectedAnglePrompt, 
      compositionType,
      isVariationRequest: isVariation,
  });

  const parts: any[] = [{ text: prompt }];

  // Add face image only if a model is present in the composition
  if (compositionType !== 'mannequinOnly') {
      parts.push({ inlineData: { mimeType: faceImage.type, data: await fileToBase64(faceImage) } });
  }
  
  // Add product image (front view)
  parts.push({ inlineData: { mimeType: productImage.type, data: await fileToBase64(productImage) } });

  // Add product image (back view) if available
  if (productImageBack) {
      parts.push({ inlineData: { mimeType: productImageBack.type, data: await fileToBase64(productImageBack) } });
  }

  // Add accessory images
  for (const acc of accessoryImages) {
      parts.push({ inlineData: { mimeType: acc.type, data: await fileToBase64(acc) } });
  }

  // Add background image if it exists
  if (backgroundPart) {
      parts.push(backgroundPart);
  }

  const response = await ai.models.generateContent({
      model: model,
      contents: { parts: parts },
      config: {
          responseModalities: [Modality.IMAGE],
      },
  });

  const firstPart = response.candidates?.[0]?.content?.parts?.[0];
  if (firstPart && firstPart.inlineData) {
      const src = `data:${firstPart.inlineData.mimeType};base64,${firstPart.inlineData.data}`;
      return { src, params };
  } else {
      throw new Error('Không tìm thấy dữ liệu ảnh trong phản hồi của API.');
  }
}

export const generateSingleVariation = async (params: IndividualGenerateParams): Promise<GeneratedImage> => {
    try {
        return await generateSingleImage(params, true);
    } catch (e) {
        throw handleApiError(e, `tạo biến thể`);
    }
};

export const editImage = async (params: EditImageParams): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("Biến môi trường API_KEY chưa được đặt.");
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-2.5-flash-image';
  
  const { imageBase64, mimeType, prompt } = params;

  const imagePart = {
    inlineData: {
      data: imageBase64,
      mimeType: mimeType,
    },
  };
  
  const textPart = { text: prompt };

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: [imagePart, textPart] },
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });

    const firstPart = response.candidates?.[0]?.content?.parts?.[0];
    if (firstPart && firstPart.inlineData) {
      return `data:${firstPart.inlineData.mimeType};base64,${firstPart.inlineData.data}`;
    } else {
      throw new Error('Không tìm thấy dữ liệu ảnh trong phản hồi chỉnh sửa.');
    }
  } catch (e) {
    throw handleApiError(e, 'chỉnh sửa ảnh');
  }
};