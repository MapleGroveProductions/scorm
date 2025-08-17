import * as fs from 'fs';
import * as path from 'path';
import * as JSZip from 'jszip';
import sharp from 'sharp';
import * as xml2js from 'xml2js';
import { ConversionSettings } from '@shared/schema';

export interface SlideData {
  slideNumber: number;
  imagePath: string;
  notes?: string;
}

export class PPTXProcessor {
  private workDir: string;

  constructor(workDir: string = './temp') {
    this.workDir = workDir;
    if (!fs.existsSync(workDir)) {
      fs.mkdirSync(workDir, { recursive: true });
    }
  }

  async processPPTX(filePath: string, settings: ConversionSettings): Promise<SlideData[]> {
    const zip = new JSZip.default();
    const fileBuffer = fs.readFileSync(filePath);
    const pptxZip = await zip.loadAsync(fileBuffer);

    // Extract slide relationships
    const slideRels = await this.extractSlideRelationships(pptxZip);
    const slides: SlideData[] = [];

    // Process each slide
    for (let i = 0; i < slideRels.length; i++) {
      const slideNumber = i + 1;
      const slide = await this.processSlide(pptxZip, slideRels[i], slideNumber, settings);
      if (slide) {
        slides.push(slide);
      }
    }

    return slides;
  }

  private async extractSlideRelationships(pptxZip: JSZip.default): Promise<string[]> {
    try {
      // Get presentation.xml to find slide relationships
      const presentationFile = pptxZip.file('ppt/presentation.xml');
      if (!presentationFile) throw new Error('Invalid PowerPoint file: missing presentation.xml');

      const presentationXml = await presentationFile.async('text');
      
      // Extract slide references - this is a simplified approach
      // In a production app, you'd use a proper XML parser
      const slideMatches = presentationXml.match(/r:id="rId\d+"/g) || [];
      
      // Get slide files from the ppt/slides directory
      const slideFiles: string[] = [];
      pptxZip.folder('ppt/slides')?.forEach((relativePath, file) => {
        if (relativePath.endsWith('.xml') && relativePath.startsWith('slide')) {
          slideFiles.push(relativePath);
        }
      });

      // Sort slide files by number
      slideFiles.sort((a, b) => {
        const aNum = parseInt(a.match(/\d+/)?.[0] || '0');
        const bNum = parseInt(b.match(/\d+/)?.[0] || '0');
        return aNum - bNum;
      });

      return slideFiles;
    } catch (error) {
      throw new Error(`Failed to extract slide relationships: ${error}`);
    }
  }

  private async processSlide(
    pptxZip: JSZip.default, 
    slideFile: string, 
    slideNumber: number, 
    settings: ConversionSettings
  ): Promise<SlideData | null> {
    try {
      const slideImagePath = path.join(this.workDir, `slide_${slideNumber.toString().padStart(3, '0')}.png`);
      
      // Try to extract embedded slide image first
      const slideImageFound = await this.extractSlideImage(pptxZip, slideNumber, slideImagePath);
      
      if (!slideImageFound) {
        // If no embedded image, try to extract slide content and render it
        await this.renderSlideFromXML(pptxZip, slideFile, slideImagePath, slideNumber);
      }

      // Extract slide notes if requested
      let notes: string | undefined;
      if (settings.includeNotes) {
        notes = await this.extractSlideNotes(pptxZip, slideNumber);
      }

      return {
        slideNumber,
        imagePath: slideImagePath,
        notes
      };
    } catch (error) {
      console.error(`Failed to process slide ${slideNumber}:`, error);
      return null;
    }
  }

  private async extractSlideImage(pptxZip: JSZip.default, slideNumber: number, outputPath: string): Promise<boolean> {
    try {
      // Look for slide images in media folder
      const mediaFolder = pptxZip.folder('ppt/media');
      if (!mediaFolder) return false;

      // Try different possible image names/formats
      const possibleNames = [
        `image${slideNumber}.png`,
        `image${slideNumber}.jpg`,
        `image${slideNumber}.jpeg`,
        `slide${slideNumber}.png`,
        `slide${slideNumber}.jpg`,
        `slide${slideNumber}.jpeg`,
      ];

      for (const fileName of possibleNames) {
        const imageFile = mediaFolder.file(fileName);
        if (imageFile) {
          const imageBuffer = await imageFile.async('nodebuffer');
          fs.writeFileSync(outputPath, imageBuffer);
          return true;
        }
      }

      // Look for any images in media folder that might be slide thumbnails
      let foundImage = false;
      mediaFolder.forEach((relativePath, file) => {
        if (!foundImage && (relativePath.includes('image') || relativePath.includes('slide')) && 
            (relativePath.endsWith('.png') || relativePath.endsWith('.jpg') || relativePath.endsWith('.jpeg'))) {
          // Take the first image we find as a fallback
          file.async('nodebuffer').then(buffer => {
            fs.writeFileSync(outputPath, buffer);
          });
          foundImage = true;
        }
      });

      return foundImage;
    } catch (error) {
      console.error(`Failed to extract slide image ${slideNumber}:`, error);
      return false;
    }
  }

