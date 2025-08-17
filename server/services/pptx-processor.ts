import * as fs from 'fs';
import * as path from 'path';
import * as JSZip from 'jszip';
import sharp from 'sharp';
import * as xml2js from 'xml2js';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as yauzl from 'yauzl';
import { ConversionSettings } from '@shared/schema';
import { ILovePDFService } from './ilovepdf-service';

const execAsync = promisify(exec);

export interface SlideData {
  slideNumber: number;
  imagePath: string;
  notes?: string;
  aspectRatio?: number;
  originalWidth?: number;
  originalHeight?: number;
}

export class PPTXProcessor {
  private workDir: string;
  private ilovePdfService: ILovePDFService;

  constructor(workDir: string = './temp') {
    this.workDir = workDir;
    this.ilovePdfService = new ILovePDFService(process.env.ILOVEPDF_API_KEY || '');
    if (!fs.existsSync(workDir)) {
      fs.mkdirSync(workDir, { recursive: true });
    }
  }

  async processPPTX(filePath: string, conversionId: string): Promise<void> {
    console.log('🚀 Starting PowerPoint processing with iLovePDF API ONLY');
    
    this.updateProgress(conversionId, 'processing', 'Converting PowerPoint with iLovePDF API...');
    
    // Use ONLY iLovePDF API - no fallbacks allowed
    if (!process.env.ILOVEPDF_PUBLIC_KEY || !process.env.ILOVEPDF_SECRET_KEY) {
      const errorMsg = 'iLovePDF API credentials not configured. Please add ILOVEPDF_PUBLIC_KEY and ILOVEPDF_SECRET_KEY.';
      this.updateProgress(conversionId, 'error', errorMsg);
      throw new Error(errorMsg);
    }

    try {
      await this.convertWithILovePDF(filePath, conversionId);
    } catch (error: any) {
      console.error('❌ iLovePDF API conversion failed:', error);
      const errorMessage = error?.message || 'Unknown API error';
      
      // Provide clear error messages based on the failure type
      if (errorMessage.includes('Authentication failed')) {
        this.updateProgress(conversionId, 'error', 'API authentication failed. Please verify your iLovePDF credentials.');
      } else if (errorMessage.includes('FormData') || errorMessage.includes('upload')) {
        this.updateProgress(conversionId, 'error', 'File upload error. Please try uploading again.');
      } else if (errorMessage.includes('404') || errorMessage.includes('NotFound')) {
        this.updateProgress(conversionId, 'error', 'iLovePDF service unavailable. Please try again later.');
      } else if (errorMessage.includes('credits') || errorMessage.includes('quota')) {
        this.updateProgress(conversionId, 'error', 'iLovePDF quota exceeded. Please check your account status.');
      } else {
        this.updateProgress(conversionId, 'error', `iLovePDF conversion failed: ${errorMessage}`);
      }
      
      throw new Error(`iLovePDF API conversion failed: ${errorMessage}`);
    }
  }

  private async convertWithILovePDF(filePath: string, conversionId: string): Promise<void> {
    console.log('🚀 Converting PowerPoint using iLovePDF API...');
    
    try {
      // Create output directory for this conversion
      const outputDir = path.join(this.workDir, 'ilovepdf_output');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      this.updateProgress(conversionId, 'processing', 'Uploading file to iLovePDF...');

      // Convert PPTX to images using iLovePDF
      const imageFiles = await this.ilovePdfService.convertPowerPointToImages(filePath, outputDir);
      
      if (imageFiles.length === 0) {
        throw new Error('No images generated from PowerPoint file');
      }

      this.updateProgress(conversionId, 'processing', `Processing ${imageFiles.length} slides...`);

      // Create slide data from the generated images
      const slides: SlideData[] = [];
      
      for (let i = 0; i < imageFiles.length; i++) {
        const imagePath = imageFiles[i];
        const slideNumber = i + 1;
        
        // Get image dimensions for aspect ratio
        let aspectRatio = 16/9; // Default aspect ratio
        try {
          const sharp = require('sharp');
          const metadata = await sharp(imagePath).metadata();
          if (metadata.width && metadata.height) {
            aspectRatio = metadata.width / metadata.height;
          }
        } catch (error) {
          console.warn('Could not get image dimensions:', error);
        }

        slides.push({
          slideNumber,
          imagePath,
          aspectRatio,
          originalWidth: 1920, // Standard slide width
          originalHeight: Math.round(1920 / aspectRatio)
        });
        
        console.log(`Created slide ${slideNumber} from ${path.basename(imagePath)}`);
      }

      // Store slides data and complete processing
      this.storeSlideData(conversionId, slides);
      this.updateProgress(conversionId, 'generating', 'Creating SCORM package...');
      
      // Generate SCORM package
      await this.generateSCORMPackage(conversionId, slides);
      
      this.updateProgress(conversionId, 'completed', `Successfully converted ${slides.length} slides using iLovePDF API`);
      console.log(`✅ Successfully converted ${slides.length} slides using iLovePDF API`);

    } catch (error) {
      console.error('Error in iLovePDF conversion:', error);
      throw error;
    }
  }

  // REMOVED: All fallback methods have been removed per user request
  // Only iLovePDF API conversion is supported
  
