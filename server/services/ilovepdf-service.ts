import * as fs from 'fs';
import * as path from 'path';
import FormData from 'form-data';
import fetch from 'node-fetch';
import * as JSZip from 'jszip';

export interface ILovePDFTask {
  server: string;
  task: string;
}

export class ILovePDFService {
  private publicKey: string;
  private secretKey: string;
  private baseUrl = 'https://api.ilovepdf.com/v1';
  private authToken: string | null = null;

  constructor(apiKey: string) {
    // Use environment variables for proper key separation
    this.publicKey = process.env.ILOVEPDF_PUBLIC_KEY || apiKey;
    this.secretKey = process.env.ILOVEPDF_SECRET_KEY || '';
    
    console.log(`🔑 iLovePDF configured with public key: ${this.publicKey ? 'Yes' : 'No'}`);
    console.log(`🔑 iLovePDF configured with secret key: ${this.secretKey ? 'Yes' : 'No'}`);
  }

  private async getAuthToken(): Promise<string> {
    if (this.authToken) {
      return this.authToken;
    }

    console.log('🔐 Getting authentication token...');
    console.log(`🔑 Using public key: ${this.publicKey.substring(0, 20)}...`);
    
    const response = await fetch(`${this.baseUrl}/auth`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        public_key: this.publicKey
      })
    });

    console.log(`📡 Auth Response Status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Auth Error:`, errorText);
      throw new Error(`Authentication failed: ${response.status} ${errorText}`);
    }

    const data: any = await response.json();
    this.authToken = data.token;
    console.log('✅ Authentication successful, token obtained');
    return this.authToken!;
  }

  async convertPowerPointToImages(pptxPath: string, outputDir: string): Promise<string[]> {
    console.log('🚀 Starting iLovePDF API conversion: PPTX → PDF → JPG');
    console.log(`📁 Input file: ${pptxPath}`);
    console.log(`📂 Output directory: ${outputDir}`);

    if (!this.publicKey) {
      throw new Error('iLovePDF public key is required');
    }

    try {
      // Step 1: Convert PPTX to PDF using office tool
      console.log('🔄 Step 1: Converting PPTX to PDF with iLovePDF office tool...');
      const pdfPath = await this.convertOfficeToPDF(pptxPath, outputDir);
      console.log(`✅ PDF created: ${pdfPath}`);
      
      // Step 2: Convert PDF to JPG images using pdfjpg tool
      console.log('🔄 Step 2: Converting PDF to JPG images with iLovePDF pdfjpg tool...');
      const imageFiles = await this.convertPDFToImages(pdfPath, outputDir);
      
      console.log(`🎉 SUCCESS: Generated ${imageFiles.length} slide images using iLovePDF API`);
      return imageFiles;

    } catch (error: any) {
      console.error('❌ iLovePDF API conversion failed:', error);
      throw new Error(`iLovePDF API failed: ${error?.message || 'Unknown error'}`);
    }
  }

  private async convertOfficeToPDF(pptxPath: string, outputDir: string): Promise<string> {
    console.log('📝 Starting office → PDF conversion task...');
    
    // Start office to PDF task
    const task = await this.startTask('officepdf');
    console.log(`📋 Created task: ${task.task} on server: ${task.server}`);
    
    // Upload PPTX file
    console.log('📤 Uploading PPTX file to iLovePDF...');
    const uploadResponse = await this.uploadFile(task, pptxPath);
    console.log('✅ File uploaded successfully');
    
    // Process the conversion with uploaded file reference
    console.log('⚙️ Processing PPTX → PDF conversion...');
    await this.processTask(task, {
      tool: 'officepdf',
      files: [{
        server_filename: uploadResponse.server_filename,
        filename: path.basename(pptxPath)
      }]
    });
    console.log('✅ Conversion completed');
    
    // Download the PDF
    const pdfPath = path.join(outputDir, 'converted.pdf');
    console.log('📥 Downloading converted PDF...');
    await this.downloadFile(task, pdfPath);
    console.log(`✅ PDF saved to: ${pdfPath}`);
    
    return pdfPath;
  }

  private async convertPDFToImages(pdfPath: string, outputDir: string): Promise<string[]> {
    console.log('🖼️ Starting PDF → JPG conversion task...');
    
    // Start PDF to JPG task
    const task = await this.startTask('pdfjpg');
    console.log(`📋 Created pdfjpg task: ${task.task} on server: ${task.server}`);
    
    // Upload PDF file
    console.log('📤 Uploading PDF file to iLovePDF...');
    const uploadResponse = await this.uploadFile(task, pdfPath);
    console.log('✅ PDF uploaded successfully');
    
    // Process the conversion with high quality settings
    console.log('⚙️ Processing PDF → JPG conversion with high quality...');
    await this.processTask(task, {
      tool: 'pdfjpg',
      files: [{
        server_filename: uploadResponse.server_filename,
        filename: path.basename(pdfPath)
      }],
      pdfjpg_mode: 'pages',
      quality: 'high'
    });
    console.log('✅ JPG conversion completed');
    
    // Download the ZIP file containing images
    const zipPath = path.join(outputDir, 'images.zip');
    console.log('📥 Downloading JPG images ZIP file...');
    await this.downloadFile(task, zipPath);
    console.log(`✅ ZIP file saved to: ${zipPath}`);
    
    // Extract images from ZIP
    console.log('📦 Extracting slide images from ZIP...');
    const imageFiles = await this.extractImagesFromZip(zipPath, outputDir);
    console.log(`✅ Extracted ${imageFiles.length} slide images`);
    
    return imageFiles;
  }

  private async startTask(tool: string): Promise<ILovePDFTask> {
    console.log(`🔄 Starting ${tool} task...`);
    
    const token = await this.getAuthToken();
    
    // Add retry logic for temporary failures
    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      attempts++;
      console.log(`🔄 Attempt ${attempts}/${maxAttempts} for ${tool} task...`);
      
      try {
        // Test different endpoint formats based on documentation
        const response = await fetch(`${this.baseUrl}/start/${tool}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        console.log(`📡 API Response Status: ${response.status}`);
        console.log(`📡 API Response Headers:`, Object.fromEntries(response.headers.entries()));

        if (response.ok) {
          const data: any = await response.json();
          console.log(`📋 Task Created Successfully:`, data);
          return {
            server: data.server,
            task: data.task
          };
        }

        // Handle specific error cases
        const errorText = await response.text();
        console.error(`❌ API Error Response (${response.status}):`, errorText);
        
        if (response.status === 404) {
          throw new Error(`iLovePDF endpoint not found. Tool '${tool}' may not be available or URL is incorrect.`);
        } else if (response.status === 429) {
          // Rate limited - wait before retry
          if (attempts < maxAttempts) {
            console.log(`⏳ Rate limited, waiting 2 seconds before retry...`);
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
        } else if (response.status >= 500) {
          // Server error - retry
          if (attempts < maxAttempts) {
            console.log(`⏳ Server error, waiting before retry...`);
            await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
            continue;
          }
        }
        
        throw new Error(`Failed to start ${tool} task: ${response.status} ${errorText}`);
        
      } catch (error: any) {
        if (attempts === maxAttempts) {
          throw error;
        }
        console.log(`⏳ Network error, retrying... (${error.message})`);
        await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
      }
    }
    
    throw new Error(`Failed to start ${tool} task after ${maxAttempts} attempts`);
  }

  private async uploadFile(task: ILovePDFTask, filePath: string): Promise<any> {
    console.log(`📤 Uploading file to: https://${task.server}/v1/upload`);
    
    // Validate file exists and get details
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }
    
    const fileStats = fs.statSync(filePath);
    const fileName = path.basename(filePath);
    const fileSize = fileStats.size;
    
    if (fileSize === 0) {
      throw new Error(`File is empty: ${filePath}`);
    }
    
    console.log(`📄 File Details:`, {
      fileName,
      fileSize: `${(fileSize / 1024 / 1024).toFixed(2)} MB`,
      filePath,
      exists: fs.existsSync(filePath),
      isValidSize: fileSize > 0
    });
    
    // Read file content to validate it's not corrupted
    let fileBuffer: Buffer;
    try {
      fileBuffer = fs.readFileSync(filePath);
      console.log(`📊 File buffer validation:`, {
        bufferSize: fileBuffer.length,
        isValidBuffer: Buffer.isBuffer(fileBuffer),
        firstBytes: fileBuffer.slice(0, 10).toString('hex'),
        lastBytes: fileBuffer.slice(-10).toString('hex')
      });
      
      if (fileBuffer.length === 0) {
        throw new Error('File buffer is empty');
      }
      
      // Check if this looks like a PPTX file (should start with PK signature)
      const isPKZip = fileBuffer.slice(0, 2).toString('hex') === '504b';
      console.log(`📦 File format check: isPKZip=${isPKZip}, signature=${fileBuffer.slice(0, 4).toString('hex')}`);
      
    } catch (error) {
      console.error('❌ File reading error:', error);
      throw new Error(`Cannot read file: ${error}`);
    }
    
    const token = await this.getAuthToken();
    
    console.log(`🔧 Creating FormData...`);
    const form = new FormData();
    form.append('task', task.task);
    
    // Ensure proper file extension and content type for iLovePDF
    const properFileName = fileName.endsWith('.pptx') ? fileName : `${fileName}.pptx`;
    
    // Try different FormData approaches to debug the issue
    console.log(`📁 FormData approach: Using file buffer directly`);
    
    // Approach 1: Use file buffer directly (more reliable than streams)
    form.append('file', fileBuffer, {
      filename: properFileName,
      contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    });
    
    console.log(`📁 Uploading file: ${properFileName} (${fileSize} bytes)`);
    console.log(`📋 FormData validation:`);
    
    // Debug FormData contents
    try {
      const formHeaders = form.getHeaders();
      console.log(`📄 FormData headers:`, formHeaders);
      console.log(`📏 Content-Length:`, formHeaders['content-length'] || 'Not set');
      
      // Log FormData boundary for debugging
      const boundary = formHeaders['content-type']?.match(/boundary=(.+)/)?.[1];
      console.log(`🔖 FormData boundary:`, boundary);
      
    } catch (error) {
      console.error('❌ FormData headers error:', error);
    }

    const response = await fetch(`https://${task.server}/v1/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        ...form.getHeaders()
      },
      body: form
    });

    console.log(`📤 Upload Response Status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Upload Error Response:`, errorText);
      throw new Error(`Failed to upload file: ${response.status} ${errorText}`);
    }

    const result = await response.json();
    console.log(`✅ Upload Success:`, result);
    
    // Validate upload result has file information
    if (!result.server_filename && !result.filename) {
      console.warn('⚠️ Upload result missing filename - this may cause processing issues');
    }
    
    return result;
  }

  private async processTask(task: ILovePDFTask, params: any = {}): Promise<any> {
    console.log(`⚙️ Processing task at: https://${task.server}/v1/process`);
    
    const token = await this.getAuthToken();
    
    const body = {
      task: task.task,
      tool: params.tool || 'officepdf',
      ...params
    };

    console.log(`📤 Process Request Body:`, body);

    const response = await fetch(`https://${task.server}/v1/process`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    console.log(`⚙️ Process Response Status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Process Error:`, errorText);
      throw new Error(`Failed to process task: ${response.status} ${errorText}`);
    }

    const result = await response.json();
    console.log(`✅ Process Success:`, result);
    return result;
  }

  private async downloadFile(task: ILovePDFTask, outputPath: string): Promise<void> {
    console.log(`📥 Downloading from: https://${task.server}/v1/download/${task.task}`);
    
    const token = await this.getAuthToken();
    
    const response = await fetch(`https://${task.server}/v1/download/${task.task}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    console.log(`📥 Download Response Status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ Download Error:`, errorText);
      throw new Error(`Failed to download file: ${response.status} ${errorText}`);
    }

    const buffer = await response.buffer();
    fs.writeFileSync(outputPath, buffer);
    console.log(`✅ File saved to: ${outputPath}`);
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
      console.log('🔍 Testing iLovePDF API connectivity...');
      console.log(`🌐 API Base URL: ${this.baseUrl}`);
      console.log(`🔑 Public Key Present: ${this.publicKey ? 'Yes' : 'No'}`);
      console.log(`🔑 Secret Key Present: ${this.secretKey ? 'Yes' : 'No'}`);
      
      // Test authentication
      const token = await this.getAuthToken();
      console.log(`✅ Authentication test successful`);
      
      // Test starting a task
      const task = await this.startTask('officepdf');
      console.log(`✅ Task creation test successful`);
      
      return true;
    } catch (error: any) {
      console.error('❌ API connectivity test failed:', error?.message);
      return false;
    }
  }
}