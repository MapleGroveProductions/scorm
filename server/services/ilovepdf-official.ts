import * as fs from 'fs';
import * as path from 'path';

// @ts-ignore - No types available for iLovePDF Node.js library
import ILovePDFApi from '@ilovepdf/ilovepdf-nodejs';
// @ts-ignore 
import ILovePDFFile from '@ilovepdf/ilovepdf-nodejs/ILovePDFFile';

export class OfficialILovePDFService {
  private api: any;

  constructor() {
    const publicKey = process.env.ILOVEPDF_PUBLIC_KEY;
    const secretKey = process.env.ILOVEPDF_SECRET_KEY;
    
    console.log(`🔑 Official iLovePDF configured with public key: ${publicKey ? 'Yes' : 'No'}`);
    console.log(`🔑 Official iLovePDF configured with secret key: ${secretKey ? 'Yes' : 'No'}`);
    
    if (!publicKey || !secretKey) {
      throw new Error('iLovePDF API keys not found in environment variables');
    }
    
    this.api = new ILovePDFApi(publicKey, secretKey);
  }

  async convertPowerPointToImages(pptxPath: string, outputDir: string): Promise<string[]> {
    console.log('🚀 Starting Official iLovePDF API conversion: PPTX → PDF → JPG');
    console.log(`📁 Input file: ${pptxPath}`);
    console.log(`📂 Output directory: ${outputDir}`);

    try {
      // Step 1: Convert PPTX to PDF using officepdf tool
      console.log('🔄 Step 1: Converting PPTX to PDF with Official iLovePDF library...');
      const pdfPath = await this.convertOfficeToPDF(pptxPath, outputDir);
      console.log(`✅ PDF created: ${pdfPath}`);
      
      // Step 2: Convert PDF to JPG images using pdfjpg tool
      console.log('🔄 Step 2: Converting PDF to JPG images with Official iLovePDF library...');
      const imageFiles = await this.convertPDFToImages(pdfPath, outputDir);
      
      console.log(`🎉 SUCCESS: Generated ${imageFiles.length} slide images using Official iLovePDF library`);
      return imageFiles;

    } catch (error: any) {
      console.error('❌ Official iLovePDF API conversion failed:', error);
      throw new Error(`Official iLovePDF API failed: ${error?.message || 'Unknown error'}`);
    }
  }

  private async convertOfficeToPDF(pptxPath: string, outputDir: string): Promise<string> {
    console.log('📝 Starting officepdf task with Official library...');
    
    // Create officepdf task
    const task = this.api.newTask('officepdf');
    
    try {
      // Start the task
      console.log('🚀 Starting officepdf task...');
      await task.start();
      console.log(`✅ Task started, remaining files: ${task.remainingFiles}`);
      
      // Add PPTX file
      console.log('📤 Adding PPTX file to task...');
      const file = new ILovePDFFile(pptxPath);
      await task.addFile(file);
      console.log('✅ File added successfully');
      
      // Process the conversion
      console.log('⚙️ Processing PPTX → PDF conversion...');
      await task.process();
      console.log('✅ Conversion completed');
      
      // Download the result
      console.log('📥 Downloading converted PDF...');
      const result = await task.download();
      
      // Save the downloaded file
      const pdfPath = path.join(outputDir, 'converted.pdf');
      fs.writeFileSync(pdfPath, result);
      console.log(`✅ PDF saved to: ${pdfPath}`);
      
      return pdfPath;
      
    } catch (error: any) {
      console.error('❌ OfficePDF conversion error:', error);
      throw new Error(`OfficePDF conversion failed: ${error?.message || 'Unknown error'}`);
    }
  }

  private async convertPDFToImages(pdfPath: string, outputDir: string): Promise<string[]> {
    console.log('🖼️ Starting pdfjpg task with Official library...');
    
    // Create pdfjpg task
    const task = this.api.newTask('pdfjpg');
    
    try {
      // Start the task
      console.log('🚀 Starting pdfjpg task...');
      await task.start();
      console.log(`✅ Task started, remaining files: ${task.remainingFiles}`);
      
      // Add PDF file
      console.log('📤 Adding PDF file to task...');
      const file = new ILovePDFFile(pdfPath);
      await task.addFile(file);
      console.log('✅ File added successfully');
      
      // Process the conversion with high quality settings
      console.log('⚙️ Processing PDF → JPG conversion...');
      await task.process({
        pdfjpg_mode: 'pages'
      });
      console.log('✅ JPG conversion completed');
      
      // Download the result (ZIP file with images)
      console.log('📥 Downloading JPG images...');
      const result = await task.download();
      
      // Save and extract the ZIP file
      const zipPath = path.join(outputDir, 'images.zip');
      fs.writeFileSync(zipPath, result);
      console.log(`✅ ZIP file saved to: ${zipPath}`);
      
      // Extract images from ZIP using JSZip
      console.log('📦 Extracting slide images from ZIP...');
      const imageFiles = await this.extractImagesFromZip(zipPath, outputDir);
      console.log(`✅ Extracted ${imageFiles.length} slide images`);
      
      return imageFiles;
      
    } catch (error: any) {
      console.error('❌ PDFJPG conversion error:', error);
      throw new Error(`PDFJPG conversion failed: ${error?.message || 'Unknown error'}`);
    }
  }

  private async extractImagesFromZip(zipPath: string, outputDir: string): Promise<string[]> {
    const JSZip = await import('jszip').then(m => m.default);
    
    try {
      const zipData = fs.readFileSync(zipPath);
      const zip = await JSZip.loadAsync(zipData);
      const imageFiles: string[] = [];
      
      for (const [fileName, file] of Object.entries(zip.files)) {
        if (!file.dir && (fileName.endsWith('.jpg') || fileName.endsWith('.jpeg') || fileName.endsWith('.png'))) {
          const imageData = await (file as any).async('nodebuffer');
          const imagePath = path.join(outputDir, fileName);
          fs.writeFileSync(imagePath, imageData);
          imageFiles.push(imagePath);
          console.log(`✅ Extracted: ${fileName}`);
        }
      }
      
      // Clean up ZIP file
      fs.unlinkSync(zipPath);
      
      return imageFiles.sort(); // Sort for consistent ordering
      
    } catch (error: any) {
      console.error('❌ ZIP extraction error:', error);
      throw new Error(`Failed to extract images from ZIP: ${error?.message || 'Unknown error'}`);
    }
  }
}