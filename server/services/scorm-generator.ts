import * as fs from 'fs';
import * as path from 'path';
import { SlideData } from './pptx-processor';
import { ConversionSettings } from '@shared/schema';

export class SCORMGenerator {
  private outputDir: string;
  private templateDir: string;

  constructor(outputDir: string) {
    this.outputDir = outputDir;
    this.templateDir = path.join(process.cwd(), 'server', 'templates');
    
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  }

  async generateSCORMPackage(
    slides: SlideData[], 
    settings: ConversionSettings,
    fileName: string
  ): Promise<string> {
    // Create SCORM directory structure
    const slidesDir = path.join(this.outputDir, 'slides');
    if (!fs.existsSync(slidesDir)) {
      fs.mkdirSync(slidesDir, { recursive: true });
    }

    // Copy slide images to slides directory
    for (const slide of slides) {
      const destPath = path.join(slidesDir, `slide_${slide.slideNumber.toString().padStart(3, '0')}.png`);
      fs.copyFileSync(slide.imagePath, destPath);
    }

    // Generate imsmanifest.xml
    await this.generateManifest(slides, fileName);

    // Generate HTML5 player from template
    await this.generatePlayer(slides, settings, fileName);

    // Copy SCORM API wrapper
    await this.copySCORMAPI();

    return this.outputDir;
  }

  private async generateManifest(slides: SlideData[], fileName: string): Promise<void> {
    const identifier = `SCORM_${Date.now()}`;
    const orgIdentifier = `ORG_${Date.now()}`;
    const itemIdentifier = `ITEM_${Date.now()}`;
    const resourceIdentifier = `RES_${Date.now()}`;
    
    const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="${identifier}" version="1.0" 
          xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" 
          xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2" 
          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" 
          xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
    <adlcp:location>imsmanifest.xml</adlcp:location>
  </metadata>
  
  <organizations default="${orgIdentifier}">
    <organization identifier="${orgIdentifier}">
      <title>${fileName.replace('.pptx', '')} - SCORM Course</title>
      <item identifier="${itemIdentifier}" identifierref="${resourceIdentifier}">
        <title>${fileName.replace('.pptx', '')}</title>
        <adlcp:maxtimeallowed>PT2H</adlcp:maxtimeallowed>
        <adlcp:timelimitaction>continue,no message</adlcp:timelimitaction>
        <adlcp:datafromlms></adlcp:datafromlms>
        <adlcp:masteryscore>80</adlcp:masteryscore>
      </item>
    </organization>
  </organizations>
  
  <resources>
    <resource identifier="${resourceIdentifier}" type="webcontent" adlcp:scormtype="sco" href="index.html">
      <file href="index.html"/>
      <file href="scorm-api.js"/>
      <metadata>
        <adlcp:location>metadata.xml</adlcp:location>
      </metadata>
      ${slides.map(slide => 
        `      <file href="slides/slide_${slide.slideNumber.toString().padStart(3, '0')}.png"/>`
      ).join('\n')}
    </resource>
  </resources>
  
</manifest>`;

    fs.writeFileSync(path.join(this.outputDir, 'imsmanifest.xml'), manifestXml);
  }

  private async generatePlayer(slides: SlideData[], settings: ConversionSettings, fileName: string): Promise<void> {
    const templatePath = path.join(this.templateDir, 'scorm-player.html');
    
    if (!fs.existsSync(templatePath)) {
      throw new Error(`SCORM player template not found at: ${templatePath}`);
    }

    let playerHtml = fs.readFileSync(templatePath, 'utf-8');

    // Replace template variables
    const courseTitle = fileName.replace('.pptx', '');
    const totalSlides = slides.length;
    const initialProgress = Math.round(100 / totalSlides);
    
    const slidesData = JSON.stringify(slides.map(s => ({ 
      slideNumber: s.slideNumber, 
      notes: s.notes || null 
    })));
    
    const settingsData = JSON.stringify(settings);

    playerHtml = playerHtml
      .replace(/{{COURSE_TITLE}}/g, courseTitle)
      .replace(/{{TOTAL_SLIDES}}/g, totalSlides.toString())
      .replace(/{{INITIAL_PROGRESS}}/g, initialProgress.toString())
      .replace(/{{SLIDES_DATA}}/g, slidesData)
      .replace(/{{SETTINGS_DATA}}/g, settingsData);

    fs.writeFileSync(path.join(this.outputDir, 'index.html'), playerHtml);
  }

  private async copySCORMAPI(): Promise<void> {
    const apiTemplatePath = path.join(this.templateDir, 'scorm-api.js');
    
    if (!fs.existsSync(apiTemplatePath)) {
      throw new Error(`SCORM API template not found at: ${apiTemplatePath}`);
    }

    const apiDestPath = path.join(this.outputDir, 'scorm-api.js');
    fs.copyFileSync(apiTemplatePath, apiDestPath);
  }
}
