import * as fs from 'fs';
import * as path from 'path';
import * as FormData from 'form-data';
import fetch from 'node-fetch';
import * as JSZip from 'jszip';

export interface ILovePDFTask {
  server: string;
  task: string;
}

export class ILovePDFService {
  private apiKey: string;
  private baseUrl = 'https://api.ilovepdf.com/v1';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async convertPowerPointToImages(pptxPath: string, outputDir: string): Promise<string[]> {
    console.log('Starting PowerPoint to image conversion with iLovePDF API...');

    try {
      // Step 1: Convert PPTX to PDF
      console.log('Step 1: Converting PPTX to PDF...');
      const pdfPath = await this.convertOfficeToPDF(pptxPath, outputDir);
      
      // Step 2: Convert PDF to JPG images
      console.log('Step 2: Converting PDF to JPG images...');
      const imageFiles = await this.convertPDFToImages(pdfPath, outputDir);
      
      console.log(`Successfully converted to ${imageFiles.length} slide images`);
      return imageFiles;

    } catch (error: any) {
      console.error('Error in iLovePDF conversion:', error);
      throw new Error(`iLovePDF conversion failed: ${error?.message || 'Unknown error'}`);
    }
  }

  private async convertOfficeToPDF(pptxPath: string, outputDir: string): Promise<string> {
    // Start office to PDF task
    const task = await this.startTask('officepdf');
    
    // Upload PPTX file
    const uploadResponse = await this.uploadFile(task, pptxPath);
    
    // Process the conversion
    await this.processTask(task);
    
    // Download the PDF
    const pdfPath = path.join(outputDir, 'converted.pdf');
    await this.downloadFile(task, pdfPath);
    
    return pdfPath;
  }

  private async convertPDFToImages(pdfPath: string, outputDir: string): Promise<string[]> {
    // Start PDF to JPG task
    const task = await this.startTask('pdfjpg');
    
    // Upload PDF file
    const uploadResponse = await this.uploadFile(task, pdfPath);
    
    // Process the conversion with high quality settings
    await this.processTask(task, {
      pdfjpg_mode: 'pages',
      quality: 'high'
    });
    
    // Download the ZIP file containing images
    const zipPath = path.join(outputDir, 'images.zip');
    await this.downloadFile(task, zipPath);
    
    // Extract images from ZIP
    return await this.extractImagesFromZip(zipPath, outputDir);
  }

  private async startTask(tool: string): Promise<ILovePDFTask> {
    const response = await fetch(`${this.baseUrl}/start/${tool}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to start ${tool} task: ${response.status} ${errorText}`);
    }

    const data: any = await response.json();
    return {
      server: data.server,
      task: data.task
    };
  }

  private async uploadFile(task: ILovePDFTask, filePath: string): Promise<any> {
    const form = new (FormData as any)();
    form.append('task', task.task);
    form.append('file', fs.createReadStream(filePath));

    const response = await fetch(`${task.server}/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        ...form.getHeaders()
      },
      body: form
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to upload file: ${response.status} ${errorText}`);
    }

    return await response.json();
  }

  private async processTask(task: ILovePDFTask, params: any = {}): Promise<any> {
    const body = {
      task: task.task,
      ...params
    };

    const response = await fetch(`${task.server}/process`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to process task: ${response.status} ${errorText}`);
    }

    return await response.json();
  }

  private async downloadFile(task: ILovePDFTask, outputPath: string): Promise<void> {
    const response = await fetch(`${task.server}/download/${task.task}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to download file: ${response.status} ${errorText}`);
    }

    const buffer = await response.buffer();
    fs.writeFileSync(outputPath, buffer);
  }

  private async extractImagesFromZip(zipPath: string, outputDir: string): Promise<string[]> {
    
    try {
      const zipBuffer = fs.readFileSync(zipPath);
      const zip = await JSZip.loadAsync(zipBuffer);
      const imageFiles: string[] = [];

      // Extract all JPG files from the ZIP
      for (const filename of Object.keys(zip.files)) {
        const file = zip.files[filename];
        
        if (!file.dir && filename.toLowerCase().endsWith('.jpg')) {
          const imageBuffer = await file.async('nodebuffer');
          
          // Create sequential slide names
          const slideNumber = this.extractSlideNumber(filename);
          const slideName = `slide_${slideNumber.toString().padStart(3, '0')}.jpg`;
          const imagePath = path.join(outputDir, slideName);
          
          fs.writeFileSync(imagePath, imageBuffer);
          imageFiles.push(imagePath);
          
          console.log(`Extracted slide image: ${slideName}`);
        }
      }

      // Sort image files by slide number
      imageFiles.sort((a, b) => {
        const aNum = this.extractSlideNumberFromPath(a);
        const bNum = this.extractSlideNumberFromPath(b);
        return aNum - bNum;
      });

      // Clean up ZIP file
      if (fs.existsSync(zipPath)) {
        fs.unlinkSync(zipPath);
      }

      return imageFiles;

    } catch (error: any) {
      console.error('Error extracting images from ZIP:', error);
      throw new Error(`Failed to extract images: ${error?.message || 'Unknown error'}`);
    }
  }

  private extractSlideNumber(filename: string): number {
    // Extract slide number from filename like "page_1.jpg" or "slide_001.jpg"
    const match = filename.match(/(\d+)/);
    return match ? parseInt(match[1]) : 1;
  }

  private extractSlideNumberFromPath(filePath: string): number {
    const filename = path.basename(filePath);
    const match = filename.match(/slide_(\d+)/);
    return match ? parseInt(match[1]) : 1;
  }

  async checkAPIStatus(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/start/officepdf`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });

      return response.ok;
    } catch (error) {
      console.error('iLovePDF API check failed:', error);
      return false;
    }
  }
}