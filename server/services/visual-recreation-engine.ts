import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';
import { ConversionSettings } from '@shared/schema';

export interface VisualElement {
  type: 'text' | 'shape' | 'image' | 'background' | 'graphic';
  x: number;
  y: number;
  width: number;
  height: number;
  styles: {
    backgroundColor?: string;
    color?: string;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    borderRadius?: string;
    border?: string;
    backgroundImage?: string;
    backgroundSize?: string;
    backgroundPosition?: string;
  };
  content?: string;
  imagePath?: string;
  rotation?: number;
  zIndex?: number;
}

export interface RecreatedSlide {
  slideNumber: number;
  elements: VisualElement[];
  background: {
    color?: string;
    gradient?: string;
    image?: string;
  };
  dimensions: {
    width: number;
    height: number;
    aspectRatio: number;
  };
  interactiveElements: {
    navigation: boolean;
    clickToReveal: string[];
    hoverEffects: string[];
  };
}

export class VisualRecreationEngine {
  private workDir: string;

  constructor(workDir: string) {
    this.workDir = workDir;
  }

  async recreateSlideVisually(
    slideData: any,
    slideImagePath: string,
    slideNumber: number,
    dimensions: {width: number, height: number, aspectRatio: number},
    settings: ConversionSettings
  ): Promise<RecreatedSlide> {
    console.log(`Creating visual recreation for slide ${slideNumber}...`);

    // Analyze the rendered slide image to extract visual patterns
    const imageAnalysis = await this.analyzeSlideImage(slideImagePath);
    
    // Convert slide elements to CSS-recreatable format
    const visualElements = await this.convertElementsToCSS(slideData.elements, imageAnalysis, dimensions);
    
    // Extract background styling
    const backgroundStyles = await this.extractBackgroundStyles(slideData.background, imageAnalysis);
    
    // Add interactive elements based on content analysis
    const interactiveElements = await this.generateInteractiveElements(slideData.elements);

    return {
      slideNumber,
      elements: visualElements,
      background: backgroundStyles,
      dimensions,
      interactiveElements
    };
  }

  private async analyzeSlideImage(imagePath: string): Promise<{
    dominantColors: string[];
    backgroundType: 'solid' | 'gradient' | 'image';
    textRegions: Array<{x: number, y: number, width: number, height: number}>;
    shapeRegions: Array<{x: number, y: number, width: number, height: number, type: string}>;
  }> {
    try {
      const image = sharp(imagePath);
      const metadata = await image.metadata();
      
      // Extract dominant colors using Sharp's stats
      const stats = await image.stats();
      const dominantColors = stats.channels.map((channel, index) => {
        const rgb = [0, 0, 0];
        rgb[index] = Math.round(channel.mean);
        return `rgb(${rgb.join(',')})`;
      });

      // Simple analysis - in production you'd use more sophisticated image analysis
      return {
        dominantColors,
        backgroundType: 'solid', // Would analyze actual background pattern
        textRegions: [], // Would use OCR or pattern recognition
        shapeRegions: [] // Would use shape detection algorithms
      };
    } catch (error) {
      console.error('Error analyzing slide image:', error);
      return {
        dominantColors: ['#ffffff', '#000000'],
        backgroundType: 'solid',
        textRegions: [],
        shapeRegions: []
      };
    }
  }

  private async convertElementsToCSS(
    elements: any[],
    imageAnalysis: any,
    dimensions: {width: number, height: number}
  ): Promise<VisualElement[]> {
    const visualElements: VisualElement[] = [];

    for (const element of elements) {
      try {
        const visualElement = await this.convertSingleElementToCSS(element, dimensions);
        if (visualElement) {
          visualElements.push(visualElement);
        }
      } catch (error) {
        console.error('Error converting element to CSS:', error);
      }
    }

    return visualElements;
  }

  private async convertSingleElementToCSS(
    element: any,
    dimensions: {width: number, height: number}
  ): Promise<VisualElement | null> {
    const baseElement: Partial<VisualElement> = {
      x: element.x || 0,
      y: element.y || 0,
      width: element.width || 100,
      height: element.height || 50,
      rotation: element.rotation || 0,
      zIndex: this.getZIndexForType(element.type)
    };

    switch (element.type) {
      case 'p:sp': // Text shapes
        return {
          ...baseElement,
          type: 'text',
          content: element.text?.join(' ') || 'Text Content',
          styles: {
            fontSize: element.formatting?.fontSize || 18,
            fontFamily: element.formatting?.fontFamily || 'Arial, sans-serif',
            color: element.formatting?.color || '#000000',
            fontWeight: element.formatting?.bold ? 'bold' : 'normal',
            backgroundColor: 'transparent',
            ...this.generateResponsiveTextStyles(element, dimensions)
          }
        } as VisualElement;

      case 'p:pic': // Images
        return {
          ...baseElement,
          type: 'image',
          imagePath: element.imageData?.path,
          styles: {
            backgroundImage: element.imageData?.path ? `url(${element.imageData.path})` : undefined,
            backgroundSize: 'contain',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            ...this.generateImageStyles(element, dimensions)
          }
        } as VisualElement;

      case 'p:graphicFrame': // Charts, tables
        return {
          ...baseElement,
          type: 'graphic',
          content: element.graphicData?.content || 'Chart/Table',
          styles: {
            backgroundColor: '#f0f0f0',
            border: '2px solid #cccccc',
            borderRadius: '8px',
            ...this.generateGraphicStyles(element, dimensions)
          }
        } as VisualElement;

      default:
        return null;
    }
  }

