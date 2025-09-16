import * as fs from 'fs';
import * as path from 'path';
import * as yauzl from 'yauzl';

// @ts-ignore - No types available for iLovePDF Node.js library
import ILovePDFApi from '@ilovepdf/ilovepdf-nodejs';
// @ts-ignore 
import ILovePDFFile from '@ilovepdf/ilovepdf-nodejs/ILovePDFFile.js';

/**
 * Optimized iLovePDF service with minimal logging and proper error handling
 */
export class OfficialILovePDFService {
  private api: any;

  constructor() {
    const publicKey = process.env.ILOVEPDF_PUBLIC_KEY;
    const secretKey = process.env.ILOVEPDF_SECRET_KEY;
    
    if (!publicKey || !secretKey) {
      throw new Error('iLovePDF API keys not found in environment variables');
    }
    
    this.api = new ILovePDFApi(publicKey, secretKey);
  }

  async convertPowerPointToImages(pptxPath: string, outputDir: string): Promise<string[]> {
    try {
      // Step 1: Convert PPTX to PDF using officepdf tool
      const pdfPath = await this.convertOfficeToPDF(pptxPath, outputDir);
      
      // Step 2: Convert PDF to JPG images using pdfjpg tool
      const imageFiles = await this.convertPDFToImages(pdfPath, outputDir);
      
      return imageFiles;

    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Official iLovePDF API failed: ${errorMessage}`);
    }
  }

  private async convertOfficeToPDF(pptxPath: string, outputDir: string): Promise<string> {
    const task = this.api.newTask('officepdf');
    
    try {
      await task.start();
      
      const file = new ILovePDFFile(pptxPath);
      await task.addFile(file);
      
      await task.process();
      
      const result = await task.download();
      
      const pdfPath = path.join(outputDir, 'converted.pdf');
      fs.writeFileSync(pdfPath, result);
      
      return pdfPath;
      
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`OfficePDF conversion failed: ${errorMessage}`);
    }
  }

  private async convertPDFToImages(pdfPath: string, outputDir: string): Promise<string[]> {
    const task = this.api.newTask('pdfjpg');
    
    try {
      await task.start();
      
      const file = new ILovePDFFile(pdfPath);
      await task.addFile(file);
      
      await task.process({
        pdfjpg_mode: 'pages',
        quality: 'high'
      });
      
      const result = await task.download();
      
      const zipPath = path.join(outputDir, 'images.zip');
      fs.writeFileSync(zipPath, result);
      
      return await this.extractImageFiles(zipPath, outputDir);
      
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`PDF to JPG conversion failed: ${errorMessage}`);
    }
  }

  private async extractImageFiles(zipPath: string, outputDir: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const imageFiles: string[] = [];
      
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err) {
          reject(new Error(`Failed to open ZIP file: ${err.message}`));
          return;
        }

        if (!zipfile) {
          reject(new Error('ZIP file is undefined'));
          return;
        }

        zipfile.readEntry();
        
        zipfile.on('entry', (entry) => {
          if (/\/$/.test(entry.fileName)) {
            zipfile.readEntry();
          } else if (entry.fileName.toLowerCase().endsWith('.jpg') || 
                     entry.fileName.toLowerCase().endsWith('.jpeg')) {
            
            zipfile.openReadStream(entry, (err, readStream) => {
              if (err) {
                reject(new Error(`Failed to read entry: ${err.message}`));
                return;
              }

              if (!readStream) {
                reject(new Error('Read stream is undefined'));
                return;
              }

              const outputPath = path.join(outputDir, path.basename(entry.fileName));
              const writeStream = fs.createWriteStream(outputPath);
              
              readStream.pipe(writeStream);
              
              writeStream.on('finish', () => {
                imageFiles.push(outputPath);
                zipfile.readEntry();
              });
              
              writeStream.on('error', (error) => {
                reject(new Error(`Write error: ${error.message}`));
              });
            });
          } else {
            zipfile.readEntry();
          }
        });
        
        zipfile.on('end', () => {
          resolve(imageFiles.sort());
        });
        
        zipfile.on('error', (error) => {
          reject(new Error(`ZIP processing error: ${error.message}`));
        });
      });
    });
  }
}