  private async renderSlidesComprehensive_REMOVED() {
    try {
      console.log('Starting comprehensive slide rendering...');
      
      // Extract PowerPoint structure and content
      const pptxStructure = await this.extractPPTXStructure(filePath);
      if (!pptxStructure || pptxStructure.slides.length === 0) {
        throw new Error('Failed to extract PowerPoint structure');
      }

      const slides: SlideData[] = [];
      
      // Render each slide with complete compositing
      for (let i = 0; i < pptxStructure.slides.length; i++) {
        const slideNumber = i + 1;
        const slideData = pptxStructure.slides[i];
        
        console.log(`Rendering slide ${slideNumber} with ${slideData.elements.length} elements...`);
        
        const slideImagePath = path.join(this.workDir, `slide_${slideNumber.toString().padStart(3, '0')}.png`);
        
        // Render complete slide with all elements
        const success = await this.renderCompleteSlide(slideData, slideImagePath, pptxStructure.dimensions, settings);
        
        if (success) {
          // Extract notes if requested
          let notes: string | undefined;
          if (settings.includeNotes && slideData.notes) {
            notes = slideData.notes;
          }

          slides.push({
            slideNumber,
            imagePath: slideImagePath,
            notes,
            aspectRatio: pptxStructure.dimensions.aspectRatio,
            originalWidth: pptxStructure.dimensions.width,
            originalHeight: pptxStructure.dimensions.height
          });
        }
      }

      return slides;
    } catch (error) {
      console.error('Comprehensive slide rendering failed:', error);
      return [];
    }
  }

  private async extractPPTXStructure(filePath: string): Promise<{
    slides: Array<{
      elements: any[];
      background?: any;
      notes?: string;
    }>;
    dimensions: {width: number, height: number, aspectRatio: number};
  } | null> {
    try {
      const zip = new JSZip.default();
      const fileBuffer = fs.readFileSync(filePath);
      const pptxZip = await zip.loadAsync(fileBuffer);

      // Get slide dimensions
      const dimensions = await this.getSlideTimensions(filePath);
      
      // Extract slide relationships
      const slideFiles = await this.extractSlideRelationships(pptxZip);
      
      const slides = [];
      
      for (let i = 0; i < slideFiles.length; i++) {
        const slideNumber = i + 1;
        const slideFile = slideFiles[i];
        
        // Parse slide XML completely
        const slideStructure = await this.parseSlideStructure(pptxZip, slideFile, slideNumber);
        slides.push(slideStructure);
      }

      return {
        slides,
        dimensions
      };
    } catch (error) {
      console.error('Failed to extract PPTX structure:', error);
      return null;
    }
  }

  private async parseSlideStructure(pptxZip: JSZip.default, slideFile: string, slideNumber: number): Promise<{
    elements: any[];
    background?: any;
    notes?: string;
  }> {
    try {
      const slideXmlFile = pptxZip.file(`ppt/slides/${slideFile}`);
      if (!slideXmlFile) {
        return { elements: [] };
      }

      const slideXml = await slideXmlFile.async('text');
      const parser = new xml2js.Parser();
      const slideData = await parser.parseStringPromise(slideXml);

      // Extract all slide elements with complete information
      const elements = await this.extractAllSlideElements(slideData, pptxZip, slideNumber);
      
      // Extract background information
      const background = await this.extractSlideBackground(slideData, pptxZip, slideNumber);
      
      // Extract notes
      const notes = await this.extractSlideNotes(pptxZip, slideNumber);

      return {
        elements,
        background,
        notes
      };
    } catch (error) {
      console.error(`Failed to parse slide structure ${slideNumber}:`, error);
      return { elements: [] };
    }
  }