  private getZIndexForType(type: string): number {
    switch (type) {
      case 'p:pic': return 1; // Images in background
      case 'p:graphicFrame': return 2; // Graphics in middle
      case 'p:sp': return 3; // Text on top
      default: return 1;
    }
  }

  private generateResponsiveTextStyles(element: any, dimensions: {width: number, height: number}): any {
    const baseFontSize = element.formatting?.fontSize || 18;
    const scaleFactor = Math.min(dimensions.width / 1920, dimensions.height / 1080);
    
    return {
      fontSize: Math.max(12, Math.round(baseFontSize * scaleFactor)),
      lineHeight: '1.4',
      textAlign: this.detectTextAlignment(element),
      padding: '8px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: this.detectTextAlignment(element) === 'center' ? 'center' : 'flex-start'
    };
  }

  private generateImageStyles(element: any, dimensions: {width: number, height: number}): any {
    return {
      borderRadius: '4px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      objectFit: 'contain'
    };
  }

  private generateGraphicStyles(element: any, dimensions: {width: number, height: number}): any {
    return {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: Math.max(14, Math.round(16 * Math.min(dimensions.width / 1920, 1))),
      color: '#666666'
    };
  }

  private detectTextAlignment(element: any): 'left' | 'center' | 'right' {
    // Simple heuristic - in production you'd parse alignment from PowerPoint XML
    const x = element.x || 0;
    const width = element.width || 100;
    const slideWidth = 1920; // Default slide width
    
    const centerPosition = x + (width / 2);
    const slideCenter = slideWidth / 2;
    
    if (Math.abs(centerPosition - slideCenter) < 100) {
      return 'center';
    } else if (x < slideWidth * 0.3) {
      return 'left';
    } else {
      return 'right';
    }
  }

  private async extractBackgroundStyles(background: any, imageAnalysis: any): Promise<any> {
    if (!background) {
      return {
        color: '#ffffff'
      };
    }

    switch (background.type) {
      case 'solid':
        return {
          color: background.color || '#ffffff'
        };
      
      case 'gradient':
        return {
          gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        };
      
      case 'image':
        return {
          image: background.imagePath,
          color: '#ffffff' // Fallback
        };
      
      default:
        return {
          color: '#ffffff'
        };
    }
  }

  private async generateInteractiveElements(elements: any[]): Promise<any> {
    const clickToReveal: string[] = [];
    const hoverEffects: string[] = [];

    // Analyze elements to determine which should be interactive
    for (const element of elements) {
      if (element.type === 'p:sp' && element.text) {
        // Text elements that could be click-to-reveal
        const text = element.text.join(' ').toLowerCase();
        if (text.includes('click') || text.includes('reveal') || text.includes('more')) {
          clickToReveal.push(`element-${element.x}-${element.y}`);
        }
      }
      
      if (element.type === 'p:pic' || element.type === 'p:graphicFrame') {
        // Images and graphics get hover effects
        hoverEffects.push(`element-${element.x}-${element.y}`);
      }
    }

    return {
      navigation: true, // Always add navigation
      clickToReveal,
      hoverEffects
    };
  }

  async generateHTMLSlide(recreatedSlide: RecreatedSlide): Promise<string> {
    const slideId = `slide-${recreatedSlide.slideNumber}`;
    
    const elementsHTML = recreatedSlide.elements.map((element, index) => {
      const elementId = `element-${recreatedSlide.slideNumber}-${index}`;
      const styles = this.generateElementCSS(element);
      
      let content = '';
      if (element.type === 'text') {
        content = `<div class="text-content">${this.escapeHtml(element.content || '')}</div>`;
      } else if (element.type === 'image' && element.imagePath) {
        content = `<img src="${element.imagePath}" alt="Slide Image" style="width: 100%; height: 100%; object-fit: contain;">`;
      } else if (element.type === 'graphic') {
        content = `<div class="graphic-content">${this.escapeHtml(element.content || '')}</div>`;
      }

      const interactiveClass = recreatedSlide.interactiveElements.hoverEffects.includes(elementId) ? 'hover-effect' : '';
      const clickRevealClass = recreatedSlide.interactiveElements.clickToReveal.includes(elementId) ? 'click-reveal' : '';

      return `
        <div id="${elementId}" 
             class="slide-element ${element.type} ${interactiveClass} ${clickRevealClass}"
             style="${styles}">
          ${content}
        </div>
      `;
    }).join('');

    const backgroundStyles = this.generateBackgroundCSS(recreatedSlide.background);

    return `
      <div id="${slideId}" class="training-slide" style="${backgroundStyles}">
        <div class="slide-container" style="position: relative; width: ${recreatedSlide.dimensions.width}px; height: ${recreatedSlide.dimensions.height}px; margin: 0 auto;">
          ${elementsHTML}
        </div>
        
        ${recreatedSlide.interactiveElements.navigation ? `
          <div class="navigation-controls">
            <button class="nav-btn prev-btn" onclick="previousSlide()">Previous</button>
            <span class="slide-counter">Slide ${recreatedSlide.slideNumber}</span>
            <button class="nav-btn next-btn" onclick="nextSlide()">Next</button>
          </div>
        ` : ''}
        
        <div class="progress-indicator">
          <div class="progress-bar" style="width: ${(recreatedSlide.slideNumber / 10) * 100}%"></div>
        </div>
      </div>
    `;
  }

