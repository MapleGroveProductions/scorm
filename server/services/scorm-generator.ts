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
    // Check if we have visual recreations
    const hasVisualRecreations = slides.some(slide => (slide as any).htmlContent);
    
    if (hasVisualRecreations) {
      await this.generateVisualTrainingPlayer(slides, settings, fileName);
      return;
    }

    // Fall back to template-based approach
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

  private async generateVisualTrainingPlayer(slides: SlideData[], settings: ConversionSettings, fileName: string): Promise<void> {
    const courseTitle = fileName.replace('.pptx', '');
    
    // Generate slide elements with visual recreations
    const slideElements = slides.map((slide, index) => {
      const slideData = slide as any;
      if (slideData.htmlContent) {
        return `<div class="training-slide-wrapper" data-slide="${index + 1}" style="display: ${index === 0 ? 'block' : 'none'}">
          ${slideData.htmlContent}
        </div>`;
      } else {
        // Fallback for slides without visual recreation
        return `
          <div class="training-slide-wrapper" data-slide="${index + 1}" style="display: ${index === 0 ? 'block' : 'none'}">
            <div class="training-slide">
              <div class="slide-container">
                <img src="slides/slide_${(index + 1).toString().padStart(3, '0')}.png" 
                     alt="Slide ${index + 1}" 
                     style="max-width: 100%; max-height: 100%; object-fit: contain;" />
              </div>
            </div>
          </div>
        `;
      }
    }).join('');

    const playerHtml = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${courseTitle} - Interactive Training</title>
        <style>
          ${this.generateVisualTrainingCSS()}
        </style>
        <script src="scorm-api.js"></script>
      </head>
      <body>
        <div class="visual-training-container">
          ${slideElements}
        </div>
        
        <script>
          ${this.generateVisualTrainingJS(slides.length)}
        </script>
      </body>
      </html>
    `;

    fs.writeFileSync(path.join(this.outputDir, 'index.html'), playerHtml);
  }

  private generateVisualTrainingCSS(): string {
    return `
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }

      body {
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        overflow: hidden;
      }

      .visual-training-container {
        width: 100vw;
        height: 100vh;
        position: relative;
      }

      .training-slide-wrapper {
        width: 100%;
        height: 100%;
        position: absolute;
        top: 0;
        left: 0;
      }

      .training-slide {
        width: 100vw;
        height: 100vh;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        position: relative;
        overflow: hidden;
      }

      .slide-container {
        max-width: 90vw;
        max-height: 80vh;
        transform-origin: center;
        position: relative;
      }

      .slide-element {
        transition: all 0.3s ease;
        box-sizing: border-box;
      }

      .slide-element.text {
        word-wrap: break-word;
        overflow-wrap: break-word;
      }

      .slide-element.image {
        overflow: hidden;
      }

      .slide-element.graphic {
        border: 2px solid #ddd;
        border-radius: 8px;
      }

      .slide-element.hover-effect:hover {
        transform: scale(1.05);
        box-shadow: 0 4px 16px rgba(0,0,0,0.2);
        z-index: 100;
        cursor: pointer;
      }

      .slide-element.click-reveal {
        cursor: pointer;
        opacity: 0.8;
        transition: all 0.3s ease;
      }

      .slide-element.click-reveal:hover {
        opacity: 1;
      }

      .slide-element.click-reveal.revealed {
        background-color: rgba(255,255,0,0.2);
        border: 2px solid #ffcc00;
        animation: pulse 1s ease-in-out;
      }

      @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.02); }
        100% { transform: scale(1); }
      }

      .navigation-controls {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 20px;
        background: rgba(0,0,0,0.8);
        padding: 12px 24px;
        border-radius: 25px;
        z-index: 1000;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
      }

      .nav-btn {
        background: #4CAF50;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 20px;
        cursor: pointer;
        font-size: 14px;
        font-weight: bold;
        transition: all 0.3s ease;
        box-shadow: 0 2px 10px rgba(76, 175, 80, 0.3);
      }

      .nav-btn:hover {
        background: #45a049;
        transform: translateY(-2px);
        box-shadow: 0 4px 15px rgba(76, 175, 80, 0.4);
      }

      .nav-btn:disabled {
        background: #cccccc;
        cursor: not-allowed;
        transform: none;
        box-shadow: none;
      }

      .slide-counter {
        color: white;
        font-weight: bold;
        min-width: 120px;
        text-align: center;
        font-size: 14px;
      }

      .progress-indicator {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 4px;
        background: rgba(0,0,0,0.1);
        z-index: 1000;
      }

      .progress-bar {
        height: 100%;
        background: linear-gradient(90deg, #4CAF50, #45a049);
        transition: width 0.5s ease;
        box-shadow: 0 0 10px rgba(76, 175, 80, 0.5);
      }

      /* Responsive design */
      @media (max-width: 768px) {
        .slide-container {
          transform: scale(0.8);
        }
        
        .navigation-controls {
          bottom: 10px;
          padding: 8px 16px;
        }
        
        .nav-btn {
          padding: 8px 16px;
          font-size: 12px;
        }

        .slide-counter {
          font-size: 12px;
          min-width: 100px;
        }
      }

      @media (max-width: 480px) {
        .slide-container {
          transform: scale(0.6);
        }

        .navigation-controls {
          gap: 15px;
        }
      }

      /* Loading animation */
      .loading {
        display: flex;
        justify-content: center;
        align-items: center;
        height: 100vh;
        color: white;
        font-size: 18px;
      }

      .spinner {
        border: 4px solid rgba(255,255,255,0.3);
        border-radius: 50%;
        border-top: 4px solid white;
        width: 40px;
        height: 40px;
        animation: spin 1s linear infinite;
        margin-right: 15px;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
  }

  private generateVisualTrainingJS(totalSlides: number): string {
    return `
      let currentSlide = 1;
      let totalSlides = ${totalSlides};
      let scormAPI = null;

      function initializeTraining() {
        console.log('Initializing interactive training...');
        
        // Initialize SCORM API
        initializeSCORM();
        
        // Initialize slide counter
        updateNavigation();
        updateProgress();
        
        // Initialize click-to-reveal elements
        initializeClickToReveal();
        
        // Track initial slide view
        trackSlideView(1);
      }

      function initializeSCORM() {
        try {
          if (typeof SCORMapi !== 'undefined') {
            scormAPI = SCORMapi;
            scormAPI.LMSInitialize('');
            scormAPI.LMSSetValue('cmi.core.lesson_status', 'incomplete');
            scormAPI.LMSCommit('');
            console.log('SCORM initialized successfully');
          }
        } catch (error) {
          console.warn('SCORM initialization failed:', error);
        }
      }

      function initializeClickToReveal() {
        const clickElements = document.querySelectorAll('.click-reveal');
        clickElements.forEach(element => {
          element.addEventListener('click', function() {
            this.classList.toggle('revealed');
            
            // SCORM tracking for interaction
            if (scormAPI) {
              const timestamp = Date.now();
              scormAPI.LMSSetValue('cmi.interactions.' + timestamp + '.id', this.id);
              scormAPI.LMSSetValue('cmi.interactions.' + timestamp + '.type', 'other');
              scormAPI.LMSSetValue('cmi.interactions.' + timestamp + '.result', 'correct');
              scormAPI.LMSCommit('');
            }
          });
        });
      }

      function nextSlide() {
        if (currentSlide < totalSlides) {
          showSlide(currentSlide + 1);
        }
      }

      function previousSlide() {
        if (currentSlide > 1) {
          showSlide(currentSlide - 1);
        }
      }

      function showSlide(slideNumber) {
        const slides = document.querySelectorAll('.training-slide-wrapper');
        
        // Hide current slide
        if (slides[currentSlide - 1]) {
          slides[currentSlide - 1].style.display = 'none';
        }
        
        // Show target slide with animation
        if (slides[slideNumber - 1]) {
          slides[slideNumber - 1].style.display = 'block';
          slides[slideNumber - 1].style.opacity = '0';
          slides[slideNumber - 1].style.transform = 'translateX(100px)';
          
          setTimeout(() => {
            slides[slideNumber - 1].style.transition = 'all 0.5s ease';
            slides[slideNumber - 1].style.opacity = '1';
            slides[slideNumber - 1].style.transform = 'translateX(0)';
          }, 10);
          
          currentSlide = slideNumber;
        }
        
        updateNavigation();
        updateProgress();
        trackSlideView(slideNumber);
      }

      function updateNavigation() {
        const prevBtn = document.querySelector('.prev-btn');
        const nextBtn = document.querySelector('.next-btn');
        const counter = document.querySelector('.slide-counter');
        
        if (prevBtn) prevBtn.disabled = currentSlide === 1;
        if (nextBtn) nextBtn.disabled = currentSlide === totalSlides;
        if (counter) counter.textContent = \`Slide \${currentSlide} of \${totalSlides}\`;
      }

      function updateProgress() {
        const progressBar = document.querySelector('.progress-bar');
        if (progressBar) {
          const progress = (currentSlide / totalSlides) * 100;
          progressBar.style.width = progress + '%';
        }
      }

      function trackSlideView(slideNumber) {
        if (scormAPI) {
          scormAPI.LMSSetValue('cmi.core.lesson_location', slideNumber.toString());
          
          // Calculate completion percentage
          const completion = Math.round((slideNumber / totalSlides) * 100);
          scormAPI.LMSSetValue('cmi.core.score.raw', completion.toString());
          
          // Mark as completed if last slide
          if (slideNumber === totalSlides) {
            scormAPI.LMSSetValue('cmi.core.lesson_status', 'completed');
            scormAPI.LMSSetValue('cmi.core.score.raw', '100');
            showCompletionMessage();
          } else {
            scormAPI.LMSSetValue('cmi.core.lesson_status', 'incomplete');
          }
          
          scormAPI.LMSCommit('');
        }
      }

      function showCompletionMessage() {
        setTimeout(() => {
          const message = document.createElement('div');
          message.style.cssText = \`
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(76, 175, 80, 0.95);
            color: white;
            padding: 20px 40px;
            border-radius: 10px;
            font-size: 18px;
            font-weight: bold;
            z-index: 2000;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
          \`;
          message.textContent = 'Training Completed Successfully! 🎉';
          document.body.appendChild(message);
          
          setTimeout(() => {
            message.remove();
          }, 3000);
        }, 1000);
      }

      // Keyboard navigation
      document.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          nextSlide();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          previousSlide();
        }
      });

      // Touch/swipe support for mobile
      let touchStartX = 0;
      let touchEndX = 0;

      document.addEventListener('touchstart', function(e) {
        touchStartX = e.changedTouches[0].screenX;
      });

      document.addEventListener('touchend', function(e) {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
      });

      function handleSwipe() {
        const swipeThreshold = 50;
        const diff = touchStartX - touchEndX;
        
        if (Math.abs(diff) > swipeThreshold) {
          if (diff > 0) {
            nextSlide(); // Swipe left - next slide
          } else {
            previousSlide(); // Swipe right - previous slide
          }
        }
      }

      // Initialize when page loads
      document.addEventListener('DOMContentLoaded', initializeTraining);

      // Cleanup SCORM on page unload
      window.addEventListener('beforeunload', function() {
        if (scormAPI) {
          scormAPI.LMSFinish('');
        }
      });
    `;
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
