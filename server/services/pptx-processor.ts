import * as fs from 'fs';
import * as path from 'path';
import { ConversionSettings } from '@shared/schema';
import { OfficialILovePDFService } from './ilovepdf-official';

export interface SlideData {
  slideNumber: number;
  imagePath: string;
  notes?: string;
  aspectRatio?: number;
  originalWidth?: number;
  originalHeight?: number;
}

/**
 * Optimized PowerPoint processor using ONLY iLovePDF API
 * All fallback methods removed per requirements
 */
export class PPTXProcessor {
  private workDir: string;

  constructor(workDir: string = './temp') {
    this.workDir = workDir;
    if (!fs.existsSync(workDir)) {
      fs.mkdirSync(workDir, { recursive: true });
    }
  }

  async processPPTX(filePath: string, settings: ConversionSettings): Promise<SlideData[]> {
    // Validate iLovePDF API credentials
    if (!process.env.ILOVEPDF_PUBLIC_KEY || !process.env.ILOVEPDF_SECRET_KEY) {
      throw new Error('iLovePDF API credentials not configured. Please add ILOVEPDF_PUBLIC_KEY and ILOVEPDF_SECRET_KEY.');
    }

    try {
      return await this.convertWithILovePDF(filePath, settings);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown API error';
      
      // Provide clear error messages based on failure type
      if (errorMessage.includes('Authentication failed')) {
        throw new Error('API authentication failed. Please verify your iLovePDF credentials.');
      } else if (errorMessage.includes('FormData') || errorMessage.includes('upload')) {
        throw new Error('File upload error. Please try uploading again.');
      } else if (errorMessage.includes('404') || errorMessage.includes('NotFound')) {
        throw new Error('iLovePDF service unavailable. Please try again later.');
      } else if (errorMessage.includes('credits') || errorMessage.includes('quota')) {
        throw new Error('iLovePDF quota exceeded. Please check your account status.');
      } else {
        throw new Error(`iLovePDF conversion failed: ${errorMessage}`);
      }
    }
  }

  private async convertWithILovePDF(filePath: string, settings: ConversionSettings): Promise<SlideData[]> {
    // Create output directory for this conversion
    const outputDir = path.join(this.workDir, 'ilovepdf_output');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Convert PPTX to images using Official iLovePDF library
    const officialService = new OfficialILovePDFService();
    const imageFiles = await officialService.convertPowerPointToImages(filePath, outputDir);
    
    if (imageFiles.length === 0) {
      throw new Error('No images generated from PowerPoint file');
    }

    // Create slide data from the generated images
    const slides: SlideData[] = [];
    
    for (let i = 0; i < imageFiles.length; i++) {
      const imagePath = imageFiles[i];
      const slideNumber = i + 1;
      
      // Get image dimensions for aspect ratio calculation
      let aspectRatio = 16/9; // Default PowerPoint aspect ratio
      let originalWidth = 1920;
      let originalHeight = 1080;
      
      try {
        const sharp = await import('sharp');
        const metadata = await sharp.default(imagePath).metadata();
        if (metadata.width && metadata.height) {
          originalWidth = metadata.width;
          originalHeight = metadata.height;
          aspectRatio = originalWidth / originalHeight;
        }
      } catch (error) {
        // Use default values if metadata extraction fails
      }

      // Extract notes if requested (simplified - would need PPTX parsing for full implementation)
      let notes: string | undefined;
      if (settings.includeNotes) {
        try {
          notes = await this.extractNotesSimplified(filePath, slideNumber);
        } catch (error) {
          // Notes extraction failed, continue without notes
        }
      }

      slides.push({
        slideNumber,
        imagePath,
        notes,
        aspectRatio,
        originalWidth,
        originalHeight
      });
    }

    return slides;
  }

  private async extractNotesSimplified(filePath: string, slideNumber: number): Promise<string | undefined> {
    // Simplified notes extraction - in production this would parse the PPTX structure
    // For now, return undefined as notes extraction requires complex PPTX parsing
    return undefined;
  }

  async cleanup(): Promise<void> {
    // Clean up temporary files and directories
    try {
      const outputDir = path.join(this.workDir, 'ilovepdf_output');
      if (fs.existsSync(outputDir)) {
        fs.rmSync(outputDir, { recursive: true, force: true });
      }
    } catch (error) {
      // Cleanup errors are non-critical
    }
  }
}