  private generateElementCSS(element: VisualElement): string {
    const baseStyles = `
      position: absolute;
      left: ${element.x}px;
      top: ${element.y}px;
      width: ${element.width}px;
      height: ${element.height}px;
      z-index: ${element.zIndex || 1};
      ${element.rotation ? `transform: rotate(${element.rotation}deg);` : ''}
    `;

    const elementStyles = Object.entries(element.styles || {})
      .map(([key, value]) => `${this.camelToKebab(key)}: ${value};`)
      .join(' ');

    return `${baseStyles} ${elementStyles}`;
  }

  private generateBackgroundCSS(background: any): string {
    if (background.gradient) {
      return `background: ${background.gradient};`;
    } else if (background.image) {
      return `background-image: url(${background.image}); background-size: cover; background-position: center;`;
    } else {
      return `background-color: ${background.color || '#ffffff'};`;
    }
  }

  private camelToKebab(str: string): string {
    return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
  }

  private escapeHtml(unsafe: string): string {
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  async generateTrainingCSS(): Promise<string> {
    return `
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
      }

      .slide-element.click-reveal {
        cursor: pointer;
        opacity: 0.8;
      }

      .slide-element.click-reveal:hover {
        opacity: 1;
      }

      .slide-element.click-reveal.revealed {
        background-color: rgba(255,255,0,0.2);
        border: 2px solid #ffcc00;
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
      }

      .nav-btn {
        background: #4CAF50;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 20px;
        cursor: pointer;
        font-size: 14px;
        transition: background 0.3s ease;
      }

      .nav-btn:hover {
        background: #45a049;
      }

      .nav-btn:disabled {
        background: #cccccc;
        cursor: not-allowed;
      }

      .slide-counter {
        color: white;
        font-weight: bold;
        min-width: 100px;
        text-align: center;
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
        transition: width 0.3s ease;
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
      }

      @media (max-width: 480px) {
        .slide-container {
          transform: scale(0.6);
        }
      }
    `;
  }

  async generateInteractiveJS(): Promise<string> {
    return `
      let currentSlide = 1;
      let totalSlides = 1;

      function initializeTraining() {
        // Initialize slide counter
        const slides = document.querySelectorAll('.training-slide');
        totalSlides = slides.length;
        
        // Hide all slides except first
        slides.forEach((slide, index) => {
          slide.style.display = index === 0 ? 'flex' : 'none';
        });
        
        // Initialize click-to-reveal elements
        initializeClickToReveal();
        
        // Update navigation
        updateNavigation();
      }

      function initializeClickToReveal() {
        const clickElements = document.querySelectorAll('.click-reveal');
        clickElements.forEach(element => {
          element.addEventListener('click', function() {
            this.classList.toggle('revealed');
            
            // SCORM tracking for interaction
            if (typeof scorm !== 'undefined') {
              scorm.set('cmi.interactions.' + Date.now() + '.id', this.id);
              scorm.set('cmi.interactions.' + Date.now() + '.type', 'other');
              scorm.set('cmi.interactions.' + Date.now() + '.result', 'correct');
              scorm.save();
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
        const slides = document.querySelectorAll('.training-slide');
        
        // Hide current slide
        if (slides[currentSlide - 1]) {
          slides[currentSlide - 1].style.display = 'none';
        }
        
        // Show target slide
        if (slides[slideNumber - 1]) {
          slides[slideNumber - 1].style.display = 'flex';
          currentSlide = slideNumber;
        }
        
        updateNavigation();
        updateProgress();
        
        // SCORM tracking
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
        if (typeof scorm !== 'undefined') {
          scorm.set('cmi.core.lesson_location', slideNumber.toString());
          scorm.set('cmi.core.lesson_status', 'incomplete');
          
          // Mark as completed if last slide
          if (slideNumber === totalSlides) {
            scorm.set('cmi.core.lesson_status', 'completed');
            scorm.set('cmi.core.score.raw', '100');
          }
          
          scorm.save();
        }
      }

      // Keyboard navigation
      document.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          nextSlide();
        } else if (e.key === 'ArrowLeft') {
          previousSlide();
        }
      });

      // Initialize when page loads
      document.addEventListener('DOMContentLoaded', initializeTraining);
    `;
  }
}