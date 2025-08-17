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
    processor.cleanup();
    fs.rmSync(filePath, { force: true }); // Remove uploaded file
    
  } catch (error: any) {
    console.error(`Conversion failed for ${conversionId}:`, error);
    await storage.updateConversion(conversionId, {
      status: 'error',
      errorMessage: error.message || 'Unknown error occurred'
    });
  }
}