  private async renderSlideFromXML(pptxZip: JSZip.default, slideFile: string, outputPath: string, slideNumber: number): Promise<void> {
    try {
      const slideXmlFile = pptxZip.file(`ppt/slides/${slideFile}`);
      if (!slideXmlFile) {
        throw new Error(`Slide file not found: ppt/slides/${slideFile}`);
      }

      const slideXml = await slideXmlFile.async('text');
      const parser = new xml2js.Parser();
      const slideData = await parser.parseStringPromise(slideXml);

      // Extract text content from the slide
      const textElements = this.extractTextFromSlide(slideData);
      
      // Create a slide image with the extracted content
      await this.createSlideImage(outputPath, slideNumber, textElements);
    } catch (error) {
      console.error(`Failed to render slide from XML:`, error);
      // Create a basic slide as fallback
      await this.createSlideImage(outputPath, slideNumber, [`Slide ${slideNumber}`]);
    }
  }

  private extractTextFromSlide(slideData: any): string[] {
    const textElements: string[] = [];
    
    try {
      // Navigate through the XML structure to find text elements
      const sld = slideData['p:sld'];
      if (sld && sld['p:cSld'] && sld['p:cSld'][0] && sld['p:cSld'][0]['p:spTree']) {
        const shapes = sld['p:cSld'][0]['p:spTree'][0]['p:sp'] || [];
        
        for (const shape of shapes) {
          if (shape['p:txBody'] && shape['p:txBody'][0] && shape['p:txBody'][0]['a:p']) {
            const paragraphs = shape['p:txBody'][0]['a:p'];
            
            for (const paragraph of paragraphs) {
              if (paragraph['a:r']) {
                for (const run of paragraph['a:r']) {
                  if (run['a:t'] && run['a:t'][0]) {
                    textElements.push(run['a:t'][0]);
                  }
                }
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Error extracting text from slide:', error);
    }

    return textElements.length > 0 ? textElements : [`Slide Content`];
  }

  private async createSlideImage(outputPath: string, slideNumber: number, textElements: string[]): Promise<void> {
    const width = 1024;
    const height = 768;
    
    // Create base slide background
    const svg = `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#ffffff" stroke="#e5e5e5" stroke-width="2"/>
        <text x="50" y="80" font-family="Arial, sans-serif" font-size="48" font-weight="bold" fill="#1f2937">
          Slide ${slideNumber}
        </text>
        ${textElements.map((text, index) => 
          `<text x="50" y="${150 + (index * 40)}" font-family="Arial, sans-serif" font-size="24" fill="#374151">
            ${this.escapeXml(text.substring(0, 80))}${text.length > 80 ? '...' : ''}
          </text>`
        ).join('')}
        <text x="50" y="${height - 50}" font-family="Arial, sans-serif" font-size="16" fill="#6b7280">
          PowerPoint Slide Converted to SCORM
        </text>
      </svg>
    `;

    await sharp(Buffer.from(svg))
      .png()
      .toFile(outputPath);
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private async extractSlideNotes(pptxZip: JSZip.default, slideNumber: number): Promise<string | undefined> {
    try {
      const notesFile = pptxZip.file(`ppt/notesSlides/notesSlide${slideNumber}.xml`);
      if (!notesFile) return undefined;

      const notesXml = await notesFile.async('text');
      const parser = new xml2js.Parser();
      const notesData = await parser.parseStringPromise(notesXml);

      // Extract text from notes
      const textElements: string[] = [];
      // Similar extraction logic as for slides but for notes structure
      // This is a simplified version - in production you'd want more robust parsing

      const textMatches = notesXml.match(/<a:t>(.*?)<\/a:t>/g);
      if (textMatches) {
        return textMatches
          .map(match => match.replace(/<\/?a:t>/g, ''))
          .join(' ')
          .trim();
      }

      return undefined;
    } catch (error) {
      console.error(`Failed to extract notes for slide ${slideNumber}:`, error);
      return undefined;
    }
  }

  cleanup() {
    // Clean up temporary files
    if (fs.existsSync(this.workDir)) {
      fs.rmSync(this.workDir, { recursive: true, force: true });
    }
  }
}