  private async extractAllSlideElements(slideData: any, pptxZip: JSZip.default, slideNumber: number): Promise<any[]> {
    const elements: any[] = [];
    
    try {
      const sld = slideData['p:sld'];
      if (!sld || !sld['p:cSld'] || !sld['p:cSld'][0] || !sld['p:cSld'][0]['p:spTree']) {
        return elements;
      }

      const spTree = sld['p:cSld'][0]['p:spTree'][0];
      
      // Process all shape types
      const shapeTypes = ['p:sp', 'p:pic', 'p:graphicFrame', 'p:grpSp'];
      
      for (const shapeType of shapeTypes) {
        if (spTree[shapeType]) {
          for (const shape of spTree[shapeType]) {
            const element = await this.parseShapeElement(shape, shapeType, pptxZip, slideNumber);
            if (element) {
              elements.push(element);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error extracting slide elements:', error);
    }

    return elements;
  }

  private async parseShapeElement(shape: any, shapeType: string, pptxZip: JSZip.default, slideNumber: number): Promise<any | null> {
    try {
      // Extract positioning and size
      let x = 0, y = 0, width = 100, height = 50, rotation = 0;
      
      if (shape['p:spPr'] && shape['p:spPr'][0] && shape['p:spPr'][0]['a:xfrm']) {
        const transform = shape['p:spPr'][0]['a:xfrm'][0];
        
        if (transform['a:off'] && transform['a:off'][0] && transform['a:off'][0]['$']) {
          x = parseInt(transform['a:off'][0]['$']['x'] || '0') / 12700; // Convert EMUs to pixels
          y = parseInt(transform['a:off'][0]['$']['y'] || '0') / 12700;
        }
        
        if (transform['a:ext'] && transform['a:ext'][0] && transform['a:ext'][0]['$']) {
          width = parseInt(transform['a:ext'][0]['$']['cx'] || '100') / 12700;
          height = parseInt(transform['a:ext'][0]['$']['cy'] || '50') / 12700;
        }
        
        if (transform['$'] && transform['$']['rot']) {
          rotation = parseInt(transform['$']['rot']) / 60000; // Convert to degrees
        }
      }

      const element: any = {
        type: shapeType,
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
        height: Math.round(height),
        rotation
      };

      // Parse based on shape type
      switch (shapeType) {
        case 'p:sp': // Text shapes
          element.text = await this.extractTextFromShape(shape);
          element.formatting = await this.extractTextFormatting(shape);
          break;
          
        case 'p:pic': // Images
          element.imageData = await this.extractImageFromShape(shape, pptxZip, slideNumber);
          break;
          
        case 'p:graphicFrame': // Charts, tables, etc.
          element.graphicData = await this.extractGraphicData(shape);
          break;
          
        case 'p:grpSp': // Group shapes
          element.children = [];
          if (shape['p:sp']) {
            for (const childShape of shape['p:sp']) {
              const childElement = await this.parseShapeElement(childShape, 'p:sp', pptxZip, slideNumber);
              if (childElement) {
                element.children.push(childElement);
              }
            }
          }
          break;
      }

      return element;
    } catch (error) {
      console.error('Error parsing shape element:', error);
      return null;
    }
  }

  private async extractTextFromShape(shape: any): Promise<string[]> {
    const textElements: string[] = [];
    
    try {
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
          // Also check for direct text nodes
          if (paragraph['a:t'] && paragraph['a:t'][0]) {
            textElements.push(paragraph['a:t'][0]);
          }
        }
      }
    } catch (error) {
      console.error('Error extracting text from shape:', error);
    }

    return textElements;
  }

  private async extractTextFormatting(shape: any): Promise<any> {
    const formatting: any = {
      fontSize: 18,
      fontFamily: 'Arial',
      color: '#000000',
      bold: false,
      italic: false
    };

    try {
      if (shape['p:txBody'] && shape['p:txBody'][0] && shape['p:txBody'][0]['a:p']) {
        const paragraphs = shape['p:txBody'][0]['a:p'];
        
        for (const paragraph of paragraphs) {
          if (paragraph['a:r'] && paragraph['a:r'][0] && paragraph['a:r'][0]['a:rPr']) {
            const runProps = paragraph['a:r'][0]['a:rPr'][0];
            
            // Extract font size
            if (runProps['$'] && runProps['$']['sz']) {
              formatting.fontSize = parseInt(runProps['$']['sz']) / 100; // Convert from points
            }
            
            // Extract font family
            if (runProps['a:latin'] && runProps['a:latin'][0] && runProps['a:latin'][0]['$'] && runProps['a:latin'][0]['$']['typeface']) {
              formatting.fontFamily = runProps['a:latin'][0]['$']['typeface'];
            }
            
            // Extract color
            if (runProps['a:solidFill'] && runProps['a:solidFill'][0]) {
              const colorFill = runProps['a:solidFill'][0];
              if (colorFill['a:srgbClr'] && colorFill['a:srgbClr'][0] && colorFill['a:srgbClr'][0]['$'] && colorFill['a:srgbClr'][0]['$']['val']) {
                formatting.color = '#' + colorFill['a:srgbClr'][0]['$']['val'];
              }
            }
            
            // Extract bold
            if (runProps['$'] && runProps['$']['b']) {
              formatting.bold = runProps['$']['b'] === '1';
            }
            
            // Extract italic
            if (runProps['$'] && runProps['$']['i']) {
              formatting.italic = runProps['$']['i'] === '1';
            }
            
            break; // Use first run properties as default
          }
        }
      }
    } catch (error) {
      console.error('Error extracting text formatting:', error);
    }

    return formatting;
  }

  private async extractImageFromShape(shape: any, pptxZip: JSZip.default, slideNumber: number): Promise<{path?: string, data?: Buffer} | null> {
    try {
      if (shape['p:blipFill'] && shape['p:blipFill'][0] && shape['p:blipFill'][0]['a:blip']) {
        const blip = shape['p:blipFill'][0]['a:blip'][0];
        
        if (blip['$'] && blip['$']['r:embed']) {
          const relationshipId = blip['$']['r:embed'];
          
          // Find the image file through relationships
          const imageFile = await this.findImageByRelationship(pptxZip, relationshipId, slideNumber);
          
          if (imageFile) {
            const imageBuffer = await imageFile.async('nodebuffer');
            const imagePath = path.join(this.workDir, `image_${slideNumber}_${Date.now()}.png`);
            
            // Convert to PNG if needed and save
            await sharp(imageBuffer).png().toFile(imagePath);
            
            return {
              path: imagePath,
              data: imageBuffer
            };
          }
        }
      }
    } catch (error) {
      console.error('Error extracting image from shape:', error);
    }

    return null;
  }

  private async findImageByRelationship(pptxZip: JSZip.default, relationshipId: string, slideNumber: number): Promise<any | null> {
    try {
      // Look up the relationship in slide relationships
      const slideRelsFile = pptxZip.file(`ppt/slides/_rels/slide${slideNumber}.xml.rels`);
      
      if (slideRelsFile) {
        const relsXml = await slideRelsFile.async('text');
        const parser = new xml2js.Parser();
        const relsData = await parser.parseStringPromise(relsXml);
        
        if (relsData.Relationships && relsData.Relationships.Relationship) {
          for (const rel of relsData.Relationships.Relationship) {
            if (rel['$'] && rel['$']['Id'] === relationshipId) {
              const target = rel['$']['Target'];
              if (target) {
                // Extract the media file
                const mediaPath = target.startsWith('../') ? target.substring(3) : `ppt/${target}`;
                return pptxZip.file(mediaPath);
              }
            }
          }
        }
      }
      
      // Fallback: look in media folder
      const mediaFolder = pptxZip.folder('ppt/media');
      if (mediaFolder) {
        const files: any[] = [];
        mediaFolder.forEach((relativePath, file) => {
          if (relativePath.match(/\.(png|jpg|jpeg|gif|bmp)$/i)) {
            files.push(file);
          }
        });
        
        if (files.length > 0) {
          return files[0]; // Return first image as fallback
        }
      }
    } catch (error) {
      console.error('Error finding image by relationship:', error);
    }

    return null;
  }

  private async extractGraphicData(shape: any): Promise<any> {
    // Placeholder for chart/table extraction
    return {
      type: 'graphic',
      content: 'Chart or Table'
    };
  }

  private async extractSlideBackground(slideData: any, pptxZip: JSZip.default, slideNumber: number): Promise<any | null> {
    try {
      const sld = slideData['p:sld'];
      if (sld && sld['p:cSld'] && sld['p:cSld'][0] && sld['p:cSld'][0]['p:bg']) {
        const background = sld['p:cSld'][0]['p:bg'][0];
        
        // Extract background properties
        if (background['p:bgPr'] && background['p:bgPr'][0]) {
          const bgProps = background['p:bgPr'][0];
          
          // Check for solid fill
          if (bgProps['a:solidFill']) {
            return {
              type: 'solid',
              color: '#ffffff' // Would extract actual color
            };
          }
          
          // Check for gradient fill
          if (bgProps['a:gradFill']) {
            return {
              type: 'gradient'
            };
          }
          
          // Check for image fill
          if (bgProps['a:blipFill']) {
            return {
              type: 'image'
            };
          }
        }
      }
    } catch (error) {
      console.error('Error extracting slide background:', error);
    }

    return null;
  }

  private async renderCompleteSlide(
    slideData: {elements: any[], background?: any, notes?: string},
    outputPath: string,
    dimensions: {width: number, height: number, aspectRatio: number},
    settings: ConversionSettings
  ): Promise<boolean> {
    try {
      console.log(`Creating complete slide with ${slideData.elements.length} elements...`);

      // Create base canvas
      let canvas = sharp({
        create: {
          width: dimensions.width,
          height: dimensions.height,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      });

      // Prepare composite layers
      const layers: any[] = [];

      // Add background if exists
      if (slideData.background) {
        const backgroundLayer = await this.createBackgroundLayer(slideData.background, dimensions);
        if (backgroundLayer) {
          layers.push({
            input: backgroundLayer,
            top: 0,
            left: 0
          });
        }
      }

      // Sort elements by z-order (background first, then content)
      const sortedElements = slideData.elements.sort((a, b) => {
        // Images and shapes first, text on top
        if (a.type === 'p:pic' && b.type === 'p:sp') return -1;
        if (a.type === 'p:sp' && b.type === 'p:pic') return 1;
        return 0;
      });

      // Render each element
      for (const element of sortedElements) {
        const elementLayer = await this.renderElement(element, dimensions);
        if (elementLayer) {
          layers.push({
            input: elementLayer.buffer,
            top: Math.max(0, Math.round(element.y)),
            left: Math.max(0, Math.round(element.x))
          });
        }
      }

      // Composite all layers
      if (layers.length > 0) {
        canvas = canvas.composite(layers);
      }

      // Apply quality settings and save
      let outputFormat = canvas.png();
      
      if (settings.imageQuality === 'high') {
        outputFormat = outputFormat.png({ quality: 100, compressionLevel: 0 });
      } else if (settings.imageQuality === 'medium') {
        outputFormat = outputFormat.png({ quality: 90, compressionLevel: 6 });
      } else {
        outputFormat = outputFormat.png({ quality: 80, compressionLevel: 9 });
      }

      await outputFormat.toFile(outputPath);
      
      console.log(`Successfully rendered slide to ${outputPath}`);
      return true;

    } catch (error) {
      console.error('Error rendering complete slide:', error);
      return false;
    }
  }

  private async createBackgroundLayer(background: any, dimensions: {width: number, height: number}): Promise<Buffer | null> {
    try {
      if (background.type === 'solid') {
        const svg = `
          <svg width="${dimensions.width}" height="${dimensions.height}" xmlns="http://www.w3.org/2000/svg">
            <rect width="100%" height="100%" fill="${background.color || '#ffffff'}"/>
          </svg>
        `;
        return Buffer.from(svg);
      }
      
      // Add other background types as needed
      return null;
    } catch (error) {
      console.error('Error creating background layer:', error);
      return null;
    }
  }

  private async renderElement(element: any, dimensions: {width: number, height: number}): Promise<{buffer: Buffer} | null> {
    try {
      switch (element.type) {
        case 'p:sp': // Text shape
          return await this.renderTextElement(element, dimensions);
          
        case 'p:pic': // Image
          return await this.renderImageElement(element);
          
        case 'p:graphicFrame': // Chart/table
          return await this.renderGraphicElement(element, dimensions);
          
        case 'p:grpSp': // Group
          return await this.renderGroupElement(element, dimensions);
          
        default:
          return null;
      }
    } catch (error) {
      console.error(`Error rendering element ${element.type}:`, error);
      return null;
    }
  }

  private async renderTextElement(element: any, dimensions: {width: number, height: number}): Promise<{buffer: Buffer} | null> {
    try {
      if (!element.text || element.text.length === 0) {
        return null;
      }

      const formatting = element.formatting || {
        fontSize: 18,
        fontFamily: 'Arial',
        color: '#000000',
        bold: false,
        italic: false
      };

      // Calculate responsive font size
      const baseFontSize = Math.max(12, Math.min(formatting.fontSize, element.width / 10));
      
      const svg = `
        <svg width="${element.width}" height="${element.height}" xmlns="http://www.w3.org/2000/svg">
          ${element.text.map((text: string, index: number) => {
            const y = (index + 1) * baseFontSize * 1.2;
            const fontWeight = formatting.bold ? 'bold' : 'normal';
            const fontStyle = formatting.italic ? 'italic' : 'normal';
            
            return `<text x="5" y="${y}" 
                     font-family="${formatting.fontFamily}" 
                     font-size="${baseFontSize}" 
                     font-weight="${fontWeight}"
                     font-style="${fontStyle}"
                     fill="${formatting.color}">
              ${this.escapeXml(text)}
            </text>`;
          }).join('')}
        </svg>
      `;

      return {
        buffer: Buffer.from(svg)
      };
    } catch (error) {
      console.error('Error rendering text element:', error);
      return null;
    }
  }

  private async renderImageElement(element: any): Promise<{buffer: Buffer} | null> {
    try {
      if (!element.imageData || !element.imageData.path) {
        return null;
      }

      // Resize image to element dimensions
      const resizedImage = await sharp(element.imageData.path)
        .resize(element.width, element.height, {
          fit: 'inside',
          withoutEnlargement: false
        })
        .png()
        .toBuffer();

      return {
        buffer: resizedImage
      };
    } catch (error) {
      console.error('Error rendering image element:', error);
      return null;
    }
  }

  private async renderGraphicElement(element: any, dimensions: {width: number, height: number}): Promise<{buffer: Buffer} | null> {
    try {
      // Create placeholder for charts/tables
      const svg = `
        <svg width="${element.width}" height="${element.height}" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="#f0f0f0" stroke="#cccccc" stroke-width="2"/>
          <text x="${element.width/2}" y="${element.height/2}" 
                text-anchor="middle" 
                font-family="Arial" 
                font-size="16" 
                fill="#666666">
            ${element.graphicData?.content || 'Chart/Table'}
          </text>
        </svg>
      `;

      return {
        buffer: Buffer.from(svg)
      };
    } catch (error) {
      console.error('Error rendering graphic element:', error);
      return null;
    }
  }

  private async renderGroupElement(element: any, dimensions: {width: number, height: number}): Promise<{buffer: Buffer} | null> {
    try {
      if (!element.children || element.children.length === 0) {
        return null;
      }

      // Create canvas for group
      let groupCanvas = sharp({
        create: {
          width: element.width,
          height: element.height,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 } // Transparent background
        }
      });

      const layers: any[] = [];

      // Render each child element
      for (const child of element.children) {
        const childLayer = await this.renderElement(child, dimensions);
        if (childLayer) {
          layers.push({
            input: childLayer.buffer,
            top: Math.max(0, child.y - element.y),
            left: Math.max(0, child.x - element.x)
          });
        }
      }

      if (layers.length > 0) {
        const compositeBuffer = await groupCanvas.composite(layers).png().toBuffer();
        return {
          buffer: compositeBuffer
        };
      }

      return null;
    } catch (error) {
      console.error('Error rendering group element:', error);
      return null;
    }
  }

  // REMOVED: LibreOffice fallback method removed per user request
  private async convertWithLibreOffice_REMOVED() {
    try {
      const outputDir = path.join(this.workDir, 'libreoffice_output');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Convert PowerPoint to PDF first (preserves all formatting)
      const pdfPath = path.join(outputDir, 'presentation.pdf');
      await execAsync(`libreoffice --headless --convert-to pdf --outdir "${outputDir}" "${filePath}"`);

      if (!fs.existsSync(pdfPath)) {
        throw new Error('PDF conversion failed');
      }

      // Convert PDF to high-resolution images
      const slides: SlideData[] = [];
      const imageDir = path.join(outputDir, 'images');
      if (!fs.existsSync(imageDir)) {
        fs.mkdirSync(imageDir, { recursive: true });
      }

      // Get slide dimensions from the original PowerPoint
      const dimensions = await this.getSlideTimensions(filePath);
      
      // Convert PDF pages to images at high resolution with proper DPI
      const dpi = settings.imageQuality === 'high' ? 300 : settings.imageQuality === 'medium' ? 200 : 150;
      await execAsync(`pdftoppm -png -r ${dpi} "${pdfPath}" "${path.join(imageDir, 'slide')}"`);

      // Process generated images
      const imageFiles = fs.readdirSync(imageDir)
        .filter(file => file.endsWith('.png'))
        .sort((a, b) => {
          const aNum = parseInt(a.match(/\d+/)?.[0] || '0');
          const bNum = parseInt(b.match(/\d+/)?.[0] || '0');
          return aNum - bNum;
        });

      for (let i = 0; i < imageFiles.length; i++) {
        const slideNumber = i + 1;
        const sourceImagePath = path.join(imageDir, imageFiles[i]);
        const finalImagePath = path.join(this.workDir, `slide_${slideNumber.toString().padStart(3, '0')}.png`);

        // Optimize and resize if needed while maintaining aspect ratio
        const image = sharp(sourceImagePath);
        const metadata = await image.metadata();
        
        let processedImage = image;
        
        // Apply quality settings
        if (settings.imageQuality === 'high') {
          processedImage = processedImage.png({ quality: 100, compressionLevel: 0 });
        } else if (settings.imageQuality === 'medium') {
          processedImage = processedImage.png({ quality: 90, compressionLevel: 6 });
        } else {
          processedImage = processedImage.png({ quality: 80, compressionLevel: 9 });
        }

        await processedImage.toFile(finalImagePath);

        // Extract notes if requested
        let notes: string | undefined;
        if (settings.includeNotes) {
          notes = await this.extractNotesFromOriginal(filePath, slideNumber);
        }

        slides.push({
          slideNumber,
          imagePath: finalImagePath,
          notes,
          aspectRatio: metadata.width && metadata.height ? metadata.width / metadata.height : dimensions.aspectRatio,
          originalWidth: metadata.width || dimensions.width,
          originalHeight: metadata.height || dimensions.height
        });
      }

      return slides;
    } catch (error) {
      console.error('LibreOffice conversion failed:', error);
      return [];
    }
  }

  private async getSlideTimensions(filePath: string): Promise<{width: number, height: number, aspectRatio: number}> {
    try {
      // Default PowerPoint slide dimensions (widescreen 16:9)
      const defaultDimensions = {
        width: 1920,
        height: 1080,
        aspectRatio: 16/9
      };

      // Try to extract dimensions from PowerPoint file
      const zip = new JSZip.default();
      const fileBuffer = fs.readFileSync(filePath);
      const pptxZip = await zip.loadAsync(fileBuffer);

      const presentationFile = pptxZip.file('ppt/presentation.xml');
      if (presentationFile) {
        const presentationXml = await presentationFile.async('text');
        const parser = new xml2js.Parser();
        const data = await parser.parseStringPromise(presentationXml);

        // Try to extract slide size from presentation XML
        const slideSize = data?.['p:presentation']?.['p:sldSz']?.[0]?.$;
        if (slideSize?.cx && slideSize?.cy) {
          const width = parseInt(slideSize.cx) / 12700; // Convert from EMUs to pixels
          const height = parseInt(slideSize.cy) / 12700;
          return {
            width: Math.round(width),
            height: Math.round(height),
            aspectRatio: width / height
          };
        }
      }

      return defaultDimensions;
    } catch (error) {
      console.error('Failed to extract slide dimensions:', error);
      return {
        width: 1920,
        height: 1080,
        aspectRatio: 16/9
      };
    }
  }

  private async convertWithPuppeteer(filePath: string, settings: ConversionSettings): Promise<SlideData[]> {
    try {
      console.log('Starting Puppeteer-based conversion...');
      
      // First convert PowerPoint to HTML using LibreOffice
      const outputDir = path.join(this.workDir, 'puppeteer_output');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Convert to HTML presentation
      const htmlPath = path.join(outputDir, 'presentation.html');
      await execAsync(`libreoffice --headless --convert-to html --outdir "${outputDir}" "${filePath}"`);

      if (!fs.existsSync(htmlPath)) {
        throw new Error('HTML conversion failed');
      }

      // Get slide dimensions
      const dimensions = await this.getSlideTimensions(filePath);

      // Launch Puppeteer and capture slides
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
      });

      const page = await browser.newPage();
      
      // Set viewport to match slide dimensions
      await page.setViewport({
        width: dimensions.width,
        height: dimensions.height,
        deviceScaleFactor: settings.imageQuality === 'high' ? 3 : settings.imageQuality === 'medium' ? 2 : 1
      });

      // Load the HTML file
      const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

      // Try to detect slide structure and capture each slide
      const slides: SlideData[] = [];
      
      // This is a simplified approach - in production you'd need more sophisticated parsing
      const slideElements = await page.$$('div[style*="page-break"], .slide, [class*="slide"]');
      
      if (slideElements.length === 0) {
        // If no slide structure detected, capture the entire page as one slide
        const screenshotPath = path.join(this.workDir, 'slide_001.png');
        await page.screenshot({
          path: screenshotPath,
          type: 'png',
          fullPage: true
        });

        slides.push({
          slideNumber: 1,
          imagePath: screenshotPath,
          aspectRatio: dimensions.aspectRatio,
          originalWidth: dimensions.width,
          originalHeight: dimensions.height
        });
      } else {
        // Capture each detected slide
        for (let i = 0; i < slideElements.length; i++) {
          const slideNumber = i + 1;
          const screenshotPath = path.join(this.workDir, `slide_${slideNumber.toString().padStart(3, '0')}.png`);
          
          await slideElements[i].screenshot({
            path: screenshotPath,
            type: 'png'
          });

          slides.push({
            slideNumber,
            imagePath: screenshotPath,
            aspectRatio: dimensions.aspectRatio,
            originalWidth: dimensions.width,
            originalHeight: dimensions.height
          });
        }
      }

      await browser.close();
      return slides;

    } catch (error) {
      console.error('Puppeteer conversion failed:', error);
      return [];
    }
  }

