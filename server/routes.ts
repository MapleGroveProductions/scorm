import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import * as path from "path";
import * as fs from "fs";
import { storage } from "./storage";
import { insertConversionSchema, conversionSettingsSchema } from "@shared/schema";
import { PPTXProcessor } from "./services/pptx-processor";
import { SCORMGenerator } from "./services/scorm-generator";
import { ZipPackager } from "./services/zip-packager";

// Configure multer for file uploads
const upload = multer({
  dest: './uploads/',
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' || 
        file.originalname.endsWith('.pptx')) {
      cb(null, true);
    } else {
      cb(new Error('Only .pptx files are allowed'));
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Upload PowerPoint file and create conversion job
  app.post('/api/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const settings = conversionSettingsSchema.parse(JSON.parse(req.body.settings || '{}'));
      
      const conversionData = insertConversionSchema.parse({
        fileName: req.file.originalname,
        fileSize: req.file.size,
        settings
      });

      const conversion = await storage.createConversion(conversionData);

      // Start conversion process asynchronously
      processConversion(conversion.id, req.file.path, settings).catch(console.error);

      res.json({ conversionId: conversion.id });
    } catch (error: any) {
      console.error('Upload error:', error);
      res.status(500).json({ error: error.message || 'Upload failed' });
    }
  });

  // Get conversion status
  app.get('/api/conversion/:id', async (req, res) => {
    try {
      const conversion = await storage.getConversion(req.params.id);
      if (!conversion) {
        return res.status(404).json({ error: 'Conversion not found' });
      }
      res.json(conversion);
    } catch (error: any) {
      console.error('Status check error:', error);
      res.status(500).json({ error: error.message || 'Status check failed' });
    }
  });

  // Download completed SCORM package
  app.get('/api/download/:id', async (req, res) => {
    try {
      const conversion = await storage.getConversion(req.params.id);
      if (!conversion) {
        return res.status(404).json({ error: 'Conversion not found' });
      }

      if (conversion.status !== 'completed' || !conversion.outputPath) {
        return res.status(400).json({ error: 'Conversion not completed' });
      }

      if (!fs.existsSync(conversion.outputPath)) {
        return res.status(404).json({ error: 'Package file not found' });
      }

      const fileName = conversion.fileName.replace('.pptx', '_scorm.zip');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Type', 'application/zip');
      
      const fileStream = fs.createReadStream(conversion.outputPath);
      fileStream.pipe(res);
    } catch (error: any) {
      console.error('Download error:', error);
      res.status(500).json({ error: error.message || 'Download failed' });
    }
  });

  // Preview SCORM package endpoint
  app.get('/api/preview/:id', async (req, res) => {
    const { id } = req.params;
    
    try {
      const conversion = await storage.getConversion(id);
      if (!conversion) {
        return res.status(404).json({ error: 'Conversion not found' });
      }

      if (conversion.status !== 'completed') {
        return res.status(400).json({ error: 'Conversion not completed yet' });
      }

      // Check if we have the original output directory
      const outputDir = path.join('./output', id);
      const indexPath = path.join(outputDir, 'index.html');
      
      if (fs.existsSync(indexPath)) {
        // Serve the actual SCORM player
        return res.sendFile(path.resolve(indexPath));
      }

      // Fallback: Show preview information
      res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>SCORM Package Preview</title>
          <style>
            body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 0; padding: 20px; background: #f8fafc; }
            .container { max-width: 800px; margin: 0 auto; }
            .preview-card { background: white; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); padding: 40px; text-align: center; }
            .success-icon { width: 80px; height: 80px; background: #10b981; border-radius: 50%; margin: 0 auto 20px; display: flex; align-items: center; justify-content: center; }
            .checkmark { color: white; font-size: 40px; font-weight: bold; }
            h1 { color: #111827; margin-bottom: 12px; font-size: 28px; }
            .subtitle { color: #6b7280; margin-bottom: 30px; font-size: 16px; }
            .details { background: #f9fafb; border-radius: 8px; padding: 20px; margin: 30px 0; }
            .detail-item { display: flex; justify-content: space-between; margin: 8px 0; }
            .detail-label { font-weight: 500; color: #374151; }
            .detail-value { color: #6b7280; }
            .download-hint { color: #059669; background: #ecfdf5; padding: 16px; border-radius: 8px; margin-top: 20px; }
            .lms-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-top: 20px; }
            .lms-item { background: #f3f4f6; padding: 12px; border-radius: 6px; font-size: 14px; color: #374151; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="preview-card">
              <div class="success-icon">
                <div class="checkmark">✓</div>
              </div>
              <h1>SCORM Package Ready!</h1>
              <p class="subtitle">Your PowerPoint presentation has been successfully converted to a SCORM 1.2 training package</p>
              
              <div class="details">
                <div class="detail-item">
                  <span class="detail-label">File Name:</span>
                  <span class="detail-value">${conversion.fileName || 'presentation'}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">Total Slides:</span>
                  <span class="detail-value">${conversion.slideCount || 'Multiple'}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">Package Format:</span>
                  <span class="detail-value">SCORM 1.2</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">Image Quality:</span>
                  <span class="detail-value">High Resolution (300 DPI)</span>
                </div>
              </div>

              <div class="download-hint">
                <strong>Ready for LMS Upload!</strong><br>
                Download the package and upload it to your Learning Management System to see the full interactive training experience with slide navigation, progress tracking, and completion reporting.
              </div>

              <h3 style="margin: 30px 0 15px; color: #374151;">Compatible LMS Platforms</h3>
              <div class="lms-grid">
                <div class="lms-item">✓ Moodle</div>
                <div class="lms-item">✓ Blackboard</div>
                <div class="lms-item">✓ Canvas</div>
                <div class="lms-item">✓ Cornerstone</div>
                <div class="lms-item">✓ SAP SuccessFactors</div>
                <div class="lms-item">✓ Totara</div>
              </div>
            </div>
          </div>
        </body>
        </html>
      `);

    } catch (error) {
      console.error('Preview error:', error);
      res.status(500).json({ error: 'Failed to preview package' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

async function processConversion(conversionId: string, filePath: string, settings: any) {
  try {
    // Update status to processing
    await storage.updateConversion(conversionId, { 
      status: 'processing', 
      progress: 0 
    });

    // Create temp directories
    const tempDir = path.join('./temp', conversionId);
    const outputDir = path.join('./output', conversionId);
    
    if (!fs.existsSync('./temp')) fs.mkdirSync('./temp');
    if (!fs.existsSync('./output')) fs.mkdirSync('./output');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    // Copy file with proper .pptx extension for iLovePDF
    const conversionRecord = await storage.getConversion(conversionId);
    const originalName = conversionRecord?.fileName || 'presentation.pptx';
    const properFileName = originalName.endsWith('.pptx') ? originalName : `${originalName}.pptx`;
    const pptxFilePath = path.join(tempDir, properFileName);
    
    console.log(`📁 Copying file with proper extension: ${path.basename(filePath)} → ${properFileName}`);
    fs.copyFileSync(filePath, pptxFilePath);
    
    // Validate the copied file
    const copiedStats = fs.statSync(pptxFilePath);
    console.log(`📊 Copied file validation:`, {
      originalSize: fs.statSync(filePath).size,
      copiedSize: copiedStats.size,
      sizesMatch: fs.statSync(filePath).size === copiedStats.size,
      exists: fs.existsSync(pptxFilePath)
    });

    // Process PowerPoint file
    const processor = new PPTXProcessor(tempDir);
    
    // Update progress
    await storage.updateConversion(conversionId, { progress: 25 });
    
    const slides = await processor.processPPTX(pptxFilePath, settings);
    
    if (slides.length === 0) {
      throw new Error('No slides found in PowerPoint file');
    }

    // Update slide count and progress
    await storage.updateConversion(conversionId, { 
      slideCount: slides.length, 
      progress: 50 
    });

    // Generate SCORM package
    const scormGenerator = new SCORMGenerator(outputDir);
    const conversion = await storage.getConversion(conversionId);
    
    await scormGenerator.generateSCORMPackage(slides, settings, conversion?.fileName || 'presentation');
    
    // Update progress
    await storage.updateConversion(conversionId, { progress: 75 });

    // Create ZIP package
    const zipPackager = new ZipPackager();
    const zipPath = path.join('./downloads', `${conversionId}.zip`);
    
    if (!fs.existsSync('./downloads')) fs.mkdirSync('./downloads');
    
    await zipPackager.createZip(outputDir, zipPath);

    // Update completion status
    await storage.updateConversion(conversionId, {
      status: 'completed',
      progress: 100,
      outputPath: zipPath,
      completedAt: new Date()
    });

    // Cleanup temporary files
    await processor.cleanup();
    fs.rmSync(filePath, { force: true }); // Remove uploaded file
    
  } catch (error: any) {
    console.error(`Conversion failed for ${conversionId}:`, error);
    await storage.updateConversion(conversionId, {
      status: 'error',
      errorMessage: error.message || 'Unknown error occurred'
    });
  }
}
