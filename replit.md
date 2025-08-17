# PowerPoint to SCORM Converter

## Overview

This is a full-stack web application that converts PowerPoint (.pptx) files into SCORM 1.2 compliant e-learning packages with **visually identical HTML/CSS recreations** of slides for interactive training. The application provides a user-friendly interface for uploading PowerPoint presentations, configuring conversion settings, and downloading the resulting SCORM packages that can be deployed to any LMS (Learning Management System).

The system extracts slides from PowerPoint files, creates both high-quality slide images AND interactive HTML/CSS recreations that match the original design exactly, then packages them into engaging SCORM courses with navigation controls, click-to-reveal elements, hover effects, progress tracking, and full LMS compatibility.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for client-side routing
- **UI Components**: Radix UI primitives with shadcn/ui component library
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **State Management**: TanStack Query for server state management
- **Form Handling**: React Hook Form with Zod validation
- **Build Tool**: Vite with React plugin

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **File Processing**: Multer for file uploads with size and type validation
- **PowerPoint Processing**: Custom service using JSZip for extracting PPTX content
- **Image Processing**: Sharp library for slide image conversion and optimization
- **SCORM Generation**: Custom service for creating SCORM 1.2 compliant packages
- **Archive Creation**: Archiver library for creating zip packages

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **In-Memory Storage**: MemStorage class for development/testing scenarios
- **File Storage**: Local filesystem for temporary files and generated packages
- **Schema Management**: Drizzle Kit for database migrations and schema management

### Authentication and Authorization
- **Current State**: No authentication system implemented
- **Session Management**: Express sessions with cookie-based storage
- **File Access**: Direct file serving with no access controls

### Processing Pipeline
- **Upload Pipeline**: File validation → Temporary storage → Database record creation
- **Conversion Pipeline**: PPTX extraction → Slide processing → Image generation → SCORM packaging
- **Slide Extraction**: Production-grade multi-method approach:
  1. Comprehensive slide rendering (complete element extraction and compositing)
  2. LibreOffice + PDF conversion (highest quality, preserves all elements)  
  3. Enhanced ZIP extraction with complete slide reconstruction
- **Visual Recreation Engine**: Creates visually identical HTML/CSS versions of slides:
  1. Analyzes slide elements (text, images, graphics, backgrounds)
  2. Converts to responsive CSS with exact positioning and styling
  3. Adds interactive elements (click-to-reveal, hover effects, navigation)
  4. Maintains original fonts, colors, layouts, and proportions
- **Interactive Training Features**: Enhanced SCORM packages with:
  1. Slide navigation with keyboard/touch support
  2. Progress tracking and completion animations
  3. Click-to-reveal content areas
  4. Hover effects on interactive elements
  5. Mobile-responsive design
- **Aspect Ratio Preservation**: Extracts original dimensions and maintains proper proportions
- **Progress Tracking**: Real-time status updates through polling mechanism
- **Error Handling**: Comprehensive error capture and user feedback

## External Dependencies

### Database Services
- **Neon Database**: PostgreSQL hosting service configured via DATABASE_URL
- **Connection**: @neondatabase/serverless for edge-compatible database connections

### File Processing Libraries
- **LibreOffice**: Production-grade PowerPoint to PDF conversion preserving all elements
- **Poppler (pdftoppm)**: High-quality PDF to image conversion at custom DPI
- **Puppeteer**: Browser-based slide rendering and screenshot capture
- **JSZip**: PowerPoint file extraction and SCORM package creation
- **Sharp**: High-performance image processing, composite layering, and SVG rendering
- **xml2js**: PowerPoint XML parsing for content extraction and positioning
- **Archiver**: Creation of final SCORM zip packages
- **Multer**: Multipart form data handling for file uploads

### Frontend Libraries
- **TanStack Query**: Server state synchronization and caching
- **Radix UI**: Accessible component primitives for complex UI elements
- **Tailwind CSS**: Utility-first CSS framework with custom design system
- **Wouter**: Lightweight client-side routing solution

### Development Tools
- **Vite**: Fast build tool with hot module replacement
- **TypeScript**: Static type checking across frontend and backend
- **ESBuild**: Fast JavaScript bundler for production builds
- **Replit Integration**: Development environment optimizations and runtime error handling