  private async enhancedZipExtraction(filePath: string, settings: ConversionSettings): Promise<SlideData[]> {
    console.log('Using enhanced ZIP extraction with composite rendering...');
    
    const zip = new JSZip.default();
    const fileBuffer = fs.readFileSync(filePath);
    const pptxZip = await zip.loadAsync(fileBuffer);

    // Get slide dimensions
    const dimensions = await this.getSlideTimensions(filePath);

    // Extract slide relationships
    const slideRels = await this.extractSlideRelationships(pptxZip);
    const slides: SlideData[] = [];

    // Process each slide with enhanced rendering
    for (let i = 0; i < slideRels.length; i++) {
      const slideNumber = i + 1;
      const slide = await this.processSlideEnhanced(pptxZip, slideRels[i], slideNumber, settings, dimensions);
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

  private async processSlideEnhanced(
    pptxZip: JSZip.default, 
    slideFile: string, 
    slideNumber: number, 
    settings: ConversionSettings,
    dimensions: {width: number, height: number, aspectRatio: number}
  ): Promise<SlideData | null> {
    try {
      const slideImagePath = path.join(this.workDir, `slide_${slideNumber.toString().padStart(3, '0')}.png`);
      
      // Try multiple extraction methods in order of quality
      let slideImageFound = false;

      // Method 1: Look for embedded slide preview images
      slideImageFound = await this.extractSlideImage(pptxZip, slideNumber, slideImagePath);
      
      if (!slideImageFound) {
        // Method 2: Extract and composite all slide elements
        slideImageFound = await this.renderCompositeSlide(pptxZip, slideFile, slideImagePath, slideNumber, dimensions);
      }

      if (!slideImageFound) {
        // Method 3: Create enhanced text-based slide
        await this.renderSlideFromXML(pptxZip, slideFile, slideImagePath, slideNumber, dimensions);
      }

      // Extract slide notes if requested
      let notes: string | undefined;
      if (settings.includeNotes) {
        notes = await this.extractSlideNotes(pptxZip, slideNumber);
      }

      return {
        slideNumber,
        imagePath: slideImagePath,
        notes,
        aspectRatio: dimensions.aspectRatio,
        originalWidth: dimensions.width,
        originalHeight: dimensions.height
      };
    } catch (error) {
      console.error(`Failed to process slide ${slideNumber}:`, error);
      return null;
    }
  }

  private async renderCompositeSlide(
    pptxZip: JSZip.default,
    slideFile: string,
    outputPath: string,
    slideNumber: number,
    dimensions: {width: number, height: number, aspectRatio: number}
  ): Promise<boolean> {
    try {
      console.log(`Creating composite slide ${slideNumber}...`);

      // Extract all media files for this slide
      const mediaFiles = await this.extractSlideMedia(pptxZip, slideNumber);
      
      // Parse slide XML to get layout and text information
      const slideData = await this.parseSlideXML(pptxZip, slideFile);
      
      // Create base canvas with proper dimensions
      const canvas = sharp({
        create: {
          width: dimensions.width,
          height: dimensions.height,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      });

      // Build composite layers
      const layers = [];

      // Add background if exists
      if (slideData.background) {
        layers.push({
          input: slideData.background,
          top: 0,
          left: 0
        });
      }

      // Add media files (images, shapes) with positioning
      for (const media of mediaFiles) {
        if (fs.existsSync(media.path)) {
          layers.push({
            input: media.path,
            top: Math.round(media.top || 0),
            left: Math.round(media.left || 0)
          });
        }
      }

      // Create text overlay for text elements
      if (slideData.textElements.length > 0) {
        const textOverlay = await this.createTextOverlay(slideData.textElements, dimensions);
        if (textOverlay) {
          layers.push({
            input: textOverlay,
            top: 0,
            left: 0
          });
        }
      }

      // Composite all layers
      if (layers.length > 0) {
        await canvas.composite(layers).png().toFile(outputPath);
        return true;
      }

      return false;
    } catch (error) {
      console.error(`Failed to create composite slide ${slideNumber}:`, error);
      return false;
    }
  }

  private async extractSlideMedia(pptxZip: JSZip.default, slideNumber: number): Promise<Array<{path: string, top?: number, left?: number}>> {
    const mediaFiles: Array<{path: string, top?: number, left?: number}> = [];
    
    try {
      // Extract media from the media folder
      const mediaFolder = pptxZip.folder('ppt/media');
      if (mediaFolder) {
        mediaFolder.forEach(async (relativePath, file) => {
          if (relativePath.match(/\.(png|jpg|jpeg|gif|svg)$/i)) {
            const mediaPath = path.join(this.workDir, `media_${slideNumber}_${relativePath}`);
            const buffer = await file.async('nodebuffer');
            fs.writeFileSync(mediaPath, buffer);
            
            mediaFiles.push({
              path: mediaPath,
              top: 0, // Would need to parse slide XML for actual positioning
              left: 0
            });
          }
        });
      }
    } catch (error) {
      console.error(`Failed to extract media for slide ${slideNumber}:`, error);
    }
    
    return mediaFiles;
  }

  private async parseSlideXML(pptxZip: JSZip.default, slideFile: string): Promise<{textElements: any[], background?: string}> {
    try {
      const slideXmlFile = pptxZip.file(`ppt/slides/${slideFile}`);
      if (!slideXmlFile) {
        return { textElements: [] };
      }

      const slideXml = await slideXmlFile.async('text');
      const parser = new xml2js.Parser();
      const slideData = await parser.parseStringPromise(slideXml);

      // Extract text elements with positioning and formatting
      const textElements = this.extractTextFromSlideWithPositioning(slideData);
      
      return {
        textElements,
        background: undefined // Would parse background information here
      };
    } catch (error) {
      console.error('Failed to parse slide XML:', error);
      return { textElements: [] };
    }
  }

  private extractTextFromSlideWithPositioning(slideData: any): any[] {
    const textElements: any[] = [];
    
    try {
      const sld = slideData['p:sld'];
      if (sld && sld['p:cSld'] && sld['p:cSld'][0] && sld['p:cSld'][0]['p:spTree']) {
        const shapes = sld['p:cSld'][0]['p:spTree'][0]['p:sp'] || [];
        
        for (const shape of shapes) {
          if (shape['p:txBody'] && shape['p:txBody'][0] && shape['p:txBody'][0]['a:p']) {
            const paragraphs = shape['p:txBody'][0]['a:p'];
            
            // Extract positioning from shape transform
            let x = 0, y = 0, width = 100, height = 50;
            if (shape['p:spPr'] && shape['p:spPr'][0] && shape['p:spPr'][0]['a:xfrm']) {
              const transform = shape['p:spPr'][0]['a:xfrm'][0];
              if (transform['a:off']) {
                x = parseInt(transform['a:off'][0]['$']['x']) / 12700 || 0; // Convert EMUs to pixels
                y = parseInt(transform['a:off'][0]['$']['y']) / 12700 || 0;
              }
              if (transform['a:ext']) {
                width = parseInt(transform['a:ext'][0]['$']['cx']) / 12700 || 100;
                height = parseInt(transform['a:ext'][0]['$']['cy']) / 12700 || 50;
              }
            }
            
            for (const paragraph of paragraphs) {
              if (paragraph['a:r']) {
                for (const run of paragraph['a:r']) {
                  if (run['a:t'] && run['a:t'][0]) {
                    textElements.push({
                      text: run['a:t'][0],
                      x: Math.round(x),
                      y: Math.round(y),
                      width: Math.round(width),
                      height: Math.round(height),
                      fontSize: 24, // Would parse from run properties
                      fontFamily: 'Arial' // Would parse from run properties
                    });
                  }
                }
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Error extracting positioned text from slide:', error);
    }

    return textElements;
  }

  private async createTextOverlay(textElements: any[], dimensions: {width: number, height: number}): Promise<Buffer | null> {
    try {
      // Create SVG with positioned text elements
      const svg = `
        <svg width="${dimensions.width}" height="${dimensions.height}" xmlns="http://www.w3.org/2000/svg">
          ${textElements.map(element => 
            `<text x="${element.x}" y="${element.y + (element.fontSize || 24)}" 
                   font-family="${element.fontFamily || 'Arial'}" 
                   font-size="${element.fontSize || 24}" 
                   fill="#000000">
              ${this.escapeXml(element.text)}
            </text>`
          ).join('')}
        </svg>
      `;

      return Buffer.from(svg);
    } catch (error) {
      console.error('Failed to create text overlay:', error);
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

  private async renderSlideFromXML(pptxZip: JSZip.default, slideFile: string, outputPath: string, slideNumber: number, dimensions?: {width: number, height: number, aspectRatio: number}): Promise<void> {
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
      
      // Create a slide image with the extracted content using proper dimensions
      const slideDimensions = dimensions || { width: 1920, height: 1080, aspectRatio: 16/9 };
      await this.createSlideImage(outputPath, slideNumber, textElements, slideDimensions);
    } catch (error) {
      console.error(`Failed to render slide from XML:`, error);
      // Create a basic slide as fallback
      const slideDimensions = dimensions || { width: 1920, height: 1080, aspectRatio: 16/9 };
      await this.createSlideImage(outputPath, slideNumber, [`Slide ${slideNumber}`], slideDimensions);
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

  private async createSlideImage(outputPath: string, slideNumber: number, textElements: string[], dimensions: {width: number, height: number, aspectRatio: number}): Promise<void> {
    // Use the proper dimensions maintaining aspect ratio
    const width = dimensions.width;
    const height = dimensions.height;
    
    // Calculate font sizes based on slide dimensions
    const baseFontSize = Math.max(16, Math.min(48, width / 40));
    const titleFontSize = Math.max(24, Math.min(72, width / 25));
    
    // Create base slide background with proper aspect ratio
    const svg = `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#ffffff" stroke="#e5e5e5" stroke-width="2"/>
        <text x="${width * 0.05}" y="${height * 0.15}" font-family="Arial, sans-serif" font-size="${titleFontSize}" font-weight="bold" fill="#1f2937">
          Slide ${slideNumber}
        </text>
        ${textElements.map((text, index) => 
          `<text x="${width * 0.05}" y="${height * 0.25 + (index * baseFontSize * 1.5)}" font-family="Arial, sans-serif" font-size="${baseFontSize}" fill="#374151">
            ${this.escapeXml(text.substring(0, Math.floor(width / 12)))}${text.length > Math.floor(width / 12) ? '...' : ''}
          </text>`
        ).join('')}
        <text x="${width * 0.05}" y="${height * 0.92}" font-family="Arial, sans-serif" font-size="${Math.max(12, baseFontSize * 0.7)}" fill="#6b7280">
          PowerPoint Slide Converted to SCORM - Aspect Ratio: ${dimensions.aspectRatio.toFixed(2)}:1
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

  private async extractNotesFromOriginal(filePath: string, slideNumber: number): Promise<string | undefined> {
    try {
      // Try to extract notes using LibreOffice if possible
      const outputDir = path.join(this.workDir, 'notes_extraction');
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      // Convert to text to extract notes
      const textPath = path.join(outputDir, 'notes.txt');
      await execAsync(`libreoffice --headless --convert-to txt --outdir "${outputDir}" "${filePath}"`);

      if (fs.existsSync(textPath)) {
        const textContent = fs.readFileSync(textPath, 'utf-8');
        // This is a simplified extraction - in production you'd want more sophisticated parsing
        const lines = textContent.split('\n');
        const slideNotes = lines.filter(line => 
          line.trim().length > 0 && 
          !line.includes('Slide') && 
          line.length > 10
        );
        
        if (slideNotes.length >= slideNumber) {
          return slideNotes[slideNumber - 1]?.trim();
        }
      }

      return undefined;
    } catch (error) {
      console.error(`Failed to extract notes from original for slide ${slideNumber}:`, error);